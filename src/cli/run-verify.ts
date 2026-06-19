import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadConfig } from "../config.js";
import { createLogger } from "../logger.js";
import { SqliteExtractor, seedSqlite } from "../extract/sqlite.js";
import { MockHubSpotLoader } from "../load/hubspot.js";
import { runPipeline } from "../pipeline.js";
import type { PipelineStats } from "../types.js";

const INVALID_EVERY = 100;

export interface VerifyResult {
  recordCount: number;
  expectedValid: number;
  expectedInvalid: number;
  stats: PipelineStats;
  synced: number;
  failed: number;
  pending: number;
  batches: number;
  errors: string[];
}

export async function runVerification(
  recordCount = Number(process.env.VERIFY_RECORD_COUNT ?? 1500),
  logLevel: "info" | "error" = "info"
): Promise<VerifyResult> {
  const tmpDir = mkdtempSync(join(tmpdir(), "etl-verify-"));
  const dbPath = join(tmpDir, "legacy.db");

  const config = loadConfig({
    MYSQL_HOST: "unused",
    MYSQL_USER: "unused",
    MYSQL_PASSWORD: "unused",
    MYSQL_DATABASE: "unused",
    HUBSPOT_ACCESS_TOKEN: "verify-token",
    EXTRACT_PAGE_SIZE: "500",
    LOAD_BATCH_SIZE: "50",
    LOAD_BATCH_DELAY_MS: "0",
    LOG_LEVEL: logLevel,
  });

  const log = createLogger(config);
  const extractor = new SqliteExtractor(dbPath, log);
  const loader = new MockHubSpotLoader(config, log);

  log.info({ recordCount }, "Seeding SQLite with test customers");
  seedSqlite(extractor.database, recordCount, INVALID_EVERY);

  const expectedInvalid = Math.floor(recordCount / INVALID_EVERY);
  const expectedValid = recordCount - expectedInvalid;

  const stats = await runPipeline({ extractor, loader, config, log });

  const synced = extractor.countByStatus("synced");
  const failed = extractor.countByStatus("failed");
  const pending = extractor.countByStatus("pending");
  const batches = loader.callCount;

  const errors: string[] = [];

  if (stats.extracted !== recordCount) {
    errors.push(`Expected ${recordCount} extracted, got ${stats.extracted}`);
  }
  if (stats.transformed !== expectedValid) {
    errors.push(`Expected ${expectedValid} transformed, got ${stats.transformed}`);
  }
  if (stats.skipped !== expectedInvalid) {
    errors.push(`Expected ${expectedInvalid} skipped, got ${stats.skipped}`);
  }
  if (stats.loaded !== expectedValid) {
    errors.push(`Expected ${expectedValid} loaded, got ${stats.loaded}`);
  }
  if (synced !== expectedValid) {
    errors.push(`Expected ${expectedValid} synced in DB, got ${synced}`);
  }
  if (failed !== expectedInvalid) {
    errors.push(`Expected ${expectedInvalid} failed in DB, got ${failed}`);
  }
  if (pending !== 0) {
    errors.push(`Expected 0 pending, got ${pending}`);
  }

  const expectedBatches = Math.ceil(expectedValid / config.pipeline.loadBatchSize);
  if (batches < expectedBatches) {
    errors.push(`Expected at least ${expectedBatches} HubSpot batches, got ${batches}`);
  }

  await extractor.close();
  rmSync(tmpDir, { recursive: true, force: true });

  return {
    recordCount,
    expectedValid,
    expectedInvalid,
    stats,
    synced,
    failed,
    pending,
    batches,
    errors,
  };
}
