import { describe, it, expect, vi } from "vitest";
import { runPipeline } from "../src/pipeline.js";
import type { Config } from "../src/config.js";
import type { RawCustomer } from "../src/types.js";
import pino from "pino";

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
    extractPageSize: 2,
    loadBatchSize: 2,
    loadBatchDelayMs: 0,
    cronSchedule: "0 2 * * *",
    runOnStart: false,
  },
  logLevel: "error",
};

const log = pino({ level: "silent" });

const page1: RawCustomer[] = [
  {
    id: 1,
    email: "a@example.com",
    first_name: "A",
    last_name: "One",
    phone: "(555) 111-2222",
    company: "Co",
    created_at: "01/01/2024",
    updated_at: "2024-01-01",
  },
  {
    id: 2,
    email: "b@example.com",
    first_name: "B",
    last_name: "Two",
    phone: null,
    company: null,
    created_at: null,
    updated_at: null,
  },
];

const page2: RawCustomer[] = [
  {
    id: 3,
    email: "invalid",
    first_name: null,
    last_name: null,
    phone: null,
    company: null,
    created_at: null,
    updated_at: null,
  },
];

describe("runPipeline", () => {
  it("extracts, transforms, loads, and updates sync status across pages", async () => {
    const synced: number[] = [];
    const failed: number[] = [];

    const extractor = {
      getPendingCount: vi.fn().mockResolvedValue(3),
      paginate: vi.fn(async function* () {
        yield { rows: page1, page: 1, pageSize: 2, hasMore: true };
        yield { rows: page2, page: 2, pageSize: 2, hasMore: false };
      }),
      markSynced: vi.fn(async (ids: number[]) => synced.push(...ids)),
      markFailed: vi.fn(async (ids: number[]) => failed.push(...ids)),
    };

    const loader = {
      loadWithRateLimit: vi.fn().mockResolvedValue({
        succeeded: 2,
        failed: 0,
        failedIds: [],
      }),
    };

    const stats = await runPipeline({
      extractor: extractor as never,
      loader: loader as never,
      config,
      log,
    });

    expect(stats.extracted).toBe(3);
    expect(stats.transformed).toBe(2);
    expect(stats.skipped).toBe(1);
    expect(stats.loaded).toBe(2);
    expect(synced).toEqual([1, 2]);
    expect(failed).toEqual([3]);
    expect(loader.loadWithRateLimit).toHaveBeenCalledTimes(1);
  });
});
