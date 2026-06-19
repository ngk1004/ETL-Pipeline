import { c, paint } from "./theme.js";

export const LOGO = `
${paint("  ███████╗████████╗██╗     ", c.cyan, c.bold)}${paint("██████╗ ██╗██████╗ ███████╗██╗     ██╗███╗   ██╗███████╗", c.magenta, c.bold)}
${paint("  ██╔════╝╚══██╔══╝██║     ", c.cyan)}${paint("██╔══██╗██║██╔══██╗██╔════╝██║     ██║████╗  ██║██╔════╝", c.magenta)}
${paint("  █████╗     ██║   ██║     ", c.cyan)}${paint("██████╔╝██║██████╔╝█████╗  ██║     ██║██╔██╗ ██║█████╗  ", c.magenta)}
${paint("  ██╔══╝     ██║   ██║     ", c.cyan)}${paint("██╔═══╝ ██║██╔═══╝ ██╔══╝  ██║     ██║██║╚██╗██║██╔══╝  ", c.magenta)}
${paint("  ███████╗   ██║   ███████╗", c.cyan)}${paint("██║     ██║██║     ███████╗███████╗██║██║ ╚████║███████╗", c.magenta)}
${paint("  ╚══════╝   ╚═╝   ╚══════╝", c.cyan)}${paint("╚═╝     ╚═╝╚═╝     ╚══════╝╚══════╝╚═╝╚═╝  ╚═══╝╚══════╝", c.magenta)}
`;

const FLOW = [
  { icon: "⬡", label: "Extract", detail: "MySQL · 500/page" },
  { icon: "◈", label: "Transform", detail: "phones · dates · email" },
  { icon: "⬢", label: "Load", detail: "HubSpot · 50/batch" },
];

export function divider(width = 58): string {
  return paint("  " + "─".repeat(width), c.gray);
}

export function showLogo(): void {
  console.log(LOGO);
  console.log();
  console.log(
    paint("  High-Volume Nightly Sync", c.bold, c.white) +
      paint("  ·  Legacy DB → Marketing Platform", c.gray)
  );
}

export function showFlowLine(): void {
  const flowLine = FLOW.map((step, i) => {
    const arrow = i < FLOW.length - 1 ? paint(" ──▸ ", c.dim) : "";
    return (
      paint(`  ${step.icon} `, c.yellow) +
      paint(step.label, c.bold, c.white) +
      paint(` ${step.detail}`, c.gray) +
      arrow
    );
  }).join("");
  console.log(flowLine);
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export async function showIntro(options?: {
  recordCount?: number;
  mode?: "demo" | "verify" | "start";
}): Promise<void> {
  const recordCount = options?.recordCount ?? 1500;
  const mode = options?.mode ?? "demo";

  console.clear();
  showLogo();
  console.log(divider());
  console.log();
  showFlowLine();
  console.log();
  console.log(divider());

  const steps =
    mode === "start"
      ? [
          "Loading configuration",
          "Checking MySQL connection",
          "Arming cron scheduler",
        ]
      : [
          "Initializing pipeline",
          "Seeding legacy customer data",
          "Preparing HubSpot batch loader",
        ];

  const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

  for (const step of steps) {
    for (let i = 0; i < 8; i++) {
      const frame = frames[i % frames.length];
      process.stdout.write(
        `\r  ${paint(frame, c.cyan)} ${paint(step, c.white)}${paint("...", c.dim)}   `
      );
      await sleep(60);
    }
    process.stdout.write(
      `\r  ${paint("✓", c.green)} ${paint(step, c.dim)}${" ".repeat(20)}\n`
    );
    await sleep(120);
  }

  console.log();
  if (mode === "demo" || mode === "verify") {
    console.log(
      paint("  ▸ ", c.cyan, c.bold) +
        paint(`Running verification`, c.bold, c.white) +
        paint(` · ${recordCount.toLocaleString()} records`, c.gray)
    );
  } else {
    console.log(
      paint("  ▸ ", c.cyan, c.bold) +
        paint("Pipeline ready", c.bold, c.white) +
        paint(" · cron armed for nightly sync", c.gray)
    );
  }
  console.log(divider());
  console.log();
}

export function showSuccess(stats: {
  recordCount: number;
  synced: number;
  failed: number;
  batches: number;
  durationMs: number;
}): void {
  console.log();
  console.log(paint("  ┌────────────────────────────────────────────────────┐", c.green));
  console.log(
    paint("  │", c.green) +
      paint("  ✅  PIPELINE VERIFICATION PASSED", c.bold, c.green) +
      "                              " +
      paint("│", c.green)
  );
  console.log(paint("  ├────────────────────────────────────────────────────┤", c.green));
  console.log(
    paint("  │", c.green) +
      `  Records processed   ${paint(String(stats.recordCount).padStart(8), c.bold, c.white)}` +
      "                       " +
      paint("│", c.green)
  );
  console.log(
    paint("  │", c.green) +
      `  Synced to HubSpot   ${paint(String(stats.synced).padStart(8), c.bold, c.green)}` +
      "                       " +
      paint("│", c.green)
  );
  console.log(
    paint("  │", c.green) +
      `  Invalid / failed    ${paint(String(stats.failed).padStart(8), c.bold, c.yellow)}` +
      "                       " +
      paint("│", c.green)
  );
  console.log(
    paint("  │", c.green) +
      `  API batches sent    ${paint(String(stats.batches).padStart(8), c.bold, c.cyan)}` +
      "                       " +
      paint("│", c.green)
  );
  console.log(
    paint("  │", c.green) +
      `  Duration            ${paint((stats.durationMs / 1000).toFixed(2) + "s", c.bold, c.white).padStart(14)}` +
      "                       " +
      paint("│", c.green)
  );
  console.log(paint("  └────────────────────────────────────────────────────┘", c.green));
  console.log();
}

export function showFailure(errors: string[]): void {
  console.log();
  console.log(paint("  ┌────────────────────────────────────────────────────┐", c.red));
  console.log(
    paint("  │", c.red) +
      paint("  ✖  PIPELINE VERIFICATION FAILED", c.bold, c.red) +
      "                               " +
      paint("│", c.red)
  );
  console.log(paint("  └────────────────────────────────────────────────────┘", c.red));
  for (const e of errors) {
    console.log(paint(`    • ${e}`, c.red));
  }
  console.log();
}
