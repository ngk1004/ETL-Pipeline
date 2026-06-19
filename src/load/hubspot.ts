import type { Config } from "../config.js";
import type { ContactLoader } from "./interface.js";
import type { LoadBatchResult, TransformedCustomer } from "../types.js";
import type { Logger } from "../logger.js";

const HUBSPOT_BATCH_LIMIT = 100;
const MAX_RETRIES = 3;
const RETRY_BASE_MS = 1000;

interface HubSpotBatchInput {
  idProperty?: string;
  inputs: Array<{
    id?: string;
    idProperty?: string;
    properties: Record<string, string>;
  }>;
}

interface HubSpotBatchResponse {
  status: string;
  results?: Array<{ id: string; properties: Record<string, string> }>;
  errors?: Array<{ message: string; category: string }>;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toHubSpotProperties(customer: TransformedCustomer): Record<string, string> {
  const props: Record<string, string> = {
    email: customer.email,
  };
  if (customer.firstName) props.firstname = customer.firstName;
  if (customer.lastName) props.lastname = customer.lastName;
  if (customer.phone) props.phone = customer.phone;
  if (customer.company) props.company = customer.company;
  return props;
}

export class HubSpotLoader implements ContactLoader {
  constructor(
    private config: Config,
    private log: Logger
  ) {}

  private get headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.config.hubspot.accessToken}`,
      "Content-Type": "application/json",
    };
  }

  async upsertBatch(customers: TransformedCustomer[]): Promise<LoadBatchResult> {
    if (customers.length === 0) {
      return { succeeded: 0, failed: 0, failedIds: [] };
    }

    if (customers.length > HUBSPOT_BATCH_LIMIT) {
      throw new Error(
        `Batch size ${customers.length} exceeds HubSpot limit of ${HUBSPOT_BATCH_LIMIT}`
      );
    }

    const body: HubSpotBatchInput = {
      idProperty: "email",
      inputs: customers.map((c) => ({
        id: c.email,
        idProperty: "email",
        properties: toHubSpotProperties(c),
      })),
    };

    const url = `${this.config.hubspot.baseUrl}/crm/v3/objects/contacts/batch/upsert`;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const response = await fetch(url, {
          method: "POST",
          headers: this.headers,
          body: JSON.stringify(body),
        });

        if (response.status === 429) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? 10);
          this.log.warn({ retryAfter, attempt }, "HubSpot rate limit hit, backing off");
          await sleep(retryAfter * 1000);
          continue;
        }

        if (!response.ok) {
          const text = await response.text();
          throw new Error(`HubSpot API ${response.status}: ${text}`);
        }

        const data = (await response.json()) as HubSpotBatchResponse;
        const succeeded = data.results?.length ?? customers.length;

        this.log.debug({ succeeded, batchSize: customers.length }, "Batch upserted");

        return {
          succeeded,
          failed: 0,
          failedIds: [],
        };
      } catch (err) {
        const isLast = attempt === MAX_RETRIES;
        this.log.warn({ err, attempt }, "HubSpot batch request failed");

        if (isLast) {
          return {
            succeeded: 0,
            failed: customers.length,
            failedIds: customers.map((c) => c.sourceId),
          };
        }

        await sleep(RETRY_BASE_MS * Math.pow(2, attempt - 1));
      }
    }

    return {
      succeeded: 0,
      failed: customers.length,
      failedIds: customers.map((c) => c.sourceId),
    };
  }

  async loadWithRateLimit(
    customers: TransformedCustomer[],
    batchSize: number,
    delayMs: number
  ): Promise<LoadBatchResult> {
    let succeeded = 0;
    let failed = 0;
    const failedIds: number[] = [];

    for (let i = 0; i < customers.length; i += batchSize) {
      const batch = customers.slice(i, i + batchSize);
      const result = await this.upsertBatch(batch);

      succeeded += result.succeeded;
      failed += result.failed;
      failedIds.push(...result.failedIds);

      const hasMore = i + batchSize < customers.length;
      if (hasMore && delayMs > 0) {
        this.log.debug({ delayMs }, "Rate limit pause between batches");
        await sleep(delayMs);
      }
    }

    return { succeeded, failed, failedIds };
  }

  async healthCheck(): Promise<boolean> {
    try {
      const url = `${this.config.hubspot.baseUrl}/crm/v3/objects/contacts?limit=1`;
      const response = await fetch(url, { headers: this.headers });
      return response.ok;
    } catch {
      return false;
    }
  }
}

/** Mock loader for local testing without a HubSpot token. */
export class MockHubSpotLoader extends HubSpotLoader {
  private calls = 0;

  async upsertBatch(customers: TransformedCustomer[]): Promise<LoadBatchResult> {
    this.calls++;
    await sleep(50);
    return {
      succeeded: customers.length,
      failed: 0,
      failedIds: [],
    };
  }

  get callCount(): number {
    return this.calls;
  }
}
