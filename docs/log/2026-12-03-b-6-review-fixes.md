# 2026-12-03 — Batch b-6: fixes for the independent review

Batch `batch/b-6`, pull request #149. A session that wrote none of the batch and did not review it fixed the ten findings of the fallback review (comment 7380065819 on #149), on the branch `b-6-review-fixes` cut from 10b7544 and fast-forwarded into the batch.

## What was done

- **Finding 1** (821fe00). Closed on desktop and tablet, the drawer's panels are `visibility: hidden` (`drawer.css`); the `<noscript>` style lifts it and the phone's drawer is untouched. Spec 03 §5.1, spec 07 §5, D-041 item 1. New `tests/e2e/drawer.spec.ts`.
- **Finding 2** (f3a28a7). From 768 to 1023 px the board is at least the viewport less the top bar and grows to its content, `body` hides overflow only from 1024 px, and the drawer is fixed to the viewport's bottom. Spec 02 §3.1, §3.2 and §14, spec 03 §5.1, D-041 item 2. Two short-tablet cases in `page.spec.ts`.
- **Finding 3** (c5738fb, 48ec21b). The server's ask form is `method="dialog"` with no `action`, so a submission ends without a request. The `/resume` link without JavaScript stays. Spec 03 §3, D-041 item 3. New `tests/e2e/ask.spec.ts`; 48ec21b made it count navigation requests after the router's `replaceState` made it flaky once.
- **Finding 4** (92dba37). The ask input's `::placeholder` is `color-text-faint`.
- **Findings 5 and 6** (6ceae79). Rule 8 removes a template literal's `${…}` and has `.` in the easing lookbehind; the `.css` branch also checks custom properties and `@apply`. Fixtures: a template-literal style in `allowed/`, `apply.css` and `custom-property.css` in `08-raw-duration/`. Spec 00 §4's rule 8 row says what the script checks.
- **Finding 7** (c599744). Opened #152 (Task, Agent, Backlog) for building `get_lab`; the `5 tools` waiver names it, and the manifest's doc comment is rewritten.
- **Finding 8** (ccebc22). Spec 02 §13 says D-040 settled items 25 to 27; spec 08 §4.3 says two waivers exist; spec 07 §3.7 and spec 02 §3 call the tool card's text a caption throughout.
- **Finding 9**: answered, no change. Spec 01 §1.3 puts `ui.welcome` in the config and spec 03 §5.2 says the fact cards are the config's own text about the site, labelled as such. Rule 6 governs what the agent says, and the welcome pane is the page's copy. Deriving "Senior architecture and lead roles" and "Remote, EU time zones." from `about.contact.availability` would mean splitting one sentence or reshaping the About schema. That belongs with W-6, when the owner's real text replaces both samples.
- **Finding 10** (dcb4eb0). The board opens with a visually hidden `<h1>` holding `config.identity.name`. The Context and Tools heads and the timeline's title are `<h2>` elements with unchanged styles. Spec 02 §1; D-041 item 4 lets each of those headings match the board's text of the same name (spec 08 §4.3).
- D-041 records items 1 to 4. The decisions index gains rows for D-038 to D-041.

## How it was verified

- **browser test**: each new test was run against a build of 10b7544 first and failed there:
  - `drawer.spec.ts` at 1440 × 900 and 820 × 1180: the eighteenth `Tab` focused "Is he a fit for a tech lead role?".
  - `page.spec.ts` at 820 × 700 and 900 × 700: the last card ended 630 px below the drawer's top, because the board had scrolled.
  - The heading test: no `<h1>`.
  - `ask.spec.ts`, JavaScript on and off: Enter navigated away.
  - The revised `ask.spec.ts` also fails on the old form, checked by rebuilding with `action="/resume"`.
- **browser test**: all of them pass after the fixes. The final `corepack pnpm test:e2e` passed 33 of 33. `ask.spec.ts` passed 25 repeats of both cases.
- **by hand in the browser** (Playwright over `next start` of the fixed build):

  | Viewport | Page scroll | Last card bottom | Drawer top | Board `scrollTop` |
  |---|---|---|---|---|
  | 820 × 700 | 297 px | 630 | 648 | 0 |
  | 900 × 700 | 297 px | 630 | 648 | 0 |
  | 820 × 900 | 99 px | 830 | 848 | 0 |
  | 768 × 1024 | none | 929 | 972 | 0 |
  | 820 × 1180 | none | 929 | 1128 | 0 |
  | 1440 × 900 | none | 824 | 848 | 0 |

  At the last three sizes the drawer is where it was before.
- **unit test**: `rules.test.ts` failed 3 cases with the new fixtures before the script change: `allowed/` reported R8, and `apply.css` and `custom-property.css` went unreported. It passes after.
- **by hand in the browser**: the design comparison of spec 10 §5.1 for every `enforced` region of `idle@1440`, `idle@820`, `welcome@1440` and `welcome@820`.
  - Setup: `pnpm exec agent-browser` in its own session, `set media dark`, the manifest's viewports. The boards were served from `design/source/canvas/`; the page was `next start` of a plain `corepack pnpm build`.
  - What was compared: an extractor run through `eval` on both sides read the region box; every visible, non-`aria-hidden` text by its text (position ±1 px, size, weight, line height, letter spacing, colour, transform, family); and every control by name (box ±1 px, background, border, radius).
  - Results:
    - All 20 regions have the board's box.
    - The context region's only difference is the waived `6 tools` → `5 tools`.
    - Every other region matches: ask 6/6 texts and 7/7 controls, gate 6/6 (5/5 at 820), agent 12/12, timeline 3/3 (the axis is `aria-hidden`), tools 24/24 and 6/6 (18/18 at 820).
    - Fonts reported `loaded` on both sides.
    - The placeholder computes `rgb(125, 133, 144)`.
- **by hand in the browser**: `/` with JavaScript disabled at 1440, 820 and 390.
  - Every size answered HTTP 200, with all eight regions and all four panels visible, the tablist hidden, the `/resume` link and the three start chips visible, and no boot overlay.
  - The document heights are 1891, 2142 and 2809 px, the same as at 10b7544.
- **Commands**: `corepack pnpm check` (332 unit tests), `check:rules`, `design:source --check`, `design:tokens --check`, `build` (`○ /`), `test:e2e` (33 passed) and `check:routes --build`. All passed. The hooks ran on every commit.

## Not verified

- Safari and Firefox. `method="dialog"` outside a dialog is the HTML standard's no-op, but only Chromium ran it.
- The `idle@390` and `welcome@390` regions, which are `expected-fail` on #111.
- The welcome boards were compared against `/` at rest, because `/?state=welcome` arrives with U-4.
- The design suite (#151) will treat the three new headings as a role mismatch unless it implements D-041 item 4's exception.
