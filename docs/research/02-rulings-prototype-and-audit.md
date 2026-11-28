# Orchestrator's rulings after the interactive prototype (2026-11-28)

The prototype is the behaviour reference: https://claude.ai/artifact/MgLnSRG4dmZueQa9vNysmi , source at
design/prototype/agent-giorgi-prototype.html
(parts `partA.html` … `partF.js` and `reducer.test.mjs` in the same folder). Where it and these rulings differ, the rulings win; where the specs and these rulings differ, the rulings win and the spec is corrected in the same pull request.

P1. `approval-request` carries an optional draft: empty on the replay path, the model's draft on the live path.
P2. Contact is one step: the card's primary button ("Approve and send") and the graph's `APPROVE` do the same thing and are disabled until the form is valid. `DENY` cancels. (The prototype has a separate SEND before APPROVE; do not copy that.)
P3. After `run-finish`: `tool-result` for the contact call → phase `VERIFIED`; `tool-error` → `FAILED`; `approval-response` with `approved: false` → node `denied`, phase `VERIFIED`, and the contact card returns to its form with the text kept. (The prototype shows `FAILED` on deny; do not copy that.)
P4. Query chips stay enabled during a run; a click restarts cleanly. A cancel control appears while a run plays.
P5. When the stage opens, the graph shifts and rescales so every node stays visible beside the 520px stage (the prototype's −260px and scale 0.9 at 1440 wide is the reference).
P6. The evaluator sits below the agent and its edge leaves the agent vertically.
P7. Component CSS gaps found by the prototype, to fix in the app's component stylesheet (and reported back so the design system is updated): a rule for the evaluator's long verdict line (10px), canvas crosshairs from `--color-grid-crosshair`, and the mobile rules (timeline, bottom sheet, stacked approve/deny at 44px).
P8. Graph bounds and positions: use the prototype's layout (node centres relative to the agent: memory (−400, −170), (−440, 0), (−400, 170); tools (400, −200), (440, −70), (440, 60); contact tool (400, 190) as its body's centre with the 48px panel below; evaluator (0, 200)).

## Added after the independent design QA of the prototype (2026-11-28)

The audit is at docs/research/03-prototype-design-audit.md (61 items).

P3 (revised). A denial ends the run **neutral**: `approval-response` with `approved: false` sets the contact node to `denied` and the agent phase to `IDLE` (grey pill, neutral strip dot), not `VERIFIED` and not `FAILED`. The evaluator's verdict is a fact about the answer and stays as it was; the contact card returns to its form with the text kept. While an approval is pending the agent's phase is `AWAITING_APPROVAL` (coral) and that is what the strip dot follows, whatever the evaluator shows.
P9. **Packets are causal.** A node changes to `active` when its outbound packet lands, not when the `tool-call` event is applied: the status change waits `delay-after-packet`. On `tool-result` the node shows its result and the return packet leaves; the agent reacts when that packet lands. Chips and checks light after the packet that brings them. Under reduced motion everything changes at once.
P10. **The stage and the graph's shift are one move**: the same spring (the stage spring from the motion tokens) drives both, started together, so they settle together. The separate softer camera spring is only for manual pan, zoom, double-click and RECENTER, and it must settle inside its own cap token.
P11. `text-faint` is never used for text a reader needs (tags such as REPLAY and SAMPLE, control labels, the dock's note, zone labels): those use `text-muted` and must measure at least 4.5:1 on their ground.
P12. Headings inside components (`h3` and the like) carry no user-agent margin: the component stylesheet resets margins on every element it styles. No text on the graph may render under about 9px.
P13. Layering, top to bottom: command palette, reading view, hover peeks, stage, minimap and controls, dock, graph. `Esc` closes the topmost one only.
P14. Every width from 360 to 1920 has a defined layout: under 768 the timeline with readable steps at rest (dimming applies only during a run, and never to the whole list) and inputs that do not overflow; 768 to 1099 has its own rule so nothing overlaps the dock.

## Added after the re-audit of prototype version 5 (2026-11-28)

The prototype still has these defects; the app must not copy them.
P15. A check node shows its detail in full: no line clamp that cuts text mid-line. Size the check node (or shorten the detail to one line with the rest in the inspector) so nothing is clipped, and test `scrollHeight <= clientHeight` on every text box in every node, not only line count.
P16. A failure is coral **with** its triangle icon and its message (evaluator failed or ungrounded, tool error, run error, contact failed). Removing the colour is not a fix for "coral alone": the icon and words are added, the coral stays.
P17. After a denial the stage's verdict line must not read as success: it shows the evaluator's checks as they were, and the contact card says plainly "Not sent" above the form. No "all passed" phrasing next to "nothing was sent".
P18. Rows in the topology card and every other row of label plus text have a gap from the spacing scale between their parts; test that adjacent inline parts never touch.
P19. With the stage open, every node stays visible beside it, including the output node: the stage shift also zooms out as far as needed (the prototype's version 5 holds still and leaves the output node 82% covered).
P20. Under reduced motion no spring runs at all, including for wheel zoom and pan: the view jumps to its target.
