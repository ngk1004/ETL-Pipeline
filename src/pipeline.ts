import type { Config } from "./config.js";
import type { Logger } from "./logger.js";
import type { PipelineStats } from "./types.js";
import type { CustomerExtractor } from "./extract/interface.js";
import { transformBatch } from "./transform/customer.js";
import { HubSpotLoader } from "./load/hubspot.js";
import type { ContactLoader } from "./load/interface.js";

export interface PipelineDeps {
  extractor: CustomerExtractor;
  loader: ContactLoader;
  config: Config;
  log: Logger;
}

export async function runPipeline(deps: PipelineDeps): Promise<PipelineStats> {
  const { extractor, loader, config, log } = deps;
  const start = Date.now();
  const stats: PipelineStats = {
    extracted: 0,
    transformed: 0,
    loaded: 0,
    failed: 0,
    skipped: 0,
    durationMs: 0,
  };

  const pending = await extractor.getPendingCount();
  log.info({ pending }, "Starting ETL pipeline");

  const { extractPageSize, loadBatchSize, loadBatchDelayMs } = config.pipeline;

  for await (const page of extractor.paginate(extractPageSize)) {
    stats.extracted += page.rows.length;

    const { valid, skipped, skippedIds } = transformBatch(page.rows);
    stats.transformed += valid.length;
    stats.skipped += skipped;

    if (skippedIds.length > 0) {
      await extractor.markFailed(skippedIds);
    }

    if (valid.length === 0) continue;

    const loadResult = await loader.loadWithRateLimit(
      valid,
      loadBatchSize,
      loadBatchDelayMs
    );

    stats.loaded += loadResult.succeeded;
    stats.failed += loadResult.failed;

    const succeededIds = valid
      .filter((c) => !loadResult.failedIds.includes(c.sourceId))
      .map((c) => c.sourceId);

    await extractor.markSynced(succeededIds);
    await extractor.markFailed(loadResult.failedIds);

    log.info(
      {
        page: page.page,
        extracted: page.rows.length,
        loaded: loadResult.succeeded,
        failed: loadResult.failed,
      },
      "Page processed"
    );
  }

  stats.durationMs = Date.now() - start;
  log.info(stats, "ETL pipeline complete");
  return stats;
}
