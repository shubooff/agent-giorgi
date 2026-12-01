# Design concepts

Single-file HTML prototypes from the design sessions of 2026-11-29 to 2026-12-01. Each opens in a browser with no build and no network beyond the Geist fonts. Every version is kept; none is edited after a newer one exists.

**The current direction is `agent-v18.html`.** The rest are history.

| Files | What they explored |
|---|---|
| `3d-concepts.html`, `orbital.html`, `tunnel.html` | First 3D directions. Rejected as hard to follow. |
| `blueprint.html` to `blueprint-v5.html` | A 3D blueprint of the agent. Replaced by a flat layout. |
| `agent-v6.html` to `agent-v9.html` | A 2D layout shaped like a real agent: context left, the loop in the centre, tools right. |
| `agent-v10.html` to `agent-v18.html` | Polish of that layout across desktop, tablet and phone, then the personal touches. |

## What v18 settles

- **Layout.** Context cards on the left (this question, tools, format, limits). In the centre the ask box, the input gate and the agent loop (Plan, Call, Read, Answer). Tools on the right: `get_about`, `get_skills`, `get_projects`, `get_roles`, `get_lab`, `draft_contact`. A full-width drawer at the bottom with the Answer, Trace, MCP and Colophon tabs.
- **Run timeline.** Lanes for the gate, context, agent and each tool, drawn only from the run's events.
- **Breakpoints.** Desktop from 1024 px, tablet 768 to 1023 px, phone below 768 px. On phones the drawer is a full-width sheet.
- **Limits shown on screen** come from the spec: one prompt of at most 300 characters with no history, four steps, 1,200 output tokens.
- **Personal touches.** The squared-G mark in the agent core and the favicon, a signed boot sequence, slash commands (`/whoami`, `/stack`, `/rules`, `/replay`, `/help`), the Colophon tab, and a version tag with a link to the repository.

## States

Each prototype from v13 on opens straight into a state through the hash: `#state=boot`, `idle`, `welcome`, `running`, `answer`, `trace`, `mcp`, and from v17 `colophon`.

## Not settled

The content is placeholder and will be rewritten. The version tag reads `v1` from a constant; the build is meant to set it from `git describe --tags`, and no tag exists yet.
