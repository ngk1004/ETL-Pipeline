import type { LoadBatchResult, TransformedCustomer } from "../types.js";

export interface ContactLoader {
  loadWithRateLimit(
    customers: TransformedCustomer[],
    batchSize: number,
    delayMs: number
  ): Promise<LoadBatchResult>;
  healthCheck(): Promise<boolean>;
}
