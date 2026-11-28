import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Spec 04 section 8 and spec 06 section 4: the `initBotId({ protect: [...] })` list in
// `instrumentation-client.ts` is **load-bearing, not cosmetic** — a route missing from it makes
// `checkBotId()` in that route's handler fail — and it lives in a different file from the handler.
// This suite is what makes the pair testable: every route that calls `checkBotId()` must appear in
// the list, with the methods it exports.

const repoRoot = path.resolve(import.meta.dirname, "..", "..");
const CLIENT = path.join(repoRoot, "instrumentation-client.ts");

function routeFiles(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) routeFiles(full, found);
    else if (entry.name === "route.ts") found.push(full);
  }
  return found;
}

/** `src/app/api/contact/route.ts` to `/api/contact`. */
function pathOf(file: string): string {
  const relative = path.relative(path.join(repoRoot, "src", "app"), path.dirname(file));
  return `/${relative.split(path.sep).join("/")}`;
}

const routes = routeFiles(path.join(repoRoot, "src", "app"));
const client = readFileSync(CLIENT, "utf8");

describe("BotID registration", () => {
  it("has at least one route to protect, so this suite is not vacuous", () => {
    const protected_ = routes.filter((file) => readFileSync(file, "utf8").includes("checkBotId("));
    expect(protected_.length).toBeGreaterThan(0);
  });

  for (const file of routes) {
    const source = readFileSync(file, "utf8");
    if (!source.includes("checkBotId(")) continue;
    const route = pathOf(file);

    it(`lists ${route} in initBotId's protect array`, () => {
      expect(client).toContain(`path: "${route}"`);
    });

    for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE"]) {
      if (!new RegExp(`export\\s+async\\s+function\\s+${method}\\b`).test(source)) continue;
      it(`lists ${route} for ${method}`, () => {
        // `*` matches any method, so either spelling satisfies the registration.
        const listed =
          new RegExp(`path:\\s*"${route}"[^}]*method:\\s*"(?:${method}|\\*)"`).test(client) ||
          new RegExp(`method:\\s*"(?:${method}|\\*)"[^}]*path:\\s*"${route}"`).test(client);
        expect(listed).toBe(true);
      });
    }
  }

  it("does not list /api/agent, which can send nothing and is off in production", () => {
    expect(client).not.toContain('path: "/api/agent"');
  });

  it("calls initBotId from botid/client/core", () => {
    expect(client).toContain('from "botid/client/core"');
    expect(client).toContain("initBotId(");
  });
});
