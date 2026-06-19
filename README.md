```
  ███████╗████████╗██╗     ██████╗ ██╗██████╗ ███████╗██╗     ██╗███╗   ██╗███████╗
  ██╔════╝╚══██╔══╝██║     ██╔══██╗██║██╔══██╗██╔════╝██║     ██║████╗  ██║██╔════╝
  █████╗     ██║   ██║     ██████╔╝██║██████╔╝█████╗  ██║     ██║██╔██╗ ██║█████╗
  ██╔══╝     ██║   ██║     ██╔═══╝ ██║██╔═══╝ ██╔══╝  ██║     ██║██║╚██╗██║██╔══╝
  ███████╗   ██║   ███████╗██║     ██║██║     ███████╗███████╗██║██║ ╚████║███████╗
  ╚══════╝   ╚═╝   ╚══════╝╚═╝     ╚═╝╚═╝     ╚══════╝╚══════╝╚═╝╚═╝  ╚═══╝╚══════╝
```

**High Volume Nightly Sync** · Legacy DB → Marketing Platform

```
  ⬡ Extract          ◈ Transform         ⬢ Load
  MySQL · 500/page   phones · dates      HubSpot · 50/batch
```

Nightly sync of customer records from a legacy database (MySQL) into HubSpot. Built to handle **~50,000 records** without overloading memory or hitting API rate limits.

## What is this?

A production ready **ETL pipeline** (Extract, Transform, Load) that runs on a schedule and moves customer data from an old system into HubSpot for marketing and sales.

**Extract:** Pulls records from MySQL in pages of 500, not all at once.

**Transform:** Cleans emails, phone numbers, and dates into a consistent format.

**Load:** Sends contacts to HubSpot in batches of 50, with pauses so you don't get rate limited.

Runs every night at **2:00 AM** by default. Tracks which rows synced successfully and which failed.

## Use cases

**Nightly CRM sync:** Keep HubSpot up to date with customers from a legacy MySQL database or internal CRM.

**Large migrations:** Move tens of thousands of contacts without loading everything into memory or tripping HubSpot's API limits.

**Repeatable runs:** Re-run safely. Already synced records are tracked so you don't duplicate work.

**Portfolio / learning:** Demonstrates pagination, batching, rate limiting, and scheduled jobs in a real world ETL flow.

## Try it in 2 minutes

No Docker, no HubSpot account, and no database setup required.

```bash
git clone git@github.com:ngk1004/ETL-Pipeline.git
cd ETL-Pipeline
npm install
npm run demo
```

You'll see a live run with **1,500 sample records**: extract, transform, batch load, and a success summary.

See all commands:

```bash
npm run help
```

Stress test at 50k records:

```bash
npm run demo:scale
```

## Run it for real (MySQL + HubSpot)

### Prerequisites

1. [Node.js](https://nodejs.org/) 20+
2. [Docker](https://www.docker.com/) for local MySQL (optional if you already have MySQL)
3. A [HubSpot Private App](https://developers.hubspot.com/docs/api/private-apps) token with **crm.objects.contacts.write**

### Steps

```bash
npm install

npm run docker:up
npm run seed

cp .env.example .env
# Edit .env: set HUBSPOT_ACCESS_TOKEN (and MYSQL_* if not using Docker defaults)

npm run run-once

npm run build
npm start
```

For local testing without HubSpot, add to `.env`:

```
USE_MOCK_HUBSPOT=true
```

## Common commands

| Command | What it does |
|---------|----------------|
| `npm run help` | Show all commands with the project banner |
| `npm run demo` | Polished demo run, great for screen recordings |
| `npm run verify` | Same pipeline test, plain terminal output |
| `npm run run-once` | Single production run (needs `.env` + MySQL) |
| `npm start` | Nightly scheduler |
| `npm test` | Run the test suite |

## Configuration

Copy `.env.example` to `.env` and fill in your values. The most important ones:

| Variable | Description |
|----------|-------------|
| `HUBSPOT_ACCESS_TOKEN` | Your HubSpot Private App token |
| `MYSQL_HOST`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE` | Source database |
| `CRON_SCHEDULE` | When to run (default: `0 2 * * *` = 2 AM daily) |
| `USE_MOCK_HUBSPOT` | Set to `true` to skip HubSpot API calls during dev |

See `.env.example` for pagination and batch size tuning.

## Requirements

Node.js 20+ and npm.

## License

MIT
