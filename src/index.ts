import "dotenv/config";
import cron from "node-cron";
import { showIntro } from "./cli/banner.js";
import { loadConfig } from "./config.js";
import { createLogger } from "./logger.js";
import { MySqlExtractor } from "./extract/mysql.js";
import { HubSpotLoader, MockHubSpotLoader } from "./load/hubspot.js";
import { runPipeline } from "./pipeline.js";

const runOnce = process.argv.includes("--once");
const useMock = process.env.USE_MOCK_HUBSPOT === "true";
const plain = process.argv.includes("--plain");

async function main(): Promise<void> {
  if (!plain) {
    await showIntro({ mode: "start" });
  }

  const config = loadConfig();
  const log = createLogger(config);

  const extractor = new MySqlExtractor(config, log);
  const loader = useMock
    ? new MockHubSpotLoader(config, log)
    : new HubSpotLoader(config, log);

  const mysqlOk = await extractor.healthCheck();
  if (!mysqlOk) {
    log.error("MySQL health check failed — verify connection settings");
    process.exit(1);
  }

  if (!useMock) {
    const hubspotOk = await loader.healthCheck();
    if (!hubspotOk) {
      log.error("HubSpot health check failed — verify HUBSPOT_ACCESS_TOKEN");
      process.exit(1);
    }
  } else {
    log.warn("Running with mock HubSpot loader (USE_MOCK_HUBSPOT=true)");
  }

  const execute = async () => {
    try {
      await runPipeline({ extractor, loader, config, log });
    } catch (err) {
      log.error({ err }, "Pipeline run failed");
    }
  };

  if (runOnce || config.pipeline.runOnStart) {
    await execute();
    if (runOnce) {
      await extractor.close();
      process.exit(0);
    }
  }

  if (!cron.validate(config.pipeline.cronSchedule)) {
    log.error({ schedule: config.pipeline.cronSchedule }, "Invalid CRON_SCHEDULE");
    process.exit(1);
  }

  log.info(
    { schedule: config.pipeline.cronSchedule },
    "Scheduler armed — pipeline runs nightly"
  );

  cron.schedule(config.pipeline.cronSchedule, execute, {
    timezone: process.env.TZ ?? "America/New_York",
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
