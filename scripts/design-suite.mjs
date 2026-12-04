// pnpm test:design — spec 08 sections 5 and 8. Compares each active board's regions with the
// page in the same state: box geometry and computed styles (5.1, `design/extract.ts`), the fonts
// each region uses, its visually hidden elements, axe per board state (5.4) and the waivers
// (4.3). The suite itself is tests/design/ (Playwright); this script narrows and starts it.
//
//   --board <id>[,<id>]   only these boards (`answer@1440`); default every active board
//   --region <name>       only this region of each board (`drawer`)
//   --port <n>            the app's port (default 3210); a server already answering there is used
//   --boards-port <n>     the pinned canvas's port (default 4173)
//   --build               build first, flagged (NEXT_PUBLIC_E2E=1), as test:e2e does
//   --pixels              check 5.2; not built (#151), so it refuses and exits 2
//
// The app must be a local production build made with NEXT_PUBLIC_E2E=1: the suite asks
// /e2e/states first and stops if it does not answer 200. Without --build the existing `.next` is
// served, which is what a run right after `pnpm test:e2e` or a flagged `pnpm build` wants.
// Check 5.3 (motion) is not built: no board names an interaction yet (spec 09 section 7.2).
import { spawnSync } from "node:child_process";
import process from "node:process";
import { boards } from "../design/manifest.ts";

const args = process.argv.slice(2);
const options = { board: [], region: "", port: 3210, boardsPort: 4173, build: false };

function usage(message) {
  console.error(`test:design: ${message}`);
  process.exit(2);
}

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  const value = () => {
    const next = args[++i];
    if (next === undefined || next.startsWith("--")) usage(`${arg} needs a value`);
    return next;
  };
  if (arg === "--board") options.board.push(...value().split(","));
  else if (arg === "--region") options.region = value();
  else if (arg === "--port") options.port = Number(value());
  else if (arg === "--boards-port") options.boardsPort = Number(value());
  else if (arg === "--build") options.build = true;
  else if (arg === "--pixels")
    usage(
      "check 5.2 (pixels) is not built: it runs in CI on Linux at the milestone level (spec 08 section 5.2)",
    );
  else usage(`unknown argument ${arg}`);
}

const ids = new Set(boards.map((b) => b.id));
for (const id of options.board) {
  if (!ids.has(id)) usage(`no board ${id}; boards are <state>@<width>, such as answer@1440`);
  const board = boards.find((b) => b.id === id);
  if (board?.status !== "active")
    usage(`${id} is pending: only active boards are compared (spec 08 section 4)`);
}
const regions = new Set(boards.flatMap((b) => b.regions.map((r) => r.region)));
if (options.region !== "" && !regions.has(options.region))
  usage(`no region ${options.region}; regions are ${[...regions].join(", ")}`);
for (const port of [options.port, options.boardsPort])
  if (!Number.isInteger(port) || port <= 0) usage(`not a port: ${port}`);

if (options.build) {
  const origin = process.env.NEXT_PUBLIC_SITE_ORIGIN ?? `http://127.0.0.1:${options.port}`;
  const built = spawnSync("node", ["--run", "build"], {
    stdio: "inherit",
    env: { ...process.env, NEXT_PUBLIC_E2E: "1", NEXT_PUBLIC_SITE_ORIGIN: origin },
  });
  if (built.status !== 0) process.exit(built.status ?? 1);
}

const started = Date.now();
const run = spawnSync(
  "node_modules/.bin/playwright",
  ["test", "--config", "tests/design/playwright.config.ts"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      DESIGN_PORT: String(options.port),
      DESIGN_BOARDS_PORT: String(options.boardsPort),
      DESIGN_BOARD: options.board.join(","),
      DESIGN_REGION: options.region,
    },
  },
);
console.log(`test:design: ${((Date.now() - started) / 1000).toFixed(1)} s`);
process.exit(run.status ?? 1);
