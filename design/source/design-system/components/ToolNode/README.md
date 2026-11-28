A tool the agent can call. `tool://contact-dispatch` is the one tool with an approve and deny panel.

- `data-status`: `idle`, `active`, `done`, `error`, `awaiting-approval`, `denied`. The body is `size-node-tool-w` × `size-node-tool-h` in all six.
- Violet (`color-signal-tool`) only while `active`.
- **Approval never changes a size.** The layout always reserves `size-contact-panel-h` below the contact node; the panel fades in there (`duration-status`, opacity only) and nothing around it moves.
- Awaiting approval is coral, pulsing, with a hand icon and the words `AWAITING APPROVAL`. An error is the same coral, static, with a triangle and the message. They are never told apart by colour alone.
- `Approve` and `Deny` are real buttons in tab order. While the panel is closed they are inert.
- **The IN / OUT strip** (`ag-io`, `size-tool-io-h`) sits in reserved space below every tool's body, the contact node's panel below that. At rest both lines read `—` in `color-text-faint`. `IN` is filled from the `tool-call` event's input, `OUT` from the `tool-result` event's summary, item count and measured duration; a filled line goes `color-text-muted`, and violet while the call is open. It is `aria-hidden`: the same two values are in the telemetry line, the run log and the inspector.
- The consumer provides: title, URI, status, telemetry line, the IN and OUT lines, and the two handlers.
