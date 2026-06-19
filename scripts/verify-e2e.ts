/**
 * End-to-end verification without Docker/MySQL.
 * Seeds SQLite, runs the full pipeline with mock HubSpot, validates results.
 */
import { runVerification } from "../src/cli/run-verify.js";

async function main(): Promise<void> {
  const result = await runVerification();

  if (result.errors.length > 0) {
    console.error("\n❌ E2E verification FAILED:\n");
    for (const e of result.errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  console.log("\n✅ E2E verification passed");
  console.log(
    `   ${result.recordCount} records → ${result.expectedValid} synced, ${result.expectedInvalid} invalid marked failed`
  );
  console.log(
    `   ${result.batches} HubSpot batches (50 records each, rate-limited)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
