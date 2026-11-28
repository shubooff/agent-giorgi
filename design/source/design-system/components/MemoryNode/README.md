A memory cluster. A memory read is a tool call, so this node lights up only when one really happens.

- `data-status`: `idle`, `active`, `done`, `error`. Size is `size-node-memory-w` × `size-node-memory-h` in all four.
- Cyan (`color-signal-memory`) only while `active`. At rest and after a read the accent bar is `color-signal-memory-dim`.
- The telemetry line exists only after a read: `<itemCount> items · <durationMs>ms`, both from the `tool-result` event.
- The consumer provides: title, URI, status and the telemetry line.
