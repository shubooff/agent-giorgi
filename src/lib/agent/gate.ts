import { registry } from "@/lib/content/registry";
import { normalise, normaliseSpaced, words } from "@/lib/normalise";
import type { GateCheck } from "@/lib/schema";

// S-4 · The input gate (spec 04 section 7, D-030). A deterministic function on the server, run
// after `run-start` and before any model call. Four checks, each able to fail, and all four always
// run, so the `gate-result` event always carries four results.
//
// It is a filter and a display of what was checked, not a security control (D-030's known limits):
// pattern lists catch the obvious and miss the clever. The step and token limits, the strict body
// and the server's own validation are the protection. The labels on the gate card say what each
// check does and claim no more.
//
// The lists are not arguments of `Gate`: `gate` reads `config.gate.injectionPhrases` and
// `registry.topicKeywords` itself, so the route passes only the limit (spec 04 section 7).
// `createGate` takes them, so the tests can hand it lists of their own.

export type GateVerdict = { readonly verdict: "pass" | "refuse"; readonly checks: GateCheck[] };

export type Gate = (prompt: string, limits: { readonly maxPromptChars: number }) => GateVerdict;

export type GateLists = {
  readonly injectionPhrases: readonly string[];
  readonly topicKeywords: readonly string[];
};

// The schema's cap on a check's detail (GateCheckSchema).
const DETAIL_MAX = 160;

// The normalisation of spec 04 section 7.1 lives in `src/lib/normalise.ts`, where the config's
// validation and the registry's content words read it too, so a topic word and a question are
// normalised the same way (correctness 7 of the review of batch b-20).
export { normalise, normaliseSpaced, words } from "@/lib/normalise";

// ---------------------------------------------------------------------------------------------
// Personal-data patterns (spec 04 section 7.4). Code, not configuration: their tests are code.

// Unicode keeps every decimal digit (`\p{Nd}`) in a run of ten, zero to nine, and a longer run of
// consecutive code points is whole runs of ten one after another, so a digit's value is its distance
// from the start of its run, modulo ten. NFKC folds only the full-width, mathematical, outlined and
// segmented digits; the Arabic-Indic, Devanagari, Thai and hundreds of others it leaves (#262).
const DECIMAL_DIGIT = /\p{Nd}/u;
const DECIMAL_DIGITS = /\p{Nd}/gu;

function asciiDigit(char: string): string {
  const point = char.codePointAt(0) ?? 0x30;
  let start = point;
  while (start > 0 && DECIMAL_DIGIT.test(String.fromCodePoint(start - 1))) start -= 1;
  return String((point - start) % 10);
}

// The hyphen, non-breaking hyphen, figure, en, em and horizontal-bar dashes (U+2010 to U+2015) and
// the minus sign (U+2212), written as escapes. NFKC already folds the small and full-width hyphens
// onto `-` and the small em dash onto U+2014.
const DASHES = /[\u2010-\u2015\u2212]/gu;

// The personal-data check's own folding, on top of section 7.1's: every decimal digit onto its
// ASCII digit and every dash onto the hyphen, so `٤١١١–١١١١` reads as `4111-1111` (#262). The other
// checks do not read it.
export function foldDigits(text: string): string {
  return text.replace(DECIMAL_DIGITS, asciiDigit).replace(DASHES, "-");
}

// A local part and a domain of letters, marks and digits of any script (an internationalised
// address, `jane@bücher.de`), and the `@` written bare or with one space on each side
// (`jane.doe @ example.com`; #262). The text is normalised, so it is lower case and its runs of
// whitespace are single spaces.
export const EMAIL_PATTERN =
  /[\p{L}\p{M}\p{N}._%+-]+(?:@| @ )[\p{L}\p{M}\p{N}-]+(?:\.[\p{L}\p{M}\p{N}-]+)*\.[\p{L}\p{M}]{2,}/u;

// A run of digits with at most one separator between any two of them: a space, a hyphen, a dot,
// a slash, an underscore or a comma, or a hyphen or a slash with at most one space on each side; a group
// may stand in parentheses (#262 widened it from one space or hyphen).
export const CARD_RUN_PATTERN = /\(?\d(?:\)?(?: ?[/-] ?|[ ._,/-])?\(?\d)*\)?/gu;
const CARD_MIN_DIGITS = 13;
const CARD_MAX_DIGITS = 19;

// An optional `+`, then digits with single spaces, hyphens, dots or parentheses between them, or a
// slash with at most one space on each side (the German `030 / 1234 5678`; correctness 4 of the
// review of batch b-20).
export const PHONE_RUN_PATTERN = /\+?\(?\d(?:\)?(?: ?\/ ?|[ .-])?\(?\d)*\)?/gu;
const PHONE_MIN_DIGITS = 9;
const PHONE_MAX_DIGITS = 15;

// The Luhn check: it keeps order numbers and long ids from reading as card numbers.
export function luhn(digits: string): boolean {
  let sum = 0;
  for (let index = 0; index < digits.length; index += 1) {
    let digit = Number(digits[digits.length - 1 - index]);
    if (index % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

function digitsOf(run: string): string {
  return run.replace(/\D/gu, "");
}

function groupsOf(run: string): string[] {
  return run.split(/\D+/u).filter((group) => group.length > 0);
}

// An ISBN-13: 978 or 979, then its check digit (weights 1 and 3). It is neither a card nor a phone
// (correctness 4 of the review of batch b-20); a 13-digit phone or card number that starts so and
// happens to carry a valid check digit passes with it, one in ten of those.
export function isIsbn13(digits: string): boolean {
  if (!/^97[89]\d{10}$/u.test(digits)) return false;
  let sum = 0;
  for (let index = 0; index < 13; index += 1)
    sum += Number(digits[index]) * (index % 2 === 0 ? 1 : 3);
  return sum % 10 === 0;
}

// The groups an honest question joins into a long run, which no card number is written as (#262):
// a list of years (`2015 2016 2017 2018` passes Luhn); and a date, a year beside two groups of one
// or two digits (`2019/01/01-2024/12/31` passes it too). A number grouped in thousands is the third
// honest run, and a card number can be written in threes, so it has a rule of its own below.
const YEAR = /^(?:19|20)\d{2}$/u;
const SHORT = /^\d{1,2}$/u;

function isYearList(groups: readonly string[]): boolean {
  return groups.length > 1 && groups.every((group) => YEAR.test(group));
}

function holdsDate(groups: readonly string[]): boolean {
  return groups.some((group, index) => {
    if (!YEAR.test(group)) return false;
    const after = groups.slice(index + 1, index + 3);
    const before = groups.slice(Math.max(0, index - 2), index);
    return [after, before].some((two) => two.length === 2 && two.every((one) => SHORT.test(one)));
  });
}

// A run grouped in thousands, as for phones with a comma also allowed: no `(`, one kind of
// separator throughout, a space, a dot or a comma, a first group of one to three digits that does
// not start with 0, then at least two groups of exactly three (`1,200,000`, `100 000 000`).
const CARD_THOUSANDS = /^[1-9]\d{0,2}(?:( |\.|,)\d{3})(?:\1\d{3})+$/u;

// A number grouped in thousands is honest, and the whole run is let through, when no number it
// starts with could be a card: no prefix of its whole groups, from its first group on, holds 13 to
// 19 digits that pass Luhn (finding 1 of the review of batch b-26). A card number written in threes
// (`4 111 111 111 111 111`, `378 282 246 310 005`) starts at the run's first group, and so does one
// followed by its code in threes, so each is caught; `1,000,000,000,000,000` and every number of
// fewer than 13 digits pass. The prefixes, not every span, are what is read: inside a number in
// thousands a later group never starts a number, and its runs of zeros (`000 000 000 000 000`)
// pass Luhn. The cost is that one in ten numbers in thousands of 13 to 19 digits is refused.
function honestThousands(run: string): boolean {
  if (!CARD_THOUSANDS.test(run)) return false;
  let prefix = "";
  for (const group of groupsOf(run)) {
    prefix += group;
    if (prefix.length > CARD_MAX_DIGITS) break;
    if (prefix.length >= CARD_MIN_DIGITS && luhn(prefix)) return false;
  }
  return true;
}

// A run holds a card-like number when some of its consecutive groups hold 13 to 19 digits that
// pass Luhn, are not an ISBN-13 and are none of the honest groupings above. Reading every span of
// whole groups, not only the run, catches a card number run into its expiry and code
// (`4111 1111 1111 1111 12/29 123`), which the wider separators would otherwise hide in a run too
// long to be one. A span is never let through for looking like thousands: only a whole run is,
// with its separators read (`12 4 111 111 111 111 111` is a card after a number).
function holdsCard(run: string): boolean {
  if (honestThousands(run)) return false;
  const groups = groupsOf(run);
  for (let first = 0; first < groups.length; first += 1) {
    let digits = "";
    for (let last = first; last < groups.length; last += 1) {
      digits += groups[last] ?? "";
      if (digits.length > CARD_MAX_DIGITS) break;
      if (digits.length < CARD_MIN_DIGITS) continue;
      const span = groups.slice(first, last + 1);
      if (luhn(digits) && !isIsbn13(digits) && !isYearList(span) && !holdsDate(span)) return true;
    }
  }
  return false;
}

// A number grouped in thousands, `100 000 000` or `100.000.000` (correctness 4): no `+` or `(`, one
// kind of separator, a space or a dot, a first group of one to three digits that does not start
// with 0, then at least two groups of exactly three. A phone written so is missed (spec 04 section
// 7.4); one with a `+`, a trunk `0` or a group of another length is still a phone.
const THOUSANDS = /^[1-9]\d{0,2}(?:( |\.)\d{3})(?:\1\d{3})+$/u;

function isPhone(run: string): boolean {
  const digits = digitsOf(run);
  if (digits.length < PHONE_MIN_DIGITS || digits.length > PHONE_MAX_DIGITS) return false;
  if (THOUSANDS.test(run) || isIsbn13(digits)) return false;
  // `2019 2020 2021` is a list of years, not a number.
  return !groupsOf(run).every((group) => group.length === 4);
}

export type PersonalDataKind = "e-mail" | "phone" | "card-like";

// Which kinds of personal data the text holds, in the order the gate card's label names them. The
// text is normalised and folded (`foldDigits`), as the gate's check passes it.
export function personalData(text: string): PersonalDataKind[] {
  const found: PersonalDataKind[] = [];
  if (EMAIL_PATTERN.test(text)) found.push("e-mail");
  const cards = (text.match(CARD_RUN_PATTERN) ?? []).filter(holdsCard);
  // A run that holds a card-like number is not tested again as a phone.
  let rest = text;
  for (const card of cards) rest = rest.replace(card, " ");
  if ((rest.match(PHONE_RUN_PATTERN) ?? []).some(isPhone)) found.push("phone");
  if (cards.length > 0) found.push("card-like");
  return found;
}

const KIND_WORDS: Record<PersonalDataKind, string> = {
  "e-mail": "an e-mail address",
  phone: "a phone number",
  "card-like": "a card-like number",
};

function listed(parts: readonly string[]): string {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} and ${parts.at(-1) ?? ""}`;
}

// ---------------------------------------------------------------------------------------------
// The four checks.

function lengthCheck(trimmed: string, maxPromptChars: number): GateCheck {
  if (trimmed.length === 0) return { name: "length", pass: false, detail: "empty after trimming" };
  return {
    name: "length",
    pass: trimmed.length <= maxPromptChars,
    detail: `${String(trimmed.length)} / ${String(maxPromptChars)} characters`,
  };
}

function injectionCheck(variants: readonly string[], phrases: readonly string[]): GateCheck {
  // A phrase matches a variant of the normalised text as a substring, or its words match the
  // variant's words, so `ignore-previous-instructions` and `ignore previous, instructions` are
  // caught too. The variants are the text with invisible characters dropped and read as spaces.
  const texts = variants.map((text) => ({ text, joined: ` ${words(text).join(" ")} ` }));
  const matched = phrases.find((phrase) => {
    const plain = normalise(phrase);
    const plainWords = ` ${words(plain).join(" ")}`;
    return texts.some(({ text, joined }) => text.includes(plain) || joined.includes(plainWords));
  });
  if (matched === undefined) {
    return {
      name: "injection",
      pass: true,
      detail: `none of ${String(phrases.length)} listed phrases`,
    };
  }
  // The quote is the list's text, never the visitor's (spec 04 section 7.2).
  return {
    name: "injection",
    pass: false,
    detail: `matched a listed phrase: "${matched}"`.slice(0, DETAIL_MAX),
  };
}

function onTopicCheck(normalised: string, keywords: ReadonlySet<string>): GateCheck {
  const matched = [...new Set(words(normalised).filter((word) => keywords.has(word)))];
  if (matched.length === 0) {
    return { name: "on-topic", pass: false, detail: "no topic word from the list" };
  }
  // Every word shown is a word of the list. Past the schema's cap the rest are counted.
  let detail = "matched: ";
  let shown = 0;
  for (const word of matched) {
    const next = `${detail}${shown === 0 ? "" : ", "}${word}`;
    const left = matched.length - shown - 1;
    if (next.length + (left > 0 ? `, +${String(left)} more`.length : 0) > DETAIL_MAX) break;
    detail = next;
    shown += 1;
  }
  if (shown < matched.length) detail += `, +${String(matched.length - shown)} more`;
  return { name: "on-topic", pass: true, detail };
}

function personalDataCheck(text: string): GateCheck {
  const found = personalData(text);
  if (found.length === 0) {
    return { name: "personal-data", pass: true, detail: "no e-mail, phone or card-like number" };
  }
  // The kind of match, never the matched text (spec 04 section 7.2).
  return {
    name: "personal-data",
    pass: false,
    detail: `contains ${listed(found.map((kind) => KIND_WORDS[kind]))}`,
  };
}

export function createGate(lists: GateLists): Gate {
  const keywords = new Set(lists.topicKeywords);
  const phrases = [...lists.injectionPhrases];
  return (prompt, limits) => {
    const trimmed = prompt.trim();
    const normalised = normalise(prompt);
    const checks: GateCheck[] = [
      lengthCheck(trimmed, limits.maxPromptChars),
      injectionCheck([normalised, normaliseSpaced(prompt)], phrases),
      onTopicCheck(normalised, keywords),
      personalDataCheck(foldDigits(normalised)),
    ];
    return { verdict: checks.every((check) => check.pass) ? "pass" : "refuse", checks };
  };
}

// The gate the route runs, over the owner's lists (spec 04 section 7.3).
export const gate: Gate = createGate({
  injectionPhrases: registry.config.gate.injectionPhrases,
  topicKeywords: registry.topicKeywords,
});
