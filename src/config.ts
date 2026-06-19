import { z } from "zod";

const configSchema = z.object({
  mysql: z.object({
    host: z.string().min(1),
    port: z.coerce.number().int().positive().default(3306),
    user: z.string().min(1),
    password: z.string().min(1),
    database: z.string().min(1),
  }),
  hubspot: z.object({
    accessToken: z.string().min(1),
    baseUrl: z.string().url().default("https://api.hubapi.com"),
  }),
  pipeline: z.object({
    extractPageSize: z.coerce.number().int().min(1).max(5000).default(500),
    loadBatchSize: z.coerce.number().int().min(1).max(100).default(50),
    loadBatchDelayMs: z.coerce.number().int().min(0).default(2000),
    cronSchedule: z.string().default("0 2 * * *"),
    runOnStart: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),
  }),
  logLevel: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = configSchema.safeParse({
    mysql: {
      host: env.MYSQL_HOST,
      port: env.MYSQL_PORT,
      user: env.MYSQL_USER,
      password: env.MYSQL_PASSWORD,
      database: env.MYSQL_DATABASE,
    },
    hubspot: {
      accessToken: env.HUBSPOT_ACCESS_TOKEN,
      baseUrl: env.HUBSPOT_BASE_URL,
    },
    pipeline: {
      extractPageSize: env.EXTRACT_PAGE_SIZE,
      loadBatchSize: env.LOAD_BATCH_SIZE,
      loadBatchDelayMs: env.LOAD_BATCH_DELAY_MS,
      cronSchedule: env.CRON_SCHEDULE,
      runOnStart: env.RUN_ON_START,
    },
    logLevel: env.LOG_LEVEL,
  });

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid configuration:\n${issues}`);
  }

  return parsed.data;
}
