import type { BuildFacts } from "@/lib/release";
import { type AgentConfig, MAJOR_SLOT } from "@/lib/schema";

// The Colophon's rows that are built rather than written (spec 03 section 5.5, D-052).

type Colophon = AgentConfig["ui"]["colophon"];

export type StackRow = { readonly label: string; readonly text: string };

// One row per configured stack entry, in order. A row that names a package prints the major
// version installed when the page was built, in the place of `{major}`; a package that was not
// installed (the AI SDK before S-1, mcp-handler before W-1) drops its row, because the page states
// no version it was not built with (rule 3). A row that names no package is printed as written.
export function stackRows(
  stack: Colophon["stack"],
  majors: BuildFacts["stack"],
): readonly StackRow[] {
  const rows: StackRow[] = [];
  for (const row of stack) {
    if (row.package === null) {
      rows.push({ label: row.label, text: row.text });
      continue;
    }
    const major = majors[row.package];
    if (major === null) continue;
    rows.push({ label: row.label, text: row.text.replaceAll(MAJOR_SLOT, String(major)) });
  }
  return rows;
}

// A house rule's number as the list prints it: two digits, as spec 00 section 4 numbers the rules.
export function ruleNumber(rule: number): string {
  return String(rule).padStart(2, "0");
}
