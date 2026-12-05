// A small reader of this project's own TypeScript and JavaScript source, for the checks that need
// more than a regular expression over the text and less than a parser (S-2, #116): the module-graph
// walk that proves POST /api/agent cannot reach the mail function (finding R2, spec 04 section 11),
// and the parser-backed halves of rules 1, 4, 5 and 18 in scripts/check-rules.mjs (finding L1).
//
// No package is added for it. `oxc-parser` is not a dependency of this project, and the installed
// `typescript` is 7, whose package exposes no stable compiler API to a script. So this file does the
// two things those checks need and no more:
//
// 1. `maskSource` blanks comments, the text inside string and template literals, and the bodies of
//    regular-expression literals, keeping every newline and every offset, and returns the literals
//    it found with their values. What is left is code: an `import` inside a comment or a string is
//    no longer an import, and a brace inside a string no longer counts towards a block.
// 2. `importsOf` reads every import form from that code: `import … from`, a bare `import "…"`,
//    `export … from`, `export * from`, a dynamic `import()` and `require()`, with a template literal
//    as the specifier as well as a quoted one. A dynamic import or a require whose argument is not a
//    plain literal (a variable, a concatenation, a template with `${…}`) is returned with a null
//    specifier, so a caller can fail on it rather than skip it: a path the walk cannot follow is a
//    path it cannot clear.
//
// Its known limit is the one every hand-written lexer has: whether a `/` starts a regular
// expression or divides is decided from the token before it. A wrong guess is confined to one line,
// because a regular-expression literal cannot span lines and this reader gives up at the newline
// and reads the `/` as division instead. JSX text is read as code, so an apostrophe in it opens a
// string that ends at the newline; the checks that count braces read `.ts` modules only.

import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const REGEX_AFTER_WORD = new Set([
  "return",
  "typeof",
  "instanceof",
  "in",
  "of",
  "new",
  "delete",
  "void",
  "throw",
  "case",
  "do",
  "else",
  "yield",
  "await",
]);
const REGEX_AFTER_PUNCT = new Set("(,=:[!&|?{};+-*%<>~^");

/**
 * Blank comments, literal text and regular-expression bodies, keeping offsets and newlines.
 * @param {string} text
 * @returns {{ code: string, literals: { start: number, end: number, value: string, template: boolean, substitutions: boolean }[] }}
 */
export function maskSource(text) {
  const out = text.split("");
  const literals = [];
  const blank = (from, to) => {
    for (let k = from; k < to; k += 1) if (out[k] !== "\n") out[k] = " ";
  };
  // The kind of each open `{`: a block or object of code, or the `${` of a template literal.
  const stack = [];
  let i = 0;
  // The last significant token of code, to tell a regular expression from a division.
  let lastWord = "";
  let lastPunct = "";

  const readTemplate = (open) => {
    // `open` is the index of the backtick or of the `}` that closes a substitution.
    let k = open + 1;
    let value = "";
    while (k < text.length) {
      const c = text[k];
      if (c === "\\") {
        value += text.slice(k, k + 2);
        k += 2;
        continue;
      }
      if (c === "`") {
        blank(open + 1, k);
        return { end: k + 1, value, closed: true };
      }
      if (c === "$" && text[k + 1] === "{") {
        blank(open + 1, k);
        return { end: k + 2, value, closed: false };
      }
      value += c;
      k += 1;
    }
    blank(open + 1, text.length);
    return { end: text.length, value, closed: true };
  };

  let openTemplate = null;
  while (i < text.length) {
    const c = text[i];
    const next = text[i + 1];

    if (c === "/" && next === "/") {
      const end = text.indexOf("\n", i);
      const stop = end === -1 ? text.length : end;
      blank(i, stop);
      i = stop;
      continue;
    }
    if (c === "/" && next === "*") {
      const end = text.indexOf("*/", i + 2);
      const stop = end === -1 ? text.length : end + 2;
      blank(i, stop);
      i = stop;
      continue;
    }
    if (c === '"' || c === "'") {
      let k = i + 1;
      let value = "";
      while (k < text.length && text[k] !== c && text[k] !== "\n") {
        if (text[k] === "\\") {
          value += text[k + 1] ?? "";
          k += 2;
          continue;
        }
        value += text[k];
        k += 1;
      }
      const end = text[k] === c ? k + 1 : k;
      blank(i + 1, text[k] === c ? k : k);
      literals.push({ start: i, end, value, template: false, substitutions: false });
      i = end;
      lastWord = "";
      lastPunct = "literal";
      continue;
    }
    if (c === "`") {
      const part = readTemplate(i);
      openTemplate = {
        start: i,
        value: part.value,
        substitutions: !part.closed,
      };
      if (part.closed) {
        literals.push({ ...openTemplate, end: part.end, template: true });
        openTemplate = null;
      } else {
        stack.push({ kind: "template", literal: openTemplate });
        openTemplate = null;
      }
      i = part.end;
      lastWord = "";
      lastPunct = "literal";
      continue;
    }
    if (c === "{") {
      stack.push({ kind: "brace" });
      lastWord = "";
      lastPunct = "{";
      i += 1;
      continue;
    }
    if (c === "}") {
      const top = stack.pop();
      if (top !== undefined && top.kind === "template") {
        const part = readTemplate(i);
        if (part.closed) {
          literals.push({ ...top.literal, end: part.end, template: true });
        } else {
          stack.push(top);
        }
        i = part.end;
        lastWord = "";
        lastPunct = "literal";
        continue;
      }
      lastWord = "";
      lastPunct = "}";
      i += 1;
      continue;
    }
    if (c === "/") {
      const regex =
        lastWord !== ""
          ? REGEX_AFTER_WORD.has(lastWord)
          : REGEX_AFTER_PUNCT.has(lastPunct) || lastPunct === "";
      if (regex) {
        let k = i + 1;
        let inClass = false;
        let closed = false;
        while (k < text.length && text[k] !== "\n") {
          const d = text[k];
          if (d === "\\") {
            k += 2;
            continue;
          }
          if (d === "[") inClass = true;
          else if (d === "]") inClass = false;
          else if (d === "/" && !inClass) {
            closed = true;
            break;
          }
          k += 1;
        }
        if (closed) {
          blank(i + 1, k);
          i = k + 1;
          while (i < text.length && /[a-z]/i.test(text[i])) i += 1;
          lastWord = "";
          lastPunct = "literal";
          continue;
        }
      }
      lastWord = "";
      lastPunct = "/";
      i += 1;
      continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let k = i + 1;
      while (k < text.length && /[\w$]/.test(text[k])) k += 1;
      lastWord = text.slice(i, k);
      lastPunct = "";
      i = k;
      continue;
    }
    if (/\d/.test(c)) {
      let k = i + 1;
      while (k < text.length && /[\w.]/.test(text[k])) k += 1;
      lastWord = "";
      lastPunct = "number";
      i = k;
      continue;
    }
    if (!/\s/.test(c)) {
      lastWord = "";
      lastPunct = c;
    }
    i += 1;
  }
  literals.sort((a, b) => a.start - b.start);
  return { code: out.join(""), literals };
}

/** Line number (from 1) of an offset. */
export function lineAt(text, offset) {
  let line = 1;
  for (let k = 0; k < offset && k < text.length; k += 1) if (text[k] === "\n") line += 1;
  return line;
}

/**
 * The tokens of masked code: words, single punctuation characters, and literals.
 * @returns {{ kind: "word" | "punct" | "literal", text: string, start: number, literal?: object }[]}
 */
export function tokensOf(masked) {
  const byStart = new Map(masked.literals.map((literal) => [literal.start, literal]));
  const { code } = masked;
  const tokens = [];
  let i = 0;
  while (i < code.length) {
    const literal = byStart.get(i);
    if (literal !== undefined) {
      tokens.push({ kind: "literal", text: "", start: i, literal });
      // A template with substitutions is not jumped over: the code inside its `${…}` is code.
      i = literal.substitutions ? i + 1 : literal.end;
      continue;
    }
    const c = code[i];
    if (/\s/.test(c)) {
      i += 1;
      continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let k = i + 1;
      while (k < code.length && /[\w$]/.test(code[k])) k += 1;
      tokens.push({ kind: "word", text: code.slice(i, k), start: i });
      i = k;
      continue;
    }
    tokens.push({ kind: "punct", text: c, start: i });
    i += 1;
  }
  return tokens;
}

/**
 * Every import a module makes, in every form.
 * @param {string} text the module's source
 * @returns {{ specifier: string | null, form: "import" | "side-effect" | "export-from" | "dynamic" | "require", typeOnly: boolean, line: number }[]}
 */
export function importsOf(text) {
  const masked = maskSource(text);
  const tokens = tokensOf(masked);
  const found = [];
  const at = (k) => tokens[k];
  const is = (k, kind, value) =>
    at(k) !== undefined && at(k).kind === kind && (value === undefined || at(k).text === value);
  const plain = (token) =>
    token !== undefined && token.kind === "literal" && !token.literal.substitutions;
  const push = (specifier, form, typeOnly, start) =>
    found.push({ specifier, form, typeOnly, line: lineAt(text, start) });

  // A call's argument: a plain literal followed by `)` or `,`, or nothing that can be followed.
  const callArgument = (k, form, start) => {
    const arg = at(k);
    const after = at(k + 1);
    if (plain(arg) && after !== undefined && (after.text === ")" || after.text === ",")) {
      push(arg.literal.value, form, false, arg.start);
    } else {
      push(null, form, false, start);
    }
  };

  for (let k = 0; k < tokens.length; k += 1) {
    const token = tokens[k];
    if (token.kind !== "word") continue;
    const before = at(k - 1);
    if (before !== undefined && before.kind === "punct" && before.text === ".") continue;

    if (token.text === "import") {
      if (is(k + 1, "punct", "(")) {
        callArgument(k + 2, "dynamic", token.start);
        continue;
      }
      if (is(k + 1, "punct", ".")) continue; // import.meta
      if (plain(at(k + 1))) {
        push(at(k + 1).literal.value, "side-effect", false, at(k + 1).start);
        continue;
      }
      const typeOnly =
        is(k + 1, "word", "type") && !is(k + 2, "punct", ",") && !is(k + 2, "word", "from");
      // `import x = require("…")` is TypeScript's import-equals; its require is read below.
      for (let j = k + 1; j < tokens.length; j += 1) {
        const t = at(j);
        if (t.kind === "punct" && (t.text === ";" || t.text === "=")) break;
        if (t.kind === "literal") {
          if (is(j - 1, "word", "from") && plain(t)) {
            push(t.literal.value, "import", typeOnly, t.start);
          }
          break;
        }
      }
      continue;
    }

    if (token.text === "export") {
      let j = k + 1;
      const typeOnly =
        is(j, "word", "type") && (is(j + 1, "punct", "{") || is(j + 1, "punct", "*"));
      if (typeOnly) j += 1;
      if (is(j, "punct", "{")) {
        let depth = 0;
        for (; j < tokens.length; j += 1) {
          if (is(j, "punct", "{")) depth += 1;
          if (is(j, "punct", "}")) {
            depth -= 1;
            if (depth === 0) break;
          }
        }
        if (is(j + 1, "word", "from") && plain(at(j + 2))) {
          push(at(j + 2).literal.value, "export-from", typeOnly, at(j + 2).start);
        }
      } else if (is(j, "punct", "*")) {
        for (let m = j + 1; m < Math.min(tokens.length, j + 5); m += 1) {
          if (is(m, "word", "from") && plain(at(m + 1))) {
            push(at(m + 1).literal.value, "export-from", typeOnly, at(m + 1).start);
            break;
          }
        }
      }
      continue;
    }

    if (token.text === "require" && is(k + 1, "punct", "(")) {
      callArgument(k + 2, "require", token.start);
    }
  }
  return found;
}

const EXTENSIONS = [".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs", ".json"];
const CODE = /\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;

/** tsconfig.json's `paths`, as prefix → target directories, or the project's `@/` → `src/`. */
export function readAliases(root) {
  const fallback = [{ prefix: "@/", targets: [path.join(root, "src") + path.sep] }];
  const file = path.join(root, "tsconfig.json");
  if (!existsSync(file)) return fallback;
  const paths = JSON.parse(readFileSync(file, "utf8"))?.compilerOptions?.paths;
  if (paths === undefined) return fallback;
  return Object.entries(paths).map(([pattern, targets]) => ({
    prefix: pattern.replace(/\*$/, ""),
    targets: targets.map((target) => path.resolve(root, target.replace(/\*$/, ""))),
    exact: !pattern.endsWith("*"),
  }));
}

function existingFile(candidate) {
  return existsSync(candidate) && statSync(candidate).isFile();
}

function probe(base) {
  if (existingFile(base)) return base;
  // TypeScript's ESM convention: `./x.js` names `./x.ts`.
  const swapped = base.replace(/\.(m|c)?js$/, (_, kind) => `.${kind ?? ""}ts`);
  if (swapped !== base && existingFile(swapped)) return swapped;
  if (swapped !== base && existingFile(`${swapped}x`)) return `${swapped}x`;
  for (const extension of EXTENSIONS) if (existingFile(base + extension)) return base + extension;
  for (const extension of EXTENSIONS) {
    const index = path.join(base, `index${extension}`);
    if (existingFile(index)) return index;
  }
  return null;
}

/** The package a bare specifier names: `@scope/name` or `name`, and `node:fs` as itself. */
export function packageOf(specifier) {
  if (specifier.startsWith("node:")) return specifier;
  const parts = specifier.split("/");
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
}

/**
 * Where a specifier leads from a file: a file of the project, a package, or nowhere.
 * @returns {{ kind: "file", file: string } | { kind: "package", name: string } | { kind: "unresolved" }}
 */
export function resolveImport(fromFile, specifier, aliases) {
  if (
    specifier.startsWith("./") ||
    specifier.startsWith("../") ||
    specifier === "." ||
    specifier === ".."
  ) {
    const file = probe(path.resolve(path.dirname(fromFile), specifier));
    return file === null ? { kind: "unresolved" } : { kind: "file", file };
  }
  if (specifier.startsWith("/")) {
    const file = probe(specifier);
    return file === null ? { kind: "unresolved" } : { kind: "file", file };
  }
  for (const alias of aliases) {
    const match =
      alias.exact === true ? specifier === alias.prefix : specifier.startsWith(alias.prefix);
    if (!match) continue;
    for (const target of alias.targets) {
      const file = probe(path.join(target, specifier.slice(alias.prefix.length)));
      if (file !== null) return { kind: "file", file };
    }
    return { kind: "unresolved" };
  }
  return { kind: "package", name: packageOf(specifier) };
}

/**
 * Every module reachable from the entries, following every import form.
 * @param {string[]} entries absolute paths
 * @param {{ aliases: ReturnType<typeof readAliases>, followTypeOnly?: boolean }} options
 */
export function moduleGraph(entries, options) {
  const followTypeOnly = options.followTypeOnly ?? true;
  const files = new Map();
  const packages = new Map();
  const unresolved = [];
  const nonLiteral = [];
  const queue = [];
  for (const entry of entries) {
    files.set(entry, null);
    queue.push(entry);
  }
  while (queue.length > 0) {
    const file = queue.shift();
    if (!CODE.test(file)) continue;
    for (const ref of importsOf(readFileSync(file, "utf8"))) {
      if (ref.typeOnly && !followTypeOnly) continue;
      if (ref.specifier === null) {
        nonLiteral.push({ file, form: ref.form, line: ref.line });
        continue;
      }
      const target = resolveImport(file, ref.specifier, options.aliases);
      if (target.kind === "unresolved") {
        unresolved.push({ file, specifier: ref.specifier, line: ref.line });
      } else if (target.kind === "package") {
        const from = packages.get(target.name) ?? [];
        from.push(file);
        packages.set(target.name, from);
      } else if (!files.has(target.file)) {
        files.set(target.file, file);
        queue.push(target.file);
      }
    }
  }
  return { files, packages, unresolved, nonLiteral };
}
