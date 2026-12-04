// The arguments of `pnpm check:routes` (scripts/check-no-test-routes.mjs), parsed apart from the
// check so the unit tests read them without building or serving anything
// (tests/unit/check-routes-args.test.ts). `--build`, and `--port <n>` or `--port=<n>`; anything
// else, or a port that is not a whole number from 1 to 65535, is refused, and the script exits 2 as
// `check:content` and `test:design` do (review of batch b-16, finding 4: `--port=<n>` was ignored).

/** The port the check's server listens on when no `--port` is given. */
export const DEFAULT_PORT = 3150;

/**
 * @param {readonly string[]} args `process.argv.slice(2)`
 * @returns {{ ok: true, build: boolean, port: number } | { ok: false, error: string }}
 */
export function parseRouteArgs(args) {
  let build = false;
  let port = DEFAULT_PORT;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--build") {
      build = true;
      continue;
    }
    let value;
    if (arg === "--port") {
      value = args[index + 1];
      index += 1;
    } else if (arg.startsWith("--port=")) value = arg.slice("--port=".length);
    else return { ok: false, error: `check:routes: unknown argument ${arg}` };
    const number = /^\d+$/.test(value ?? "") ? Number(value) : Number.NaN;
    if (!Number.isInteger(number) || number < 1 || number > 65_535) {
      return {
        ok: false,
        error: `check:routes: --port needs a port number, not ${JSON.stringify(value ?? null)}`,
      };
    }
    port = number;
  }
  return { ok: true, build, port };
}
