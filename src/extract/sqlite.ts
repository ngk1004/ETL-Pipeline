import Database from "better-sqlite3";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { ExtractPage, RawCustomer } from "../types.js";
import type { Logger } from "../logger.js";
import type { CustomerExtractor } from "./interface.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

const SCHEMA = readFileSync(
  resolve(__dirname, "../../scripts/init-sqlite.sql"),
  "utf-8"
);

const SELECT_PENDING = `
  SELECT id, email, first_name, last_name, phone, company, created_at, updated_at
  FROM customers
  WHERE sync_status = 'pending' AND id > ?
  ORDER BY id ASC
  LIMIT ?
`;

export class SqliteExtractor implements CustomerExtractor {
  private db: Database.Database;

  constructor(
    dbPath: string,
    private log: Logger
  ) {
    this.db = new Database(dbPath);
    this.db.pragma("journal_mode = WAL");
    this.db.exec(SCHEMA);
  }

  get database(): Database.Database {
    return this.db;
  }

  getPendingCount(): Promise<number> {
    const row = this.db
      .prepare("SELECT COUNT(*) AS total FROM customers WHERE sync_status = 'pending'")
      .get() as { total: number };
    return Promise.resolve(row.total);
  }

  async *paginate(pageSize: number): AsyncGenerator<ExtractPage> {
    let page = 0;
    let lastId = 0;
    let hasMore = true;
    const stmt = this.db.prepare(SELECT_PENDING);

    while (hasMore) {
      const customers = stmt.all(lastId, pageSize) as RawCustomer[];
      hasMore = customers.length === pageSize;
      if (customers.length > 0) {
        lastId = customers[customers.length - 1].id;
      }

      this.log.debug(
        { page: page + 1, rows: customers.length, lastId },
        "Extracted page"
      );

      yield { rows: customers, page: page + 1, pageSize, hasMore };
      page++;
    }
  }

  markSynced(ids: number[]): Promise<void> {
    if (ids.length === 0) return Promise.resolve();
    const stmt = this.db.prepare(
      "UPDATE customers SET sync_status = 'synced', last_synced_at = datetime('now') WHERE id = ?"
    );
    const tx = this.db.transaction((idList: number[]) => {
      for (const id of idList) stmt.run(id);
    });
    tx(ids);
    return Promise.resolve();
  }

  markFailed(ids: number[]): Promise<void> {
    if (ids.length === 0) return Promise.resolve();
    const stmt = this.db.prepare(
      "UPDATE customers SET sync_status = 'failed' WHERE id = ?"
    );
    const tx = this.db.transaction((idList: number[]) => {
      for (const id of idList) stmt.run(id);
    });
    tx(ids);
    return Promise.resolve();
  }

  healthCheck(): Promise<boolean> {
    try {
      this.db.prepare("SELECT 1").get();
      return Promise.resolve(true);
    } catch {
      return Promise.resolve(false);
    }
  }

  close(): Promise<void> {
    this.db.close();
    return Promise.resolve();
  }

  countByStatus(status: string): number {
    const row = this.db
      .prepare("SELECT COUNT(*) AS total FROM customers WHERE sync_status = ?")
      .get(status) as { total: number };
    return row.total;
  }
}

export function seedSqlite(
  db: Database.Database,
  count: number,
  invalidEvery = 0
): void {
  const insert = db.prepare(`
    INSERT INTO customers (email, first_name, last_name, phone, company, created_at, updated_at, sync_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
  `);

  const tx = db.transaction((n: number) => {
    for (let i = 1; i <= n; i++) {
      const area = 200 + (i % 800);
      const mid = 100 + (i % 900);
      const last4 = String(1000 + (i % 9000)).padStart(4, "0");
      const invalid = invalidEvery > 0 && i % invalidEvery === 0;
      insert.run(
        invalid ? `not-valid-${i}` : `user${i}@example.com`,
        `First${i}`,
        `Last${i}`,
        `(${area}) ${mid}-${last4}`,
        `Company ${(i % 200) + 1}`,
        "01/15/2024",
        "2024-06-01"
      );
    }
  });

  tx(count);
}
