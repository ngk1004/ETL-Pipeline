import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { HubSpotLoader } from "../src/load/hubspot.js";
import type { Config } from "../src/config.js";
import type { TransformedCustomer } from "../src/types.js";
import pino from "pino";

const mockConfig: Config = {
  mysql: {
    host: "localhost",
    port: 3306,
    user: "etl",
    password: "secret",
    database: "etl_legacy",
  },
  hubspot: {
    accessToken: "test-token",
    baseUrl: "https://api.hubapi.com",
  },
  pipeline: {
    extractPageSize: 500,
    loadBatchSize: 50,
    loadBatchDelayMs: 100,
    cronSchedule: "0 2 * * *",
    runOnStart: false,
  },
  logLevel: "error",
};

const log = pino({ level: "silent" });

function makeCustomer(id: number): TransformedCustomer {
  return {
    sourceId: id,
    email: `user${id}@example.com`,
    firstName: "Test",
    lastName: "User",
    phone: "+15551234567",
    company: "Acme",
    createdAt: "2024-01-01",
    updatedAt: "2024-06-01",
  };
}

describe("HubSpotLoader.loadWithRateLimit", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends records in batches of configured size", async () => {
    vi.useFakeTimers();
    const loader = new HubSpotLoader(mockConfig, log);
    const upsertSpy = vi
      .spyOn(loader, "upsertBatch")
      .mockResolvedValue({ succeeded: 50, failed: 0, failedIds: [] });

    const customers = Array.from({ length: 120 }, (_, i) => makeCustomer(i + 1));

    const promise = loader.loadWithRateLimit(customers, 50, 100);
    await vi.runAllTimersAsync();
    const result = await promise;

    expect(upsertSpy).toHaveBeenCalledTimes(3);
    expect(upsertSpy.mock.calls[0][0]).toHaveLength(50);
    expect(upsertSpy.mock.calls[1][0]).toHaveLength(50);
    expect(upsertSpy.mock.calls[2][0]).toHaveLength(20);
    expect(result.succeeded).toBe(150);
    vi.useRealTimers();
  });

  it("retries on 429 rate limit responses", async () => {
    const loader = new HubSpotLoader(mockConfig, log);
    let calls = 0;

    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() => {
        calls++;
        if (calls === 1) {
          return Promise.resolve({
            status: 429,
            headers: { get: () => "0" },
            ok: false,
          });
        }
        return Promise.resolve({
          status: 200,
          ok: true,
          json: () => Promise.resolve({ results: [{ id: "1" }] }),
        });
      })
    );

    const result = await loader.upsertBatch([makeCustomer(1)]);
    expect(result.succeeded).toBe(1);
    expect(calls).toBe(2);
  });
});
