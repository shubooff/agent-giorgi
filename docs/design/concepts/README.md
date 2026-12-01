# Design concepts

`agent-v18.html` is the design the product is built on (D-027): a single-file HTML prototype from the design sessions of 2026-11-29 to 2026-12-01. It opens in a browser with no build and no network beyond the Geist fonts.

The earlier versions — the 3D concepts, the blueprints and agent-v6 to agent-v17 — were removed from the tree by D-033. They are in the git history before the commit that applied D-033 (for example at `2d833b8`, "Add the design concepts, with agent-v18 as the current direction").

v18 is a prototype, not a specification. Its behaviour runs on timers and canned strings, and in several places it breaks the project's rules. **The app does not copy those violations**: spec 02 §13 lists the rulings on invented values, the REPLAY badge, the MCP run and the phone drawer, and spec 07 §7 lists the rulings on colour, shadows and motion. The pinned design (B-6, spec 08) is v18 with those corrections.

## What v18 settles

- **Layout.** Seven context cards on the left (who, profile, this question, rules, tools, format, limits). In the centre the ask box, the input gate and the agent loop (Plan, Call, Read, Answer) with its step counter. Tools on the right: `get_about`, `get_skills`, `get_projects`, `get_roles`, `get_lab` (after launch) and `draft_contact`. A full-width drawer at the bottom with the Answer, Trace, MCP and Colophon tabs.
- **Run timeline.** Lanes for the gate, context, agent and each tool call, drawn from the run's events on one clock.
- **Breakpoints.** Desktop from 1024 px, tablet 768 to 1023 px, phone below 768 px.
- **Limits shown on screen** come from the spec: one prompt of at most 300 characters with no history, four steps, 1,200 output tokens.
- **Personal touches.** The squared-G mark in the agent core and the favicon, a boot sequence, slash commands (`/whoami`, `/stack`, `/rules`, `/replay`, `/help`), the Colophon tab, and a version tag with a link to the repository's releases.
- **The look and the motion values** that spec 07 §2 takes as tokens.

## States

The prototype opens straight into a state through the hash: `#state=boot`, `idle`, `welcome`, `running`, `answer`, `trace`, `mcp` and `colophon`. The app uses the same eight names for its test-only route, `/?state=<name>` (D-032), and the design boards are these states at 1440, 820 and 390 px wide (spec 08 §1).

## Not settled

- **The content** is placeholder and will be rewritten (W-6).
- **The version tag** reads `v1` from a constant; the app sets it from the latest git tag at build time (D-035).
- **The canvas's design-system tokens disagree with the page** on several values; B-6 resolves each (spec 07 §2.9).
- **The four checks of the gate**: v18 shows three; the app runs and lists four (D-030).
