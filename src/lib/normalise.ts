// The text normalisation of spec 04 section 7.1, in one module that imports nothing (correctness 7
// of the review of batch b-20). The input gate reads a question through it, the config's
// validation asks each topic keyword to be one word in its own normalised form, and the registry
// normalises the words it derives from the content, so a keyword and a question are compared in
// the same form. It was in `src/lib/agent/gate.ts`, which imports the registry, so the config and
// the registry could not read it there without a cycle.

// Characters that draw nothing and can hide inside a word (spec 04 section 7.1), written as escapes
// so a reader sees what the class holds (correctness 6 of the review of batch b-20):
//   U+00AD soft hyphen; U+034F combining grapheme joiner; U+061C Arabic letter mark;
//   U+115F, U+1160, U+3164, U+FFA0 the Hangul fillers (NFKC folds U+3164 and U+FFA0 onto U+1160,
//   so the folded forms are listed too); U+180E Mongolian vowel separator;
//   U+200B to U+200F zero-width characters and direction marks;
//   U+202A to U+202E bidirectional embeddings and overrides;
//   U+2060 to U+206F word joiner, invisible operators, bidirectional isolates and the deprecated
//   format characters; U+FE00 to U+FE0F variation selectors; U+FEFF byte-order mark;
//   U+E0000 to U+E007F tag characters.
// Correctness 5 of that review widened it from U+00AD, U+200B-200F, U+202A-202E, U+2060-2064 and
// U+FEFF.
// U+034F and the variation selectors are combining characters, so they stand outside the bracket,
// where a class could misread them as part of a sequence (no-misleading-character-class).
const INVISIBLE =
  /[\u00AD\u061C\u115F\u1160\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFEFF\uFFA0\u{E0000}-\u{E007F}]|\u034F|[\uFE00-\uFE0F]/gu;

function folded(text: string, invisible: string): string {
  return text
    .normalize("NFKC")
    .replace(INVISIBLE, invisible)
    .toLowerCase()
    .replace(/\s+/gu, " ")
    .trim();
}

// Spec 04 section 7.1: NFKC (full-width and other compatibility forms fold onto plain letters and
// digits), invisible characters removed, lower case, runs of whitespace as one space, trimmed.
// Homoglyphs from other scripts are not folded; that is a known gap.
export function normalise(text: string): string {
  return folded(text, "");
}

// The same, with each invisible character read as a space rather than dropped: used as a separator
// between two words, `previous<U+200B>instructions` reads as two words here and as one above. The
// injection check reads both (correctness 5 of the review of batch b-20).
export function normaliseSpaced(text: string): string {
  return folded(text, " ");
}

// The normalised text as words: anything that is not a letter or digit separates them.
export function words(normalised: string): string[] {
  return normalised.split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 0);
}
