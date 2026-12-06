import { normalise } from "@/lib/normalise";

// #261, D-078 (spec 04 section 5): the draft's message is the visitor's own words or nothing. The
// model may pass `draft_contact` a message, and a model asked to "write a short intro from me" does
// write one; spec 04 section 5 calls that putting words in a visitor's mouth, and the visitor would
// approve it under their own name. So the tool keeps a message only when it is the visitor's words,
// taken from this run's question, which the runtime gives the tool (`liveTools(ledger, { question
// })`) and the model cannot choose.
//
// The match reads words, as the gate does (spec 04 section 7.1): the model's message and the
// question are each normalised (NFKC, invisible characters removed, lower case) and split on
// anything that is not a letter or digit, and both the same way, one grapheme at a time, so a
// symbol NFKC turns into letters (™ into `tm`) joins the word it touches in both (finding 2 of the
// review of batch b-26). The message's words must be a contiguous run of the
// question's words; a word added, removed, changed or moved drops the whole message. Case,
// whitespace, quotes, apostrophes, punctuation and symbols in the model's message do not matter,
// because none of them is carried: what the draft holds is the question's own text, from the run's
// first word to its last, with the sentence punctuation (`.`, `!`, `?`, `…`) that directly follows
// it in the question. A partial quote, a run of the visitor's words shorter than what they wrote,
// is carried as that slice. Format characters (`\p{Cf}`) are removed from it, because POST
// /api/contact refuses a message that holds one (spec 01 section 1.8).
//
// So the result is always empty or a slice of the question without its format characters, whatever
// the model passed (tests/unit/draft-message.test.ts). What it cannot tell is whether the visitor
// meant those words as a message: a model that lifts "about hiring him" out of an instruction
// carries the visitor's words, which the visitor sees, and may change, before anything is sent.

const GRAPHEMES = new Intl.Segmenter("en", { granularity: "grapheme" });
const WHITESPACE = /^\s+$/u;
const WORD = /[\p{L}\p{N}]+/gu;
const CLOSING = /^[.!?…]+/u;
const FORMAT = /\p{Cf}/gu;

type Placed = { readonly key: string; readonly start: number; readonly end: number };

// A text's normalised words, each with the place in the text of the graphemes it came from. Each
// grapheme is normalised on its own and the results joined, so the message and the question are
// read by the one function: an invisible character inside a word (`ab<U+200B>out`) normalises to
// nothing and does not split it, whitespace stays a separator, and `Acme™` is the word `acmetm` in
// both. Splitting the joined text keeps a word that NFKC made of several graphemes in one piece.
function placedWords(text: string): Placed[] {
  let joined = "";
  const starts: number[] = [];
  const ends: number[] = [];
  for (const { segment, index } of GRAPHEMES.segment(text)) {
    const folded = WHITESPACE.test(segment) ? " " : normalise(segment);
    joined += folded;
    for (let unit = 0; unit < folded.length; unit += 1) {
      starts.push(index);
      ends.push(index + segment.length);
    }
  }
  const placed: Placed[] = [];
  for (const match of joined.matchAll(WORD)) {
    const start = starts[match.index];
    const end = ends[match.index + match[0].length - 1];
    if (start !== undefined && end !== undefined) placed.push({ key: match[0], start, end });
  }
  return placed;
}

/** The visitor's own words the model's message quotes, as the question holds them, or `""`. */
export function visitorWords(message: string | undefined, question: string): string {
  if (message === undefined) return "";
  const wanted = placedWords(message).map((word) => word.key);
  if (wanted.length === 0) return "";
  const placed = placedWords(question);
  for (let at = 0; at + wanted.length <= placed.length; at += 1) {
    if (!wanted.every((key, offset) => placed[at + offset]?.key === key)) continue;
    const first = placed[at];
    const last = placed[at + wanted.length - 1];
    if (first === undefined || last === undefined) return "";
    const closing = CLOSING.exec(question.slice(last.end))?.[0] ?? "";
    return question.slice(first.start, last.end + closing.length).replace(FORMAT, "");
  }
  return "";
}
