/**
 * Generates a large seed SQL file for scale testing (e.g. 50,000 rows).
 * Usage: node scripts/generate-seed.js [count]
 */
import { writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const count = Number(process.argv[2] ?? 50_000);
const __dirname = dirname(fileURLToPath(import.meta.url));
const outPath = resolve(__dirname, "seed-large.sql");

const lines = [
  "TRUNCATE TABLE customers;",
  "INSERT INTO customers (email, first_name, last_name, phone, company, created_at, updated_at, sync_status) VALUES",
];

const values: string[] = [];
for (let i = 1; i <= count; i++) {
  const area = 200 + (i % 800);
  const mid = 100 + (i % 900);
  const last4 = String(1000 + (i % 9000)).padStart(4, "0");
  values.push(
    `('user${i}@example.com','First${i}','Last${i}','(${area}) ${mid}-${last4}','Company ${(i % 200) + 1}','01/15/2024','2024-06-01','pending')`
  );
}

lines.push(values.join(",\n") + ";");
writeFileSync(outPath, lines.join("\n"));
console.log(`Wrote ${count} rows to ${outPath}`);
