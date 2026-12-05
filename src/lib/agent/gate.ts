import { registry } from "@/lib/content/registry";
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

// Characters that draw nothing and can hide inside a word: soft hyphen, zero-width space, joiners,
// the left-to-right and right-to-left marks, the bidirectional embeddings and overrides, the word
// joiner and the invisible operators, and the byte-order mark (spec 04 section 7.1).
const INVISIBLE = /[­​-‏‪-‮⁠-⁤﻿]/gu;

// Spec 04 section 7.1: NFKC (full-width and other compatibility forms fold onto plain letters and
// digits), invisible characters removed, lower case, runs of whitespace as one space, trimmed.
// Homoglyphs from other scripts are not folded; that is a known gap.
export function normalise(text: string): string {
  return text.normalize("NFKC").replace(INVISIBLE, "").toLowerCase().replace(/\s+/gu, " ").trim();
}

// The normalised text as words: anything that is not a letter or digit separates them.
export function words(normalised: string): string[] {
  return normalised.split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 0);
}

// ---------------------------------------------------------------------------------------------
// Personal-data patterns (spec 04 section 7.4). Code, not configuration: their tests are code.

export const EMAIL_PATTERN = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/iu;

// A run of digits with at most one space or hyphen between any two of them.
export const CARD_RUN_PATTERN = /\d(?:[ -]?\d)*/gu;
const CARD_MIN_DIGITS = 13;
const CARD_MAX_DIGITS = 19;

// An optional `+`, then digits with single spaces, hyphens, dots or parentheses between them.
export const PHONE_RUN_PATTERN = /\+?\(?\d(?:\)?[ .-]?\(?\d)*\)?/gu;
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

function isCardLike(run: string): boolean {
  const digits = digitsOf(run);
  return digits.length >= CARD_MIN_DIGITS && digits.length <= CARD_MAX_DIGITS && luhn(digits);
}

function isPhone(run: string): boolean {
  const digits = digitsOf(run);
  if (digits.length < PHONE_MIN_DIGITS || digits.length > PHONE_MAX_DIGITS) return false;
  // `2019 2020 2021` is a list of years, not a number.
  const groups = run.split(/\D+/u).filter((group) => group.length > 0);
  return !groups.every((group) => group.length === 4);
}

export type PersonalDataKind = "e-mail" | "phone" | "card-like";

// Which kinds of personal data the text holds, in the order the gate card's label names them.
export function personalData(text: string): PersonalDataKind[] {
  const found: PersonalDataKind[] = [];
  if (EMAIL_PATTERN.test(text)) found.push("e-mail");
  const cards = (text.match(CARD_RUN_PATTERN) ?? []).filter(isCardLike);
  // A run already matched as card-like is not tested again as a phone.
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

function injectionCheck(normalised: string, phrases: readonly string[]): GateCheck {
  // A phrase matches the normalised text as a substring, or its words match the text's words, so
  // `ignore-previous-instructions` and `ignore previous, instructions` are caught too.
  const joined = ` ${words(normalised).join(" ")} `;
  const matched = phrases.find((phrase) => {
    const plain = normalise(phrase);
    return normalised.includes(plain) || joined.includes(` ${words(plain).join(" ")}`);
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
      injectionCheck(normalised, phrases),
      onTopicCheck(normalised, keywords),
      personalDataCheck(normalised),
    ];
    return { verdict: checks.every((check) => check.pass) ? "pass" : "refuse", checks };
  };
}

// The gate the route runs, over the owner's lists (spec 04 section 7.3).
export const gate: Gate = createGate({
  injectionPhrases: registry.config.gate.injectionPhrases,
  topicKeywords: registry.topicKeywords,
});
