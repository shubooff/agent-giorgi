# Session log

One file per entry, so two pull requests never edit the same file.

- **Name:** `YYYY-MM-DD-<slug>.md`. The date the work ended, then a short slug naming the task or the issue: `2026-11-28-f-1-docs-and-specs.md`, `2026-12-02-g-3-graph-reducer.md`. Newest first is `ls -r`.
- **Content:** a heading — `#` or `###`, either is fine — like `### 2026-11-28 — F-1 Docs and specs for development`, then:
  1. **What was done.** Behaviour and files, not a story of the session.
  2. **How it was verified.** This heading is spelled exactly `How it was verified`, because rule 11's script (spec 00, section 4) greps every log file for that phrase; "How it was checked" does not count. Name the method for each claim, from this list: **unit test** (which suite), **browser test** (which spec, which viewport), **deployed preview** (which URL), **by hand in the browser** (what was clicked), **read only** (reviewed, not run), or **not verified**. "Not verified" is a normal answer and is better than a guess.
  3. **Not verified** (optional, and welcome). A section listing what was left unchecked, if that is clearer than saying it inline.
- **Also record:** what was left undone and why, and any finding that became a new issue (by number).
- **Rules:** add your own file in the task's pull request. Never edit another entry's file, not even to fix a typo. Cite an entry by its file name ("session log, `2026-11-28-f-1-docs-and-specs.md`").

An entry is not a changelog and not a design document. Decisions go to `docs/DECISIONS.md`; behaviour goes to the spec.
