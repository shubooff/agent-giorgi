The artifact stage in **inspect mode**: what one node of the world is, shown when a visitor clicks or presses Enter on it. It is the same drawer, the same width and the same focus rules as the stage showing an answer — only the content differs, so there is no second panel to build or to check.

- The header says `Inspect · <uri>` in the mode badge's place, and the verdict line is empty: an inspection is not a run and has no verdict.
- The footer says `Nothing ran. This is the registry as it stands.` An inspection shows no latency and no token count, because nothing was measured.
- One body per node kind: a memory cluster lists its items as chips that inspect in turn; an item chip shows the item itself (an ADR card, a case study, a stack row) with a **Read** button into the reading view; a tool shows its name, its input and output signatures, its status and this run's `IN` / `OUT`; a check shows what it compares and this run's detail; the evaluator shows all four; a protocol node shows its one copyable snippet; the registry lists the clusters and their item counts; the output node shows the block count; the agent shows the identity and its current footer.
- Anything a node shows that comes from a run — a status, an `IN` / `OUT` line, a check's detail — is a field of an event, and before a run it says so in words (`Not run yet.`) rather than showing a zero.
- `ag-stage__close` is the stage's own close button, 28 px, hairline, `color-text-muted`.
- The consumer provides: the node and the current run state.
