export interface RawCustomer {
  id: number;
  email: string;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  company: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface TransformedCustomer {
  sourceId: number;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  company: string;
  createdAt: string;
  updatedAt: string;
}

export interface PipelineStats {
  extracted: number;
  transformed: number;
  loaded: number;
  failed: number;
  skipped: number;
  durationMs: number;
}

export interface ExtractPage {
  rows: RawCustomer[];
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface LoadBatchResult {
  succeeded: number;
  failed: number;
  failedIds: number[];
}
