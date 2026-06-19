# Nightly Customer Sync ETL Pipeline

Syncs pending customer records from a legacy MySQL database into HubSpot every night at 2:00 AM. Built for high volume (~50k records) with memory-safe pagination, data transformation, and API rate limiting.

## What it does

| Stage | Behavior |
|-------|----------|
| **Trigger** | `node-cron` runs on `CRON_SCHEDULE` (default `0 2 * * *`) |
| **Extract** | Keyset-paginated MySQL query — 500 rows/page, never loads all records into memory |
| **Transform** | Normalizes emails, formats phones to E.164, standardizes dates to ISO |
| **Load** | Upserts to HubSpot in batches of 50 with a 2s pause between batches |
| **Track** | Marks rows `synced` or `failed` in MySQL for idempotent re-runs |

## Quick start

```bash
# 1. Install dependencies
npm install

# 2. Start local MySQL with sample data
npm run docker:up
npm run seed

# 3. Configure (copy and edit)
cp .env.example .env
# Set HUBSPOT_ACCESS_TOKEN, or use mock mode for local testing:
echo "USE_MOCK_HUBSPOT=true" >> .env

# 4. Run once
npm run run-once

# 5. Run on schedule (2 AM nightly)
npm start
```

## Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `MYSQL_*` | — | Source database connection |
| `HUBSPOT_ACCESS_TOKEN` | — | HubSpot Private App token (`crm.objects.contacts.write`) |
| `EXTRACT_PAGE_SIZE` | `500` | Rows per extraction page |
| `LOAD_BATCH_SIZE` | `50` | Contacts per HubSpot API call |
| `LOAD_BATCH_DELAY_MS` | `2000` | Pause between load batches (rate limiting) |
| `CRON_SCHEDULE` | `0 2 * * *` | Nightly trigger (cron syntax) |
| `USE_MOCK_HUBSPOT` | — | Set `true` to skip HubSpot API (local dev) |

## HubSpot setup

1. Create a [Private App](https://developers.hubspot.com/docs/api/private-apps) in HubSpot.
2. Grant **crm.objects.contacts.write** scope.
3. Copy the access token to `HUBSPOT_ACCESS_TOKEN`.

## Scale testing (50k records)

```bash
node scripts/generate-seed.js 50000
docker compose exec -T mysql mysql -uetl -petl_secret etl_legacy < scripts/seed-large.sql
USE_MOCK_HUBSPOT=true npm run run-once
```

## Production deployment

```bash
docker build -t etl-pipeline .
docker run -d --env-file .env --name etl etl-pipeline
```

Run as a systemd service, Kubernetes CronJob, or any container host. Secrets should come from your vault/secret manager — never commit `.env`.

## Security

- Credentials loaded from environment only (validated with Zod at startup)
- Non-root Docker user
- Parameterized SQL queries (no injection)
- HubSpot token sent via `Authorization: Bearer` header only
- Failed records marked separately — no silent data loss

## Tests

```bash
npm test          # unit + integration tests
npm run verify    # full e2e (SQLite + mock HubSpot, 1,500 records)
npm run verify:scale  # 50,000 record scale test (no Docker required)
```

With Docker for MySQL:

```bash
npm run docker:up && npm run seed
USE_MOCK_HUBSPOT=true npm run run-once
```

## Architecture

```
CRON (2 AM)
    │
    ▼
MySQL Extract ──► paginate 500/page (keyset cursor)
    │
    ▼
Transform ──► phone E.164, dates ISO, email lowercase
    │
    ▼
HubSpot Load ──► batch 50, pause 2s, retry on 429
    │
    ▼
MySQL Update ──► mark synced / failed
```
