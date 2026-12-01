# 2026-12-01 — Design concepts

The roadmap was paused for design work. This session took the agent layout from v10 to v18 and commits every prototype under `docs/design/concepts/`, with a README naming `agent-v18.html` as the current direction.

## What was done

- v11 to v18 answered the owner's comments on the design canvas one at a time: an input gate in place of the plain line under the chips, a board that starts from the top, context cards spread down the left side, a full-width drawer on phones, the run timeline in the empty centre, more context cards, a version tag and a GitHub link.
- Personal touches in v17: the squared-G mark, a signed boot sequence, slash commands and the Colophon tab.
- A design canvas with twelve boards captured from the real page, and an "Agent Giorgi" design system installed on it.

## How it was verified

Each version was loaded in the built-in browser and checked by script at 360, 390, 430, 820, 1024 and 1440 px for horizontal overflow, clipped text, overlapping boxes and tap targets under 36 px. v18 passed at all six widths.

## Not verified

No screen reader pass and no performance measurement. The prototypes are not the application; nothing in `src/` changed.

## Open

The content is placeholder. The architecture is to be redefined around this layout in a separate session.
