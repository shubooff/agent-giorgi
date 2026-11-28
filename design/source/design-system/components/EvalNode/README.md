The evaluator. It runs four deterministic checks at the end of a run: schema, grounding, tool use, completion. It can fail, and the failure is shown.

- `data-status`: `idle`, `verified`, `failed`, `ungrounded`.
- Emerald only when all four checks pass. A failure names the first failing check.
- It does not judge the prose, and its label never claims to.
- The consumer provides: status and the verdict line, built from the `eval-result` event.
