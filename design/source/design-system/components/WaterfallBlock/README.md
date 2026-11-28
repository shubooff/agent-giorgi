The run waterfall: where the run's time actually went, one bar per tool call. It is not a block a tool produces — it is a view of the run's own events, so it appears at the foot of the stage once the run has finished and nowhere else.

- Two rows per call. The first is the node's label and the bar; the second is the tool name and the three numbers, in `mono-telemetry`.
- A bar's **left** is the `tool-call` event's `atMs` over the run's `totalMs`; its **width** is that call's `tool-result` (or `tool-error`) `atMs` minus the call's. Both are percentages of `run-finish.totalMs`. Nothing is estimated and nothing is summed: the numbers beside the bar are `call +<atMs>ms`, `result +<atMs>ms` and, where the result carried one, `<durationMs>ms measured`.
- A call still open has a 2 px minimum-width bar at its start offset, because a bar of zero width would read as no call at all.
- Colour is the node's kind at `-dim` — memory cyan, tool violet — and `signal-error` for a call that ended in `tool-error`. A `-dim` bar is a measurement, not a live state.
- The axis says `0ms` and the run's `totalMs`, from the event. There are no tick marks in between, because a scale with no gridlines invites no reading off it.
- A run with no tool call renders nothing at all, rather than an empty chart.
- The consumer provides: the run's events and its `totalMs`.
