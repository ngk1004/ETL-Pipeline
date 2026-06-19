import mysql, { type Pool, type RowDataPacket } from "mysql2/promise";
import type { Config } from "../config.js";
import type { ExtractPage, RawCustomer } from "../types.js";
import type { Logger } from "../logger.js";
import type { CustomerExtractor } from "./interface.js";

const SELECT_PENDING = `
  SELECT id, email, first_name, last_name, phone, company, created_at, updated_at
  FROM customers
  WHERE sync_status = 'pending' AND id > ?
  ORDER BY id ASC
  LIMIT ?
`;

const COUNT_PENDING = `
  SELECT COUNT(*) AS total FROM customers WHERE sync_status = 'pending'
`;

export class MySqlExtractor implements CustomerExtractor {
  private pool: Pool;

  constructor(
    private config: Config,
    private log: Logger
  ) {
    this.pool = mysql.createPool({
      host: config.mysql.host,
      port: config.mysql.port,
      user: config.mysql.user,
      password: config.mysql.password,
      database: config.mysql.database,
      waitForConnections: true,
      connectionLimit: 10,
      enableKeepAlive: true,
    });
  }

  async getPendingCount(): Promise<number> {
    const [rows] = await this.pool.query<RowDataPacket[]>(COUNT_PENDING);
    return Number(rows[0]?.total ?? 0);
  }

  async *paginate(pageSize: number): AsyncGenerator<ExtractPage> {
    let page = 0;
    let lastId = 0;
    let hasMore = true;

    while (hasMore) {
      const [rows] = await this.pool.query<RowDataPacket[]>(SELECT_PENDING, [
        lastId,
        pageSize,
      ]);

      const customers = rows as RawCustomer[];
      hasMore = customers.length === pageSize;
      if (customers.length > 0) {
        lastId = customers[customers.length - 1].id;
      }

      this.log.debug(
        { page: page + 1, rows: customers.length, lastId },
        "Extracted page"
      );

      yield {
        rows: customers,
        page: page + 1,
        pageSize,
        hasMore,
      };

      page++;
    }
  }

  async markSynced(ids: number[]): Promise<void> {
    if (ids.length === 0) return;
    const placeholders = ids.map(() => "?").join(",");
    await this.pool.query(
      `UPDATE customers SET sync_status = 'synced', last_synced_at = NOW() WHERE id IN (${placeholders})`,
      ids
    );
  }

  async markFailed(ids: number[]): Promise<void> {
    if (ids.length === 0) return;
    const placeholders = ids.map(() => "?").join(",");
    await this.pool.query(
      `UPDATE customers SET sync_status = 'failed' WHERE id IN (${placeholders})`,
      ids
    );
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.pool.query("SELECT 1");
      return true;
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
