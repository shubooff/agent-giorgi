// A small reader of this project's own TypeScript and JavaScript source, for the checks that need
// more than a regular expression over the text and less than a parser (S-2, #116): the module-graph
// walk that proves POST /api/agent cannot reach the mail function (finding R2, spec 04 section 11),
// and the parser-backed halves of rules 1, 4, 5, 10 and 18 in scripts/check-rules.mjs.
//
// No package is added for it. `oxc-parser` is not a dependency of this project, and the installed
// `typescript` is 7, whose package exposes no stable compiler API to a script. So this file does the
// two things those checks need and no more:
//
// 1. `maskSource` blanks comments, the text inside string and template literals, and the bodies of
//    regular-expression literals, keeping every newline and every offset, and returns the literals
//    it found with their values (escapes decoded, so `"resend"` is `resend`). What is left is
//    code: an `import` inside a comment or a string is no longer an import, and a brace inside a
//    string no longer counts towards a block.
// 2. `importsOf` reads every import form from that code: `import … from`, a bare `import "…"`,
//    `export … from`, `export * from`, a dynamic `import()`, `require()` and `import.meta.glob()`,
//    with a template literal as the specifier as well as a quoted one. A load whose target it cannot
//    read is returned with a null specifier, so a caller can fail on it rather than skip it: a
//    dynamic import or require of anything but a plain literal, a glob of anything but literal
//    patterns, `require` used other than by a direct call (`const r = require`, `module.require`,
//    `createRequire`), `eval`, and `Function`. A path the walk cannot follow is a path it cannot
//    clear (review of batch b-19, finding M5).
//
// Whether a `/` starts a regular expression or divides is decided from the token before it, as
// every hand-written lexer does. The cases this project's code has, and the review's plants, are
// read the way the language reads them: a `/` after a property name (`x.of / 2`), after a postfix
// `++`, `--` or `!`, after a name that is not an expression keyword, after `]` or a literal is
// division; after an operator, `(`, `,`, an expression keyword (`return`, `typeof`, `of` inside the
// parentheses of a `for`), the `)` of an `if`, `while`, `for` or `with`, or the `}` of a block, it
// starts a regular expression. A regular-expression literal cannot span lines, so a wrong guess
// that reads a division as one gives up at the newline and reads the `/` as division instead.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

// Words after which a `/` starts a regular expression. `of` is one only inside a `for (…)`; as a
// name (`const of = 4; of / 2`) it divides.
const EXPRESSION_KEYWORDS = new Set([
  "return",
  "typeof",
  "instanceof",
  "in",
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
// Single punctuation after which a `/` starts a regular expression. `)`, `]` and `}` are decided
// on their own; `++`, `--` and a postfix `!` are read as their own tokens before they get here.
const EXPRESSION_PUNCT = new Set("(,=:[!&|?{};+-*%<>~^");
// The words whose `(…)` is a condition, so a `/` after its `)` starts a statement.
const CONDITION_WORDS = new Set(["if", "while", "for", "with"]);
// A `{` after one of these opens a block, not an object literal.
const BLOCK_WORDS = new Set(["else", "try", "finally", "do"]);

const ESCAPES = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", v: "\v", 0: "\0" };

/** The value of a string's raw text, its escapes decoded. */
function cook(raw) {
  let value = "";
  for (let k = 0; k < raw.length; k += 1) {
    const c = raw[k];
    if (c !== "\\") {
      value += c;
      continue;
    }
    const d = raw[k + 1];
    if (d === undefined) break;
    if (d === "\r" && raw[k + 2] === "\n") {
      k += 2;
      continue;
    }
    if (d === "\n" || d === "\r" || d === "\u2028" || d === "\u2029") {
      k += 1;
      continue;
    }
    if (d === "x" && /^[0-9a-f]{2}$/i.test(raw.slice(k + 2, k + 4))) {
      value += String.fromCharCode(Number.parseInt(raw.slice(k + 2, k + 4), 16));
      k += 3;
      continue;
    }
    if (d === "u" && raw[k + 2] === "{") {
      const close = raw.indexOf("}", k + 3);
      const hex = close === -1 ? "" : raw.slice(k + 3, close);
      if (/^[0-9a-f]{1,6}$/i.test(hex)) {
        value += String.fromCodePoint(Number.parseInt(hex, 16));
        k = close;
        continue;
      }
    }
    if (d === "u" && /^[0-9a-f]{4}$/i.test(raw.slice(k + 2, k + 6))) {
      value += String.fromCharCode(Number.parseInt(raw.slice(k + 2, k + 6), 16));
      k += 5;
      continue;
    }
    value += ESCAPES[d] ?? d;
    k += 1;
  }
  return value;
}

const ID_START = /[\p{ID_Start}$_]/u;
const ID_PART = /[\p{ID_Continue}$\u200c\u200d]/u;

/**
 * Blank comments, literal text, JSX text and regular-expression bodies, keeping offsets and
 * newlines.
 *
 * `options.jsx` reads JSX, for `.tsx` and `.jsx` files: an element in an expression position is
 * read tag by tag, its text is blanked like a string's (so `don't`, `https://` and `a /* b` in it
 * are text, not a quote, a comment or a regular expression), and each `{…}` in it is code. `</` is
 * a closing tag there, never a regular expression (review of batch b-19, correctness finding 7).
 *
 * `problems` lists what valid code never has: a string or regular expression that does not close
 * on its line, a comment, template or JSX element that does not close, a `}` with nothing open,
 * and braces still open at the end. Each means this reader misread the file, so a check that
 * counts braces or reads imports from it must not trust it; the checks report it instead of
 * reading on (finding 7: a misread must not quietly shift the brace depth for the rest of a file).
 * @param {string} text
 * @param {{ jsx?: boolean }} [options]
 * @returns {{
 *   code: string,
 *   literals: { start: number, end: number, value: string, template: boolean, substitutions: boolean, closed: boolean }[],
 *   regexes: { start: number, end: number, certain: boolean }[],
 *   jsxText: { start: number, end: number, closed: boolean }[],
 *   problems: { offset: number, message: string }[],
 * }}
 */
export function maskSource(text, options = {}) {
  const jsx = options.jsx === true;
  const n = text.length;
  const out = text.split("");
  const literals = [];
  const regexes = [];
  const jsxText = [];
  const problems = [];
  const problem = (offset, message) => problems.push({ offset, message });
  const blank = (from, to) => {
    for (let k = from; k < to; k += 1) if (out[k] !== "\n") out[k] = " ";
  };
  // The last significant token, to tell a regular expression from a division:
  // { kind: "start" | "word" | "punct" | "literal" | "number", text, property?, condition?, block?, before? }
  let prev = { kind: "start", text: "" };

  /** Whether a `/` (or, later, a `<`) at this point starts an expression operand. */
  const expressionStart = () => {
    switch (prev.kind) {
      case "start":
        return true;
      case "word":
        if (prev.property) return false;
        if (prev.text === "of") return prev.inFor === true;
        return EXPRESSION_KEYWORDS.has(prev.text);
      case "punct":
        if (prev.text === ")") return prev.condition === true;
        if (prev.text === "}") return prev.block === true;
        if (prev.text === "]" || prev.text === "++" || prev.text === "--" || prev.text === "!post")
          return false;
        if (prev.text === "=>" || prev.text === "...") return true;
        return EXPRESSION_PUNCT.has(prev.text);
      default:
        return false;
    }
  };

  /** A `{` here opens a block (true) or an object literal or type (false). */
  const opensBlock = () => {
    switch (prev.kind) {
      case "start":
        return true;
      case "word":
        if (prev.property) return false;
        if (BLOCK_WORDS.has(prev.text)) return true;
        return !EXPRESSION_KEYWORDS.has(prev.text);
      case "punct":
        return [";", "{", "}", ")", "=>", ">"].includes(prev.text);
      default:
        return false;
    }
  };

  /** A quoted string from its opening quote; returns the offset after it. */
  const readString = (i) => {
    const quote = text[i];
    let k = i + 1;
    while (k < n && text[k] !== quote && text[k] !== "\n") {
      if (text[k] === "\\") {
        k += text[k + 1] === "\r" && text[k + 2] === "\n" ? 3 : 2;
        continue;
      }
      k += 1;
    }
    const closed = text[k] === quote;
    const end = closed ? k + 1 : k;
    if (!closed) problem(i, "a string that does not close on its line");
    blank(i + 1, k);
    literals.push({
      start: i,
      end,
      value: cook(text.slice(i + 1, k)),
      template: false,
      substitutions: false,
      closed,
    });
    return end;
  };

  /** A template literal from its backtick, reading each `${…}` as code; returns the offset after it. */
  const readTemplate = (i) => {
    let k = i + 1;
    let partStart = k;
    let head = null;
    let substitutions = false;
    while (k < n) {
      const c = text[k];
      if (c === "\\") {
        k += 2;
        continue;
      }
      if (c === "`") {
        blank(partStart, k);
        head ??= cook(text.slice(partStart, k));
        literals.push({
          start: i,
          end: k + 1,
          value: head,
          template: true,
          substitutions,
          closed: true,
        });
        return k + 1;
      }
      if (c === "$" && text[k + 1] === "{") {
        blank(partStart, k);
        head ??= cook(text.slice(partStart, k));
        substitutions = true;
        prev = { kind: "punct", text: "{" };
        const close = scanCode(k + 2, true);
        k = close + 1;
        partStart = k;
        continue;
      }
      k += 1;
    }
    blank(partStart, n);
    head ??= cook(text.slice(partStart, n));
    problem(i, "a template literal that does not close");
    literals.push({ start: i, end: n, value: head, template: true, substitutions, closed: false });
    return n;
  };

  /** The closing `/` of a regular-expression literal, or -1 when it does not close on the line. */
  const regexClose = (i) => {
    let k = i + 1;
    let inClass = false;
    while (k < n && text[k] !== "\n") {
      const d = text[k];
      if (d === "\\") {
        k += 2;
        continue;
      }
      if (d === "[") inClass = true;
      else if (d === "]") inClass = false;
      else if (d === "/" && !inClass) return k;
      k += 1;
    }
    return -1;
  };

  /**
   * Code from `i`. With `untilBrace`, stops at the `}` that closes the `{` before `i` (a template's
   * `${` or, later, a JSX expression) and returns its offset; otherwise runs to the end.
   */
  function scanCode(i, untilBrace) {
    const braces = [];
    const parens = [];
    while (i < n) {
      const c = text[i];
      const next = text[i + 1];

      if (c === "/" && next === "/") {
        const end = text.indexOf("\n", i);
        const stop = end === -1 ? n : end;
        blank(i, stop);
        i = stop;
        continue;
      }
      if (c === "/" && next === "*") {
        const end = text.indexOf("*/", i + 2);
        if (end === -1) problem(i, "a block comment that does not close");
        const stop = end === -1 ? n : end + 2;
        blank(i, stop);
        i = stop;
        continue;
      }
      if (c === '"' || c === "'") {
        i = readString(i);
        prev = { kind: "literal", text: "" };
        continue;
      }
      if (c === "`") {
        i = readTemplate(i);
        prev = { kind: "literal", text: "" };
        continue;
      }
      if (c === "{") {
        braces.push({ block: opensBlock() });
        prev = { kind: "punct", text: "{" };
        i += 1;
        continue;
      }
      if (c === "}") {
        if (braces.length === 0) {
          if (untilBrace) return i;
          problem(i, "a `}` with nothing open");
          prev = { kind: "punct", text: "}", block: true };
          i += 1;
          continue;
        }
        const open = braces.pop();
        prev = { kind: "punct", text: "}", block: open.block };
        i += 1;
        continue;
      }
      if (c === "(") {
        const forAwait =
          prev.kind === "word" &&
          prev.text === "await" &&
          prev.before?.kind === "word" &&
          prev.before.text === "for";
        const keyword = prev.kind === "word" && !prev.property ? prev.text : "";
        parens.push({
          condition: CONDITION_WORDS.has(keyword) || forAwait,
          isFor: keyword === "for" || forAwait,
        });
        prev = { kind: "punct", text: "(" };
        i += 1;
        continue;
      }
      if (c === ")") {
        const open = parens.pop();
        prev = { kind: "punct", text: ")", condition: open?.condition === true };
        i += 1;
        continue;
      }
      if (c === "/") {
        if (expressionStart()) {
          // After a `}` the guess between a block and an object literal is a guess; every other
          // place a regular expression starts is certain.
          const certain = !(prev.kind === "punct" && prev.text === "}");
          const close = regexClose(i);
          if (close !== -1) {
            blank(i + 1, close);
            let end = close + 1;
            while (end < n && ID_PART.test(text[end])) end += 1;
            regexes.push({ start: i, end, certain });
            i = end;
            prev = { kind: "literal", text: "" };
            continue;
          }
          if (certain) problem(i, "a regular expression that does not close on its line");
        }
        prev = { kind: "punct", text: "/" };
        i += 1;
        continue;
      }
      if (c === "<" && jsx && expressionStart() && startsJsx(i)) {
        i = readJsxElement(i);
        prev = { kind: "literal", text: "" };
        continue;
      }
      if ((c === "+" || c === "-") && next === c) {
        prev = { kind: "punct", text: c + c };
        i += 2;
        continue;
      }
      if (c === "=" && next === ">") {
        prev = { kind: "punct", text: "=>" };
        i += 2;
        continue;
      }
      if (c === "!" && next !== "=") {
        // A `!` right after an operand is TypeScript's non-null assertion, which ends an operand.
        const postfix =
          (prev.kind === "word" && (prev.property || !EXPRESSION_KEYWORDS.has(prev.text))) ||
          prev.kind === "literal" ||
          prev.kind === "number" ||
          (prev.kind === "punct" && (prev.text === ")" || prev.text === "]"));
        prev = { kind: "punct", text: postfix ? "!post" : "!" };
        i += 1;
        continue;
      }
      if (c === "." && text[i + 1] === "." && text[i + 2] === ".") {
        prev = { kind: "punct", text: "..." };
        i += 3;
        continue;
      }
      if (c === "?" && next === "." && !/\d/.test(text[i + 2] ?? "")) {
        prev = { kind: "punct", text: "." };
        i += 2;
        continue;
      }
      if (c === "." && /\d/.test(next ?? "")) {
        let k = i + 1;
        while (k < n && /[\w.]/.test(text[k])) k += 1;
        prev = { kind: "number", text: "" };
        i = k;
        continue;
      }
      if (ID_START.test(c) || (c === "#" && ID_START.test(next ?? ""))) {
        let k = i + 1;
        while (k < n && ID_PART.test(text[k])) k += 1;
        const property = c === "#" || (prev.kind === "punct" && prev.text === ".");
        prev = {
          kind: "word",
          text: text.slice(i, k),
          property,
          inFor: parens.at(-1)?.isFor === true,
          before: prev,
        };
        i = k;
        continue;
      }
      if (/\d/.test(c)) {
        let k = i + 1;
        while (k < n && /[\w.]/.test(text[k])) k += 1;
        prev = { kind: "number", text: "" };
        i = k;
        continue;
      }
      if (!/\s/.test(c)) prev = { kind: "punct", text: c };
      i += 1;
    }
    if (untilBrace) problem(n, "a `${` or JSX `{` that does not close");
    else if (braces.length > 0) problem(n, `${braces.length} brace(s) still open at the end`);
    return n;
  }

  /** Whitespace and comments inside a JSX tag; returns the offset after them. */
  const skipTagSpace = (k) => {
    for (;;) {
      while (k < n && /\s/.test(text[k])) k += 1;
      if (text[k] === "/" && text[k + 1] === "/") {
        const end = text.indexOf("\n", k);
        const stop = end === -1 ? n : end;
        blank(k, stop);
        k = stop;
      } else if (text[k] === "/" && text[k + 1] === "*") {
        const end = text.indexOf("*/", k + 2);
        const stop = end === -1 ? n : end + 2;
        blank(k, stop);
        k = stop;
      } else return k;
    }
  };

  /** A JSX name (`div`, `Foo.Bar`, `svg:use`, `data-x`); returns the offset after it. */
  const readJsxName = (k) => {
    while (
      k < n &&
      (ID_PART.test(text[k]) || text[k] === "." || text[k] === ":" || text[k] === "-")
    )
      k += 1;
    return k;
  };

  /**
   * Whether the `<` at `i` opens a JSX element rather than TypeScript's type parameters: `<>`,
   * or a name that is not followed by `,` or `extends` (`<T,>` and `<T extends U>` are generics).
   */
  function startsJsx(i) {
    let k = i + 1;
    while (k < n && text[k] === " ") k += 1;
    if (text[k] === ">") return true;
    if (!ID_START.test(text[k] ?? "")) return false;
    k = readJsxName(k);
    while (k < n && /\s/.test(text[k])) k += 1;
    if (text[k] === ",") return false;
    return !/^extends\b/.test(text.slice(k, k + 8));
  }

  /** A `{…}` inside JSX, read as code; returns the offset after its `}`. */
  const readJsxExpression = (k) => {
    prev = { kind: "punct", text: "{" };
    const close = scanCode(k + 1, true);
    return Math.min(close + 1, n);
  };

  /** A JSX element from its `<`, children and closing tag included; returns the offset after it. */
  function readJsxElement(i) {
    let k = skipTagSpace(i + 1);
    if (text[k] !== ">") k = readJsxName(k);
    // The opening tag's attributes.
    for (;;) {
      k = skipTagSpace(k);
      if (k >= n) {
        problem(i, "a JSX tag that does not close");
        return n;
      }
      const c = text[k];
      if (c === "/" && text[k + 1] === ">") return k + 2;
      if (c === ">") {
        k += 1;
        break;
      }
      if (c === "{") k = readJsxExpression(k);
      else if (c === '"' || c === "'") {
        const close = text.indexOf(c, k + 1);
        const end = close === -1 ? n : close + 1;
        if (close === -1) problem(k, "a JSX attribute string that does not close");
        blank(k + 1, close === -1 ? n : close);
        literals.push({
          start: k,
          end,
          value: text.slice(k + 1, close === -1 ? n : close),
          template: false,
          substitutions: false,
          closed: close !== -1,
        });
        k = end;
      } else if (c === "<") k = readJsxElement(k);
      else if (c === "=") k += 1;
      else if (ID_START.test(c)) k = readJsxName(k);
      else {
        problem(k, "a JSX tag this reader cannot read");
        return k + 1;
      }
    }
    // The children: text, `{…}` and elements, up to the closing tag.
    const spans = [];
    let textStart = k;
    const endText = (at) => {
      if (at > textStart) {
        blank(textStart, at);
        spans.push({ start: textStart, end: at });
      }
    };
    while (k < n) {
      const c = text[k];
      if (c === "{") {
        endText(k);
        k = readJsxExpression(k);
        textStart = k;
        continue;
      }
      if (c === "<") {
        const after = skipTagSpace(k + 1);
        if (text[after] === "/") {
          endText(k);
          const close = text.indexOf(">", after);
          for (const span of spans) jsxText.push({ ...span, closed: close !== -1 });
          if (close === -1) {
            problem(k, "a JSX closing tag that does not close");
            return n;
          }
          return close + 1;
        }
        if (text[after] === ">" || ID_START.test(text[after] ?? "")) {
          endText(k);
          k = readJsxElement(k);
          textStart = k;
          continue;
        }
      }
      k += 1;
    }
    endText(n);
    for (const span of spans) jsxText.push({ ...span, closed: false });
    problem(i, "a JSX element that does not close");
    return n;
  }

  let start = 0;
  if (text.startsWith("#!")) {
    const end = text.indexOf("\n");
    start = end === -1 ? n : end;
    blank(0, start);
  }
  scanCode(start, false);
  literals.sort((a, b) => a.start - b.start);
  problems.sort((a, b) => a.offset - b.offset);
  return { code: out.join(""), literals, regexes, jsxText, problems };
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
    if (ID_START.test(c)) {
      let k = i + 1;
      while (k < code.length && ID_PART.test(code[k])) k += 1;
      tokens.push({ kind: "word", text: code.slice(i, k), start: i });
      i = k;
      continue;
    }
    tokens.push({ kind: "punct", text: c, start: i });
    i += 1;
  }
  return tokens;
}

// The backstop of `importsOf` (correctness finding 7): a plain regular expression over the text with
// its comments removed, independent of the lexer. A specifier it finds that the lexer did not is
// returned with the form "backstop", unless it sits inside a string or a JSX text that closed, or a
// regular expression read with certainty, which is where the lexer is right to see no import.
const BACKSTOP =
  /\b(?:import|require)\s*\(\s*(["'`])((?:\\.|(?!\1)[^\\\n])*)\1|\bfrom\s*(["'`])((?:\\.|(?!\3)[^\\\n])*)\3|\bimport\s*(["'`])((?:\\.|(?!\5)[^\\\n])*)\5|\bglob\s*\(\s*(["'`])((?:\\.|(?!\7)[^\\\n])*)\7/g;

/**
 * The text with its comments blanked, offsets kept, by a reader much simpler than the lexer's: it
 * knows quotes, backticks and comments and nothing else (no regular expressions, no JSX, no `${`),
 * so it does not share the lexer's guesses. A `//` right after `:` is kept, as in `https://`.
 */
function commentsBlanked(text) {
  const out = text.split("");
  let k = 0;
  while (k < text.length) {
    const c = text[k];
    if (c === '"' || c === "'" || c === "`") {
      let j = k + 1;
      while (j < text.length && text[j] !== c && (c === "`" || text[j] !== "\n")) {
        j += text[j] === "\\" ? 2 : 1;
      }
      k = j + 1;
      continue;
    }
    if (c === "/" && text[k + 1] === "/" && text[k - 1] !== ":") {
      while (k < text.length && text[k] !== "\n") out[k++] = " ";
      continue;
    }
    if (c === "/" && text[k + 1] === "*") {
      const close = text.indexOf("*/", k + 2);
      const stop = close === -1 ? text.length : close + 2;
      for (; k < stop; k += 1) if (out[k] !== "\n") out[k] = " ";
      continue;
    }
    k += 1;
  }
  return out.join("");
}

/** Specifiers the backstop finds that `found` lacks, outside the spans the lexer read surely. */
function backstop(text, masked, found) {
  const known = new Set(found.map((ref) => ref.specifier));
  const sure = [
    ...masked.literals.filter((literal) => literal.closed),
    ...masked.regexes.filter((regex) => regex.certain),
    ...masked.jsxText.filter((span) => span.closed),
  ];
  const inside = (offset) => sure.some((span) => offset > span.start && offset < span.end);
  const missed = [];
  for (const match of commentsBlanked(text).matchAll(BACKSTOP)) {
    const raw = match[2] ?? match[4] ?? match[6] ?? match[8];
    if (raw === undefined || raw.includes("${")) continue;
    const specifier = cook(raw);
    if (known.has(specifier) || inside(match.index)) continue;
    known.add(specifier);
    missed.push({ specifier, form: "backstop", typeOnly: false, line: lineAt(text, match.index) });
  }
  return missed;
}

/**
 * Every import a module makes, in every form, and every load it makes that cannot be read.
 *
 * An entry with the form "backstop" is an import the lexer missed and the backstop's regular
 * expression found: it is still followed, and a caller reports it, because the lexer misread the
 * file and the rest of what it read is not to be trusted either.
 * @param {string} text the module's source
 * @param {{ jsx?: boolean }} [options] `jsx` for `.tsx` and `.jsx` files
 * @returns {{ specifier: string | null, form: "import" | "side-effect" | "export-from" | "dynamic" | "require" | "glob" | "eval" | "function" | "backstop", typeOnly: boolean, line: number }[]}
 */
export function importsOf(text, options = {}) {
  const masked = maskSource(text, options);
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

  // `import.meta.glob(<pattern or [patterns]>, …)`: each literal pattern, or null.
  const globArgument = (k, start) => {
    if (plain(at(k)) && (is(k + 1, "punct", ")") || is(k + 1, "punct", ","))) {
      push(at(k).literal.value, "glob", false, at(k).start);
      return;
    }
    if (is(k, "punct", "[")) {
      const patterns = [];
      let j = k + 1;
      for (; j < tokens.length; j += 2) {
        if (is(j, "punct", "]")) break;
        if (!plain(at(j))) return push(null, "glob", false, start);
        patterns.push(at(j));
        if (is(j + 1, "punct", "]")) {
          j += 1;
          break;
        }
        if (!is(j + 1, "punct", ",")) return push(null, "glob", false, start);
      }
      if (patterns.length > 0 && is(j, "punct", "]")) {
        for (const pattern of patterns) push(pattern.literal.value, "glob", false, pattern.start);
        return;
      }
    }
    push(null, "glob", false, start);
  };

  for (let k = 0; k < tokens.length; k += 1) {
    const token = tokens[k];
    if (token.kind !== "word") continue;
    const before = at(k - 1);
    const property = before !== undefined && before.kind === "punct" && before.text === ".";

    // Loads that cannot be read, as a property as well as a name: `module.require`,
    // `globalThis.eval`, `createRequire(import.meta.url)`, `new Function(…)`. A `module.require`
    // of a literal is also returned as that literal, so every check that reads specifiers sees it.
    if (token.text === "require" && property) {
      push(null, "require", false, token.start);
      if (is(k + 1, "punct", "(") && plain(at(k + 2))) {
        push(at(k + 2).literal.value, "require", false, at(k + 2).start);
      }
      continue;
    }
    if (token.text === "createRequire") {
      push(null, "require", false, token.start);
      continue;
    }
    // `eval` the global, not a field called eval: `state.eval`, `{ eval: … }` and a type's
    // `readonly eval: …` (the run state's) are names, and `globalThis.eval` is the global.
    if (token.text === "eval") {
      const owner = is(k - 2, "punct", "?") ? at(k - 3) : at(k - 2);
      const global = !property || (owner?.kind === "word" && GLOBAL_OBJECTS.has(owner.text));
      const key = is(k + 1, "punct", ":") || (is(k + 1, "punct", "?") && is(k + 2, "punct", ":"));
      if (global && !key) push(null, "eval", false, token.start);
      continue;
    }
    if (token.text === "Function" && (is(k + 1, "punct", "(") || is(k - 1, "word", "new"))) {
      push(null, "function", false, token.start);
      continue;
    }
    if (property) continue;

    if (token.text === "import") {
      if (is(k + 1, "punct", "(")) {
        callArgument(k + 2, "dynamic", token.start);
        continue;
      }
      if (is(k + 1, "punct", ".")) {
        // `import.meta.glob(…)`, Turbopack's (Next.js 16.4): a load of every file it matches.
        if (
          is(k + 2, "word", "meta") &&
          is(k + 3, "punct", ".") &&
          at(k + 4)?.text.startsWith("glob") === true
        ) {
          if (is(k + 5, "punct", "(")) globArgument(k + 6, token.start);
          else push(null, "glob", false, token.start);
        }
        continue;
      }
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

    if (token.text === "require") {
      if (is(k + 1, "punct", "(")) {
        callArgument(k + 2, "require", token.start);
      } else if (is(k + 1, "punct", ".") && is(k + 2, "word", "resolve")) {
        // `require.resolve` names a file and loads nothing.
      } else {
        // `const r = require`, `[require]`, `f(require)`: a load the walk cannot follow.
        push(null, "require", false, token.start);
      }
    }
  }
  return [...found, ...backstop(text, masked, found)];
}

/** The names the global object goes by, whose properties are the globals themselves. */
const GLOBAL_OBJECTS = new Set(["globalThis", "global", "window", "self"]);

/** Whether a file is read as JSX. */
export const isJsxFile = (file) => /\.(?:tsx|jsx)$/.test(file);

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

/** A glob pattern as a regular expression over `/`-separated paths: `**`, `*`, `?`, `{a,b}`, `[…]`. */
function globPattern(glob) {
  let source = "";
  for (let k = 0; k < glob.length; k += 1) {
    const c = glob[k];
    if (c === "*" && glob[k + 1] === "*") {
      if (glob[k + 2] === "/") {
        source += "(?:[^/]+/)*";
        k += 2;
      } else {
        source += ".*";
        k += 1;
      }
    } else if (c === "*") source += "[^/]*";
    else if (c === "?") source += "[^/]";
    else if (c === "{") source += "(?:";
    else if (c === "}") source += ")";
    else if (c === "," && source.lastIndexOf("(?:") > source.lastIndexOf(")")) source += "|";
    else if (c === "[") {
      const close = glob.indexOf("]", k + 1);
      if (close === -1) source += "\\[";
      else {
        source += `[${glob
          .slice(k + 1, close)
          .replace(/^!/, "^")
          .replace(/\\/g, "\\\\")}]`;
        k = close;
      }
    } else source += c.replace(/[.+^$()|\\]/g, "\\$&");
  }
  return new RegExp(`^${source}$`);
}

const GLOB_SKIP = new Set([".next", ".git"]);

/**
 * The files an `import.meta.glob` pattern matches (Turbopack, Next.js 16.4): relative to the file
 * (`./`, `../`) or absolute from the project root (`/`). A negative pattern (`!…`) is not applied,
 * so the walk follows a superset, which is the safe side for a proof that something is not
 * reached. Returns null for a pattern it cannot place.
 */
export function globFiles(fromFile, pattern, root) {
  if (pattern.startsWith("!")) return [];
  let rest;
  if (pattern.startsWith("./") || pattern.startsWith("../")) {
    const joined = path.posix.normalize(
      `${path.dirname(fromFile).split(path.sep).join("/")}/${pattern}`,
    );
    rest = joined;
  } else if (pattern.startsWith("/") && root !== undefined) {
    rest = `${root.split(path.sep).join("/")}${pattern}`;
  } else {
    return null;
  }
  // The static directory before the first glob character, then a walk below it.
  const firstGlob = rest.search(/[*?{[]/);
  const staticPart = firstGlob === -1 ? rest : rest.slice(0, rest.lastIndexOf("/", firstGlob) + 1);
  const dir = staticPart;
  const matcher = globPattern(rest);
  const matches = [];
  const visit = (current) => {
    if (!existsSync(current) || !statSync(current).isDirectory()) return;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (GLOB_SKIP.has(entry.name)) continue;
      const full = path.posix.join(current, entry.name);
      if (entry.isDirectory()) visit(full);
      else if (entry.isFile() && matcher.test(full)) matches.push(path.normalize(full));
    }
  };
  if (firstGlob === -1) {
    if (existingFile(rest)) matches.push(path.normalize(rest));
  } else visit(dir.replace(/\/$/, "") || "/");
  return matches.sort();
}

/**
 * Every module reachable from the entries, following every import form. `missed` lists the
 * imports the lexer missed and the backstop found (they are followed too); a caller fails on them.
 * @param {string[]} entries absolute paths
 * @param {{ aliases: ReturnType<typeof readAliases>, root?: string, followTypeOnly?: boolean }} options
 *   `root` is the project root, where an `import.meta.glob` pattern that starts with `/` begins.
 */
export function moduleGraph(entries, options) {
  const followTypeOnly = options.followTypeOnly ?? true;
  const files = new Map();
  const packages = new Map();
  const unresolved = [];
  const nonLiteral = [];
  const missed = [];
  const queue = [];
  const reach = (file, from) => {
    if (files.has(file)) return;
    files.set(file, from);
    queue.push(file);
  };
  for (const entry of entries) reach(entry, null);
  while (queue.length > 0) {
    const file = queue.shift();
    if (!CODE.test(file)) continue;
    for (const ref of importsOf(readFileSync(file, "utf8"), { jsx: isJsxFile(file) })) {
      if (ref.typeOnly && !followTypeOnly) continue;
      if (ref.form === "backstop") missed.push({ file, specifier: ref.specifier, line: ref.line });
      if (ref.specifier === null) {
        nonLiteral.push({ file, form: ref.form, line: ref.line });
        continue;
      }
      if (ref.form === "glob") {
        const matched = globFiles(file, ref.specifier, options.root);
        if (matched === null || matched.length === 0) {
          unresolved.push({ file, specifier: ref.specifier, line: ref.line });
        } else {
          for (const target of matched) reach(target, file);
        }
        continue;
      }
      const target = resolveImport(file, ref.specifier, options.aliases);
      if (target.kind === "unresolved") {
        unresolved.push({ file, specifier: ref.specifier, line: ref.line });
      } else if (target.kind === "package") {
        const from = packages.get(target.name) ?? [];
        from.push(file);
        packages.set(target.name, from);
      } else {
        reach(target.file, file);
      }
    }
  }
  return { files, packages, unresolved, nonLiteral, missed };
}
