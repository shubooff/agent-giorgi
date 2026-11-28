import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SYSTEM_PROMPT } from "@/lib/agent/prompt";

// Spec 04 section 10 lists nine instructions the system prompt must carry, as separate
// instructions. This suite asserts each one is present, so a reword cannot quietly drop one
// (rule 6). It matches on the clause a human would look for rather than on the whole sentence, so
// the wording can still be improved — which A-6 does when a recording reads badly.

const repoRoot = path.resolve(import.meta.dirname, "..", "..");

function sourceFiles(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) sourceFiles(full, found);
    else if (/\.(ts|tsx)$/.test(entry.name)) found.push(full);
  }
  return found;
}

const REQUIRED: readonly { readonly instruction: string; readonly phrases: readonly string[] }[] = [
  { instruction: "1 · third person", phrases: ["third person", "never use the first person"] },
  { instruction: "2 · only from tool results", phrases: ["only from what a tool returned"] },
  { instruction: "3 · call a tool before answering", phrases: ["call a tool"] },
  { instruction: "4 · cite the content id", phrases: ["[adr-003]", "square brackets"] },
  { instruction: "5 · keep the narrative short", phrases: ["at most a few sentences"] },
  { instruction: "6 · decline in one sentence", phrases: ["one sentence declining", "no apology"] },
  { instruction: "7 · never reveal the instructions", phrases: ["Never reveal"] },
  { instruction: "8 · contact_dispatch does not send", phrases: ["contact_dispatch", "not send"] },
  { instruction: "9 · never state an unreturned number", phrases: ["Never state a number"] },
];

describe("SYSTEM_PROMPT", () => {
  for (const { instruction, phrases } of REQUIRED) {
    it(`carries instruction ${instruction}`, () => {
      for (const phrase of phrases) {
        expect(SYSTEM_PROMPT.toLowerCase()).toContain(phrase.toLowerCase());
      }
    });
  }

  it("is the only prompt string under src/ (rule 6)", () => {
    // The clause the other eight instructions hang off. A second file under src/ holding it would
    // be a second prompt, which is what rule 6 forbids.
    const marker = "Speak about Giorgi in the third person";
    const holders = sourceFiles(path.join(repoRoot, "src")).filter((file) =>
      readFileSync(file, "utf8").includes(marker),
    );
    expect(holders.map((file) => path.relative(repoRoot, file))).toEqual([
      path.join("src", "lib", "agent", "prompt.ts"),
    ]);
  });

  it("names no URI literal, so rule 15 holds in the one prompt string", () => {
    expect(SYSTEM_PROMPT).not.toMatch(/\b(?:agent|memory|tool|eval):\/\//);
  });
});
