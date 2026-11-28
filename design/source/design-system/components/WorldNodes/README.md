The three node kinds that are part of the world but not part of a run's hot path: the output node, the content registry and the three protocol nodes.

**Output node** — `artifact://answer`, at the world's right edge. `size-node-output-w` × `size-node-output-h`.

- `data-status`: `idle`, `active`, `done`. It leaves `idle` on a `block` event and its telemetry line is the count of blocks this run produced — `2 blocks`, not a word.
- Amber, because the answer is the agent's own product: `signal-agent` while blocks arrive, `signal-agent-dim` once the run has finished.

**Content registry** — `registry://content`, above the memory zone. `size-node-registry-w` × `size-node-registry-h`.

**Protocol nodes** — the MCP server, `llms.txt` and the Markdown view, in a row along the top. `size-node-protocol-w` × `size-node-protocol-h`.

- Both take **no signal colour at any time**: their accent is `color-border-subtle`. They are structure, not activity, so they are never dimmed by a run either (nothing about them changes while the agent works).
- Both exist to be inspected. Each protocol node's inspector carries the one copyable snippet that connects to it.
- The consumer provides: the label and the URI. For the output node, the status and the block count.
