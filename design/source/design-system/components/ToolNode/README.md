A tool the agent can call. `tool://contact-dispatch` is the one tool with an approve and deny panel.

- `data-status`: `idle`, `active`, `done`, `error`, `awaiting-approval`, `denied`. The body is `size-node-tool-w` × `size-node-tool-h` in all six.
- Violet (`color-signal-tool`) only while `active`.
- **Approval never changes a size.** The layout always reserves `size-contact-panel-h` below the contact node; the panel fades in there (`duration-status`, opacity only) and nothing around it moves.
- Awaiting approval is coral, pulsing, with a hand icon and the words `AWAITING APPROVAL`. An error is the same coral, static, with a triangle and the message. They are never told apart by colour alone.
- `Approve` and `Deny` are real buttons in tab order. While the panel is closed they are inert.
- The consumer provides: title, URI, status, telemetry line, and the two handlers.
