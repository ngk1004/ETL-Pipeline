import { describe, it, expect, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pino from "pino";
import type { Config } from "../src/config.js";
import { SqliteExtractor, seedSqlite } from "../src/extract/sqlite.js";
import { MockHubSpotLoader } from "../src/load/hubspot.js";
import { runPipeline } from "../src/pipeline.js";

const config: Config = {
  mysql: {
    host: "localhost",
    port: 3306,
    user: "etl",
    password: "secret",
    database: "etl_legacy",
  },
  hubspot: {
    accessToken: "test",
    baseUrl: "https://api.hubapi.com",
  },
  pipeline: {
    extractPageSize: 500,
    loadBatchSize: 50,
    loadBatchDelayMs: 0,
    cronSchedule: "0 2 * * *",
    runOnStart: false,
  },
  logLevel: "error",
};

const log = pino({ level: "silent" });

describe("e2e pipeline (SQLite + mock HubSpot)", () => {
  let tmpDir: string;

  afterEach(() => {
    if (tmpDir) rmSync(tmpDir, { recursive: true, force: true });
  });

  it("syncs 1500 records with pagination and batching", async () => {
    tmpDir = mkdtempSync(join(tmpdir(), "etl-e2e-"));
    const extractor = new SqliteExtractor(join(tmpDir, "test.db"), log);
    const loader = new MockHubSpotLoader(config, log);

    const total = 1500;
    const invalidEvery = 100;
    seedSqlite(extractor.database, total, invalidEvery);

    const expectedInvalid = Math.floor(total / invalidEvery);
    const expectedValid = total - expectedInvalid;

    const stats = await runPipeline({ extractor, loader, config, log });

    expect(stats.extracted).toBe(total);
    expect(stats.transformed).toBe(expectedValid);
    expect(stats.skipped).toBe(expectedInvalid);
    expect(stats.loaded).toBe(expectedValid);
    expect(stats.failed).toBe(0);
    expect(extractor.countByStatus("synced")).toBe(expectedValid);
    expect(extractor.countByStatus("failed")).toBe(expectedInvalid);
    expect(extractor.countByStatus("pending")).toBe(0);
    expect(loader.callCount).toBeGreaterThanOrEqual(Math.ceil(expectedValid / 50));

    await extractor.close();
  });
});
