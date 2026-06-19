/**
 * Polished demo entry — ASCII banner, startup animation, then full ETL run.
 * Use: npm run demo
 */
import { showIntro, showSuccess, showFailure } from "../src/cli/banner.js";
import { runVerification } from "../src/cli/run-verify.js";

const recordCount = Number(process.env.VERIFY_RECORD_COUNT ?? 1500);

async function main(): Promise<void> {
  await showIntro({ recordCount, mode: "demo" });

  const result = await runVerification(recordCount, "error");

  if (result.errors.length > 0) {
    showFailure(result.errors);
    process.exit(1);
  }

  showSuccess({
    recordCount: result.recordCount,
    synced: result.synced,
    failed: result.failed,
    batches: result.batches,
    durationMs: result.stats.durationMs,
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
