import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { c, paint } from "./theme.js";
import { divider, showFlowLine, showLogo } from "./banner.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(
  readFileSync(resolve(__dirname, "../../package.json"), "utf-8")
) as { version: string };

interface Command {
  cmd: string;
  desc: string;
  highlight?: boolean;
}

interface Section {
  title: string;
  icon: string;
  commands: Command[];
}

const SECTIONS: Section[] = [
  {
    title: "Get Started",
    icon: "◆",
    commands: [
      { cmd: "npm run help", desc: "Show this guide", highlight: true },
      { cmd: "npm run demo", desc: "Polished demo with banner — best for screen recordings" },
      { cmd: "npm run verify", desc: "Plain e2e test (1,500 records, no Docker needed)" },
      { cmd: "npm install", desc: "Install dependencies" },
    ],
  },
  {
    title: "Production",
    icon: "⬢",
    commands: [
      { cmd: "npm run docker:up", desc: "Start local MySQL via Docker" },
      { cmd: "npm run seed", desc: "Load 1,000 sample customers into MySQL" },
      { cmd: "npm run run-once", desc: "Run pipeline once (needs .env + MySQL)" },
      { cmd: "npm start", desc: "Build & run nightly cron scheduler (2 AM default)" },
    ],
  },
  {
    title: "Scale & Stress",
    icon: "⬡",
    commands: [
      { cmd: "npm run demo:scale", desc: "Demo with 50,000 records (~1 min)" },
      { cmd: "npm run verify:scale", desc: "Plain 50k verification (CI-friendly)" },
    ],
  },
  {
    title: "Development",
    icon: "◈",
    commands: [
      { cmd: "npm test", desc: "Run unit & integration tests" },
      { cmd: "npm run build", desc: "Compile TypeScript to dist/" },
      { cmd: "npm run lint", desc: "Type-check without emitting" },
      { cmd: "npm run dev", desc: "Run scheduler in dev mode (tsx)" },
    ],
  },
];

function padEnd(str: string, len: number): string {
  // Strip ANSI for length calculation
  const visible = str.replace(/\x1b\[[0-9;]*m/g, "");
  const pad = Math.max(0, len - visible.length);
  return str + " ".repeat(pad);
}

function printCommand(cmd: string, desc: string, highlight = false): void {
  const cmdPainted = highlight
    ? paint(cmd, c.bold, c.cyan)
    : paint(cmd, c.cyan);
  console.log(`    ${padEnd(cmdPainted, 28)} ${paint(desc, c.gray)}`);
}

function printSection(section: Section): void {
  console.log(
    paint(`  ${section.icon} `, c.yellow) +
      paint(section.title, c.bold, c.white)
  );
  for (const { cmd, desc, highlight } of section.commands) {
    printCommand(cmd, desc, highlight);
  }
  console.log();
}

export function showHelp(): void {
  console.clear();
  showLogo();
  console.log(divider());
  console.log();
  showFlowLine();
  console.log();
  console.log(
    paint("  v" + pkg.version, c.dim) +
      paint("  ·  ", c.gray) +
      paint("npm run help", c.cyan) +
      paint("  ·  ", c.gray) +
      paint("MySQL → HubSpot nightly sync", c.dim)
  );
  console.log(divider());
  console.log();

  for (const section of SECTIONS) {
    printSection(section);
  }

  console.log(divider());
  console.log();
  console.log(paint("  Quick start", c.bold, c.white));
  console.log();
  console.log(
    paint("    1.", c.cyan) +
      paint(" npm install", c.bold, c.white) +
      paint(" && npm run demo", c.bold, c.white)
  );
  console.log(
    paint("    2.", c.cyan) +
      paint(" cp .env.example .env", c.white) +
      paint("  — add HUBSPOT_ACCESS_TOKEN for production", c.gray)
  );
  console.log(
    paint("    3.", c.cyan) +
      paint(" npm run docker:up && npm run seed && npm run run-once", c.white)
  );
  console.log();
  console.log(divider());
  console.log();
  console.log(
    paint("  Docs → ", c.gray) +
      paint("README.md", c.cyan) +
      paint("  ·  Repo → ", c.gray) +
      paint("github.com/ngk1004/ETL-Pipeline", c.cyan)
  );
  console.log();
}
