The core agent node, the centre of the graph. Its phase is `data-phase` on the node, one of eight: `IDLE`, `PLANNING`, `ROUTING`, `SYNTHESIZING`, `AWAITING_APPROVAL`, `VERIFIED`, `FAILED`, `ERROR`.

- Size is `size-node-agent-w` × `size-node-agent-h` in every phase. The pill has a fixed width, so a phase change animates colour only (`duration-pill`).
- Amber (`color-signal-agent`) only while the agent is working. Emerald when verified. Coral with a hand icon and the words when it waits for a human, coral with a triangle and the message when it failed.
- Every value in the footer is a field of an event. While nothing has been measured, the field is left out, never shown as a placeholder number.
- **The three-step rail** (`ag-rail`, `size-agent-rail-h`) sits in reserved space below the body: `PLAN`, `ROUTE`, `SYNTHESIZE`, each `idle`, `active` or `done`, derived from the phase and from nothing else. It is a second reading of the same fact as the pill, for the visitor who wants to see how far through a run the agent is. It is `aria-hidden`, because the pill already says the phase in words.
- The consumer provides: the URI, the role badge text, the phase, and the footer line.
