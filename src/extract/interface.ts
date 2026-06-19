import type { ExtractPage, RawCustomer } from "../types.js";

export interface CustomerExtractor {
  getPendingCount(): Promise<number>;
  paginate(pageSize: number): AsyncGenerator<ExtractPage>;
  markSynced(ids: number[]): Promise<void>;
  markFailed(ids: number[]): Promise<void>;
  healthCheck(): Promise<boolean>;
  close(): Promise<void>;
}

export type { RawCustomer, ExtractPage };
