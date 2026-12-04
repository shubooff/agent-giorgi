// What `pnpm check:routes` (scripts/check-no-test-routes.mjs, assertion 4a) counts as a server
// variable reaching the browser: a leak, not a mention (#194). Until #194 any file under
// `.next/static/` that held a server variable's name as a substring failed the check, so a framework
// or dependency chunk that merely says `"VERCEL_URL"` in a message would have failed it with nothing
// leaked.
//
// The shapes below were measured on Next.js 16.4.6 (Turbopack) by building, once and not committed,
// a client component that imported `src/env.ts` without `server-only` and read the environment
// (docs/log/2026-12-05-194-check-routes-mentions.md). The client chunk held:
//
// - member reads, rewritten from `process.env.CONTACT_TO` and `process.env["RESEND_API_KEY"]` alike
//   to `t.default.env.CONTACT_TO`: Next's `process` polyfill is a module, so the text never says
//   `process.env`, and a `process.env.<NAME>` pattern would have missed this real leak;
// - reads of the parsed object, `v.VERCEL_ENV`;
// - the module's tables as object keys, `,CONTACT_TO:o.F().optional()` and
//   `{LIVE_AGENT:t.default.env.LIVE_AGENT`; an inlined value would sit in the same place, `CONTACT_TO:"…"`;
// - a destructuring read, `let{CONTACT_TO:n,KV_REST_API_TOKEN:r}=t.default.env`;
// - the module's own error text, `Invalid server environment`, which survives minification.
//
// So a name counts as leaked where it is code: after `.` or `?.`, as a quoted bracket index, as an
// object or destructuring key (quoted or not) followed by `:`, or as a shorthand key of a pattern
// destructured from an `env` object. A name inside a string as prose (`"VERCEL_URL"`, `"set
// VERCEL_URL first"`, a list of names in an array) is a mention and passes. Source maps (`.map`) are
// skipped: they are not code the browser runs, and a module that leaked is in its chunk as well.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

/** The error text of `src/env.ts`'s server table; the check fails if the module stops holding it. */
export const ENV_MODULE_MARKER = "Invalid server environment";

/**
 * Every file under `dir`, recursively; none when it does not exist.
 * @param {string} dir
 * @param {string[]} [files]
 * @returns {string[]}
 */
export function walk(dir, files = []) {
  if (!existsSync(dir)) return files;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (entry.isFile()) files.push(full);
  }
  return files;
}

const NAME = /^[A-Z][A-Z0-9_]*$/;
// Not part of a longer identifier on either side.
const END = "(?![\\w$])";

/**
 * The code shapes of one server variable's name, each with what it is called in a failure.
 * @param {string} name
 * @returns {[string, RegExp][]}
 */
function shapes(name) {
  if (!NAME.test(name))
    throw new Error(`not an environment variable name: ${JSON.stringify(name)}`);
  return [
    // No whitespace after the dot: code never has it, and prose ("is not set. VERCEL_URL …") does.
    ["a member read", new RegExp(`(?:\\?\\.|\\.)${name}${END}`)],
    ["a bracket read", new RegExp(`\\[\\s*(["'\`])${name}\\1\\s*\\]`)],
    ["an object key", new RegExp(`[{,]\\s*(?:${name}${END}|(["'])${name}\\1)\\s*:`)],
    [
      "a key destructured from env",
      new RegExp(
        `\\{[^{}]*(?<![\\w$"'])${name}${END}[^{}]*\\}\\s*=\\s*(?:[\\w$]+\\s*\\.\\s*)*env${END}`,
      ),
    ],
  ];
}

/**
 * The leaks in one file's text: one line per name and shape found, plus the env module's marker.
 * An empty list means nothing leaked, whatever the text mentions.
 * @param {string} text
 * @param {readonly string[]} names
 * @returns {string[]}
 */
export function serverNameLeaks(text, names) {
  const found = [];
  if (text.includes(ENV_MODULE_MARKER)) found.push(`the env module (${ENV_MODULE_MARKER})`);
  for (const name of names) {
    for (const [shape, pattern] of shapes(name)) {
      const match = pattern.exec(text);
      if (match !== null) found.push(`${name} as ${shape} (${match[0].trim()})`);
    }
  }
  return found;
}

/**
 * The leaks in every file under `dir` but source maps, as `<file> holds <leak>`.
 * @param {string} dir
 * @param {readonly string[]} names
 * @param {string} [relativeTo]
 * @returns {string[]}
 */
export function serverNameLeaksIn(dir, names, relativeTo = dir) {
  const hits = [];
  for (const file of walk(dir)) {
    if (file.endsWith(".map")) continue;
    for (const leak of serverNameLeaks(readFileSync(file, "latin1"), names)) {
      hits.push(`${path.relative(relativeTo, file)} holds ${leak}`);
    }
  }
  return hits;
}
