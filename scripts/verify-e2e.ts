/**
 * End-to-end verification without Docker/MySQL.
 * Seeds SQLite, runs the full pipeline with mock HubSpot, validates results.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadConfig } from "../src/config.js";
import { createLogger } from "../src/logger.js";
import { SqliteExtractor, seedSqlite } from "../src/extract/sqlite.js";
import { MockHubSpotLoader } from "../src/load/hubspot.js";
import { runPipeline } from "../src/pipeline.js";

const RECORD_COUNT = Number(process.env.VERIFY_RECORD_COUNT ?? 1500);
const INVALID_EVERY = 100; // 1% invalid emails

async function main(): Promise<void> {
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
    LOG_LEVEL: "info",
  });

  const log = createLogger(config);
  const extractor = new SqliteExtractor(dbPath, log);
  const loader = new MockHubSpotLoader(config, log);

  log.info({ RECORD_COUNT }, "Seeding SQLite with test customers");
  seedSqlite(extractor.database, RECORD_COUNT, INVALID_EVERY);

  const expectedInvalid = Math.floor(RECORD_COUNT / INVALID_EVERY);
  const expectedValid = RECORD_COUNT - expectedInvalid;

  const stats = await runPipeline({ extractor, loader, config, log });

  const synced = extractor.countByStatus("synced");
  const failed = extractor.countByStatus("failed");
  const pending = extractor.countByStatus("pending");

  log.info({ stats, synced, failed, pending }, "Verification results");

  const errors: string[] = [];

  if (stats.extracted !== RECORD_COUNT) {
    errors.push(`Expected ${RECORD_COUNT} extracted, got ${stats.extracted}`);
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
  if (loader.callCount < expectedBatches) {
    errors.push(
      `Expected at least ${expectedBatches} HubSpot batches, got ${loader.callCount}`
    );
  }

  await extractor.close();
  rmSync(tmpDir, { recursive: true, force: true });

  if (errors.length > 0) {
    console.error("\n❌ E2E verification FAILED:\n");
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  console.log("\n✅ E2E verification passed");
  console.log(`   ${RECORD_COUNT} records → ${expectedValid} synced, ${expectedInvalid} invalid marked failed`);
  console.log(`   ${loader.callCount} HubSpot batches (50 records each, rate-limited)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
