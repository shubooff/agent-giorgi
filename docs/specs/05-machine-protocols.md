# 05 — Machine protocols

This spec covers the ways in that are not the board: the remote MCP server, `/llms.txt`, Markdown content negotiation on `/`, the plain `/resume` page, the JSON-LD and Open Graph metadata, and the data the drawer's MCP tab shows. Every surface here reads the content registry (spec 01 §2) and nothing else, and none of them calls a model.

Serves: **W-1** MCP server, **W-2** `/llms.txt` and Markdown, **W-3** résumé page, JSON-LD and OG image, and the data half of **U-12** the MCP tab (spec 03 owns the tab's interface).
Relies on: **D-003** with **D-029** (one content source; six tools, `draft_contact` never exposed, `get_lab` later), **D-009** as amended by **D-068** (Markdown by `rewrites()`, no proxy file; what `Vary` reaches), **D-011** (a plain `/resume` page; its top-bar link, the image's tokens and its metadata, **D-070**), **D-016** (samples tagged everywhere), **D-018** (only `/api/contact` sends), **D-027** (no graph and no layout module), **D-035** (the version comes from the latest git tag).

**Library facts**, checked on 2026-11-28 and not re-read for this rewrite: `mcp-handler` 2's `createMcpHandler(initializeServer, options?)` returns a `(request: Request) => Promise<Response>` exported as both `GET` and `POST`; `server.registerTool(name, { title, description, inputSchema }, handler)` with a handler returning `{ content: [{ type: 'text', text }] }`; a fresh `McpServer` per request over stateless Streamable HTTP, with no Redis; the mount point is the route itself. The Next.js 16.4 `rewrites()` form with `has: [{ type: 'header', key: 'accept', value: '(.*)text/markdown(.*)' }]` (written since the review of batch b-21 with each letter as a class of both cases, because the value is compiled with no flags and a media type is case-insensitive) in `beforeFiles`; W-2 read it in `node_modules/next/dist/docs/` and ran it on 16.4.6 (Next.js anchors the value as `^…$` and reads the header's raw text). `export const dynamic = 'force-static'` on a route handler: W-2 read it in the route-handler guide and the build lists both routes as static (`○`). **Verified by W-1** (2026-12-05, against the installed `mcp-handler` 2.5.0 and `@modelcontextprotocol/server` 2.4.0, D-069): `inputSchema` is a full `z.object(...)` (the SDK's `StandardSchemaWithJSON`), the SDK validates arguments itself and answers an unknown tool with JSON-RPC `-32602`, and the SDK's server is the package `@modelcontextprotocol/server`, the one required peer of `mcp-handler` 2. **Not verified:** `next/og`'s `ImageResponse`, which W-3 confirms against `node_modules/next/dist/docs/`. `structuredContent` is deliberately not used: the output is one JSON text block every client can read, and a second typed channel would be a second place for the same data to drift.

## 1. W-1 · MCP server

`src/app/api/mcp/route.ts`, Node runtime, `export const maxDuration = 30`.

```ts
const handler = cappedMcp(
  createMcpHandler(
    (server) => { for (const t of mcpTools()) server.registerTool(t.name, t.meta, t.run) },
    { serverInfo: { name: registry.config.mcp.name, version: mcpServerVersion() }, maxSubscriptions: 0, telemetry: false },
  ),
)
export { handler as GET, handler as POST }
```

`mcpTools()` and `mcpServerVersion()` are in `src/lib/agent/mcp-tools.ts`, `cappedMcp()` in `src/lib/agent/mcp-request.ts` (D-069).

- **Which tools.** `mcpTools()` returns one entry per name in `registry.mcpTools` (spec 01 §2): a tool whose config `status` is `built` and `mcp` is `exposed`, and none at all when `features.mcp` is false. At launch that is `get_about`, `get_skills`, `get_projects` and `get_roles`. `get_lab` joins only once it is built and its config says `exposed` (D-029). `draft_contact` is never served: the config schema refuses `mcp` other than `never` for it (spec 01 §1.3), so a machine client cannot even prepare a message.
- **One source.** Name, `title`, `description` and input schema come from the config and `toolSchemas`, the same as the live model's tools (spec 04 §4), so the two surfaces cannot drift. Names are the snake_case tool names. Every served tool carries the annotations `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: false`.
- **The handler** parses the input with the tool's schema, calls the pure tool function of spec 01 §4, and returns `{ content: [{ type: 'text', text }] }`: a first line naming the tool and `resultFacts`' summary, then the typed output as formatted JSON. Each row's `sample` flag is in that JSON, so a machine client sees the `SAMPLE` state too (D-016). `get_about`'s JSON carries the ids it reports, `id: "about"` beside the about item's sections and `id: "contact"` on the contact block, the same output the live model reads (D-075).
- **`serverInfo.name`** is the config's `mcp.name` (`agent-giorgi`), the name the install snippet uses.
- **`serverInfo.version`** is the release tag from the generated `src/lib/version.ts` (D-035, parsed by `currentTag()`), or the config's word for none, `ui.top.untagged`. One version on every surface; a client shows it during initialisation. It is a version string, never a URI.
- **Errors.** An input that fails its schema returns the SDK's validation error (`isError`, "Input validation error: …"); an unknown tool, `draft_contact` included, is JSON-RPC `-32602` "Tool … not found". A tool that throws returns the fixed text `<tool> failed on the server. Nothing about the error is returned.` with `isError`, and the server log names the tool and the error's class only (`logError`, spec 04).
- **Input limits** (D-069). `mcp-handler` reads a JSON body whole before the SDK's own limit, so the route refuses a body over 16 KiB first: a declared `Content-Length` over it before a byte is read, a chunked body as soon as it passes it, with 413 and a JSON-RPC error. Every input string is capped by its tool schema (spec 01 §4). The SDK caps a batch at 100 messages.
- **Caching.** Every answer, the 405 and the 413 included, carries `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`. `GET` (the server-to-client stream) is refused with 405: the server is stateless and has nothing to push, and `maxSubscriptions: 0` and `telemetry: false` are set.
- **No rate limit in code**, as for the other routes (D-014): a WAF rule on `/api/mcp` is the owner's, if one is ever needed.
- **Statelessness and cost.** A fresh server per request, no store. The tools read the registry built at module load, so a call is a few comparisons and no I/O.
- **No telemetry to the board.** A real MCP call does not appear on anyone's board; the MCP tab replays a recorded call (section 6).

W-1's "done when": `claude mcp add` against a local build lists exactly the exposed tools, and a call to each returns text whose JSON parses against that tool's output schema. Done by hand, with the transcript in the session log (`docs/log/2026-12-05-122-mcp-server.md`), plus the tests of section 7.

## 2. W-2 · `/llms.txt` and the Markdown view

### 2.1 `/llms.txt`

`src/app/llms.txt/route.ts`, static (`force-static`), served as `text/plain; charset=utf-8`, generated by `llmsTxt()` in `src/lib/content/machine-text.ts` from the registry. Plain text with Markdown headings, in this order:

1. `# <name>` and the summary as a quote line; the role and location.
2. **Links**: `config.links` and the repository.
3. **About**: the story, the principles as a list with their ids, what he is working on now, the availability line.
4. **Skills**: one line per area — `- [skill-architecture] Architecture: System design (expert), Service contracts (expert), Migrations (strong)` — and the proof project ids.
5. **Projects**: one block per project with its id, title, where, role, year, summary and figures as written.
6. **Roles**: one line per role with its id, title, years and scope, and its proof ids.
7. **Lab**: one line per item; with none, the single line `Nothing yet.`
8. **Machine access**: the MCP endpoint and its exposed tools, `/resume`, and the Markdown view with the header to send. A URL carries the build's site origin when it had one and is a bare path otherwise, never a guessed host (spec 06 §1). The endpoint is named as served only when the version module says `src/app/api/mcp/route.ts` was in the built tree, as the MCP tab does (D-052); otherwise the line says this build does not serve it, and with `features.mcp` false it says the server is off.

Every sample item's line ends with ` (SAMPLE)` (a project's on its heading line), and while any sample remains, one line under the identity says what the marker means. The order is the registry's stable order (spec 01 §2), so the bytes do not change between builds unless the content does.

### 2.2 Markdown for `/`

`next.config.ts` (D-009):

```ts
async rewrites() {
  return {
    beforeFiles: [{
      source: '/',
      destination: '/api/markdown',
      has: [{ type: 'header', key: 'accept', value: '(.*)[tT][eE][xX][tT]/[mM][aA][rR][kK][dD][oO][wW][nN](.*)' }],
    }],
  }
}
```

`beforeFiles` is required: an `afterFiles` rewrite is tried after the static `/` has already been served.

`src/app/api/markdown/route.ts` (`force-static`, `markdownView()` in the same module) returns the page's content as Markdown with `Content-Type: text/markdown; charset=utf-8`, `Vary: Accept` and `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400`. The body: the identity and summary; the featured queries as the questions a visitor can ask (the `web` ones: an MCP query's prompt is a method, not a question); then the same sections as `/llms.txt` 3 to 7, with fuller text (projects with their detail, skills as tables). A `SAMPLE` marker on every sample item.

**`Vary: Accept`**: the route sets it, and `next.config.ts` has a `headers()` entry that names it for `/`'s static HTML. Under `next start` that entry does not reach the HTML: Next.js 16.4.6's page handler replaces `Vary` with its own (D-068, measured by W-2). The Markdown half carries it everywhere, so no cache hands Markdown to a browser; off Vercel a shared cache that stored the HTML first can hand it to a Markdown request, which is harmless. On Vercel the CDN includes `Accept` in its cache key, so neither direction is open there (D-009); whether Vercel's routing adds the `headers()` value to the HTML is not verified (#228).

Edge cases: `Accept: */*` gets HTML, which is right. `text/markdown;q=0.1` gets Markdown, because the pattern does not read `q` values (D-009). `/llms.txt` is not negotiated.

W-2's "done when": `curl -H 'Accept: text/markdown' <url>/` returns Markdown, a browser gets the static HTML, and both are cacheable.

## 3. W-3 · `/resume`

`src/app/resume/page.tsx`, a static Server Component (D-011, `dynamic = "error"`), linked from the top bar (spec 07 §3.1; no board draws the link, D-070). Semantic HTML only: a link back to `/`, an `<h1>` with the name, the role and location and the summary under it, the links (`rel="me"`), then sections for about (story, principles, now and availability), roles (as a dated list, each with links to its proof projects on the same page), projects (title, where, role, year, summary, figures), skills (a table of area, skill and level, one row group per area), and the lab when it has items, in the registry's order. Each item's element carries the item's id, so `[project-checkout]` is also `/resume#project-checkout`. Every sample carries the `SAMPLE` tag, the summary and the about story included. Every word that is not content is `config.ui.resume`'s (rule 15). One column of the board's type styles and colour tokens, `src/app/resume/resume.css`; nothing moves. No JavaScript is needed and none is added beyond what the framework ships (the root layout's boot script returns at once off `/`). The board's ask box points here when JavaScript is off (ARCHITECTURE §5).

## 4. W-3 · JSON-LD

`src/components/shell/JsonLd.tsx`, rendered on `/` and `/resume`, the only file allowed `dangerouslySetInnerHTML` (rule 17; spec 00 carries the path). It emits a `ProfilePage` whose `mainEntity` is a `Person` with `name`, `jobTitle`, `description`, `url` and `sameAs` from `config.links` (every link but e-mail), built by `profilePage()` in `src/lib/content/json-ld.ts`. `url` is the origin of `NEXT_PUBLIC_SITE_ORIGIN` and `/`; a build without the variable leaves it out rather than guess (rule 3). The values are serialised with `JSON.stringify` and `<` escaped as `<`, so content cannot close the script element.

While `registry.hasSamples` is true, `description` starts with `SAMPLE CONTENT — `, so a crawler that indexes the site before W-6 does not publish invented claims as fact (D-016).

## 5. W-3 · Open Graph image

`src/app/opengraph-image.tsx`, 1200 × 630, generated at build time with `next/og`'s `ImageResponse` **from the config and the tokens**, not drawn from the board.

What it shows, on the canvas colour: the squared-G mark, the agent URI, the name and role, the summary, and a row of the six tool names as chips with `get_lab` marked `later` (`ui.mcp.exposure.later`) — all from `agent.config.ts` — and the version from `src/lib/version.ts` (`ui.top.untagged` while there is no release), with the `SAMPLE` tag (`ui.resume.sample`) beside it while `registry.hasSamples` is true (D-016). No signal colour is used, because nothing in the image is live.

**From the tokens (D-070).** Satori reads no stylesheet and resolves no `var()`, so `src/lib/og-card.ts` reads the colours, type styles, spaces and radii from the generated `src/app/tokens.css` at build time (rule 7: that file is the one place they are written), and fails the build naming any token it cannot find or read. The card is laid out at 600 × 315 CSS pixels in the board's own type sizes and drawn at two device pixels per CSS pixel (`OG_SCALE`), as a 2x screen draws the board, which is 1200 × 630 and reads at preview size. Satori cannot read the WOFF2 faces `next/font` serves, so the image registers Geist's TTFs from the installed `geist` package, only the faces the type styles use.

**Why this and not the v18 board's look.** The old image was a static drawing of the graph laid out by `layout.ts`; that module is gone (D-027), and the board is now laid out by CSS grid in a browser, which `ImageResponse` does not run. Drawing the board would mean a second, hand-kept layout of three columns and every card in them that drifts the first time the board changes, and at 1200 × 630 its type would be too small to read in a link preview. A text card from the config cannot drift, reads at preview size, and is the simpler of the two.

Metadata in `src/app/layout.tsx`, built by `siteMetadata()` in `src/lib/content/site-metadata.ts`: `title`, `description`, `openGraph` and `twitter` from the registry, and `alternates` naming `/llms.txt`. The three descriptions are `publicDescription()`, the same string as the JSON-LD's `description`: while `registry.hasSamples` is true they start with `SAMPLE CONTENT — `, because they are what search results and link previews show (D-016; the review of batch b-21, security 1). `metadataBase` is the origin of `NEXT_PUBLIC_SITE_ORIGIN`; a build without it leaves the field unset and Next.js makes the image URLs absolute against `http://localhost:<port>` with a build warning, which is right for a local build and never reaches a deployment, where the variable is set (spec 06 §1, D-070). The file convention adds the image to `/` and every route under it, `/resume` included.

W-3's "done when": `/resume` is complete with JavaScript disabled and validates as HTML, and the OG route returns a 1200 × 630 PNG.

## 6. The MCP tab's data contract

The tab's layout, copy button and replay control are spec 03's (U-12). What it shows is fixed here, and every item comes from the config, the registry, the environment or an event:

| Item | Source |
|---|---|
| The endpoint | the origin of `NEXT_PUBLIC_SITE_ORIGIN` + `/api/mcp` (spec 06 §1), never a literal; a build without the variable prints no command (D-052) |
| The install snippet | one template in `src/lib/content/mcp-snippet.ts`, the v18 command `claude mcp add --transport http <name> <endpoint>` with the config's `mcp.name` (`agent-giorgi`) and the endpoint interpolated. W-1 ran it as printed with Claude Code 2.1.325 against a local production build: it adds the server, which connects and lists the four tools |
| One row per tool | `config.tools` in order: name, what it returns (the tool's `returns`, D-052), and its MCP state — `exposed` when the registry's `mcpTools` serves it, `later` for `get_lab`, or `not exposed` for `draft_contact` (only a person can approve a message) |
| That the server is read-only | a fixed line in the tab's copy |
| That the server is not deployed yet | `ui.mcp.notServed`, shown while the version module says `src/app/api/mcp/route.ts` was not in the built tree (D-052); since W-1 the route is in the tree, so a build shows no note |
| The replayed call | the featured query with `source: 'mcp'` (spec 01 §3), played from its trace: the request as `tools/call <tool>` with the recorded `tool-call.input`; the reply as the `tool-result`'s `summary`, `itemCount`, `sourceIds` and `durationMs`, read from the reducer's call state (`mcpCall()`, spec 02 §9.1) |

- The rows read `exposed` from the registry's `mcpTools`, the list `mcpTools()` serves (`mcpRows()` in `src/lib/content/mcp-snippet.ts`), so the tab cannot list a tool the server does not serve, or hide one it does.
- **The replay shows only what the trace holds.** The v18 prototype printed a JSON-RPC envelope with a hard-coded `id: 7` and a result body; a trace carries neither, so the tab prints neither (rule 3). The duration is labelled as the round trip the recorder measured (spec 04 §9).
- The snippet is also present as selectable text, so a browser that blocks `navigator.clipboard.writeText` still lets a visitor copy it by hand.

## 7. How this is verified

| Claim | How |
|---|---|
| The MCP server serves exactly the exposed, built tools | `tests/unit/mcp-tools.test.ts`: `mcpTools()` names equal `registry.mcpTools`; `draft_contact` and `get_lab` are absent; with `features.mcp` false the list is empty. |
| `serverInfo.version` is the generated version | the same suite asserts it equals `VERSION` and does not start with a URI scheme. |
| Each tool's MCP output parses and carries the sample flag | the same suite calls every handler and parses the JSON after the first line with the tool's output schema, and finds `"sample": true` for a sample row. |
| The route answers as an MCP server, refuses what it should and caches nothing | `tests/unit/mcp-route.test.ts` drives the route in process with JSON-RPC: `initialize`'s `serverInfo`, `tools/list` equal to `registry.mcpTools` with read-only annotations, a call to each parsing with its output schema, `draft_contact` and `get_lab` not found, an over-long argument refused by the SDK, a declared and an endless chunked body over the cap answered 413 and cancelled, `GET`, `PUT`, `DELETE`, `PATCH` and `OPTIONS` 405, and `no-store` and `nosniff` on every answer (`tests/unit/route-methods.test.ts` also reads every method, `HEAD` included, through Next.js's own method table, #263); and the tool list is built when the module loads, so a registry that would serve `draft_contact` or a tool with no read implementation fails the route's import (and `next build`) rather than each request. |
| The built MCP route holds no sender | `check:routes` reads the built `/api/mcp` route's chunks, source maps and traced files as it does `/api/agent`'s (spec 04 §11, R2; D-069). |
| Claude Code connects and calls each tool | W-1, by hand against a local build; the transcript goes in the session log. |
| The negotiation names `Accept` in `Vary` | `tests/e2e/markdown.spec.ts` asserts the header on the Markdown response, and `tests/unit/markdown-negotiation.test.ts` the rewrite, its pattern and the `headers()` entry; the HTML's own `Vary` is not asserted, because `next start` overwrites it (D-068). |
| `curl -H "Accept: text/markdown"` gets Markdown and a browser gets HTML | the same test makes both requests (and `*/*`, and a low `q`) against the built app and asserts content type, cache header and first line; `/` is prerendered in the build output and answers with `x-nextjs-prerender`. |
| `/llms.txt` is stable and complete | `tests/unit/llms-txt.test.ts` compares the output with a committed snapshot (`tests/unit/__snapshots__/llms.txt`, and `markdown-view.md` for the view) and asserts a line for every item id with its marker; a content change updates the snapshots in the same pull request. |
| `/resume` reads with JavaScript disabled | `tests/e2e/resume.spec.ts` with `javaScriptEnabled: false` at 1440 and 390: the identity, every section heading in order, every item under its id in the registry's order (the registry built from the content files, since Playwright has no `import.meta.glob`), each role's proof links, the `SAMPLE` tag on exactly the samples, the JSON-LD and the image metadata; and `/`'s top-bar link reaches it without JavaScript. |
| `/resume` validates as HTML | by hand at W-3, the built page through the W3C Nu checker (no errors or warnings; see the session log of 2026-12-05). |
| JSON-LD is safe and marked while samples remain | `tests/unit/json-ld.test.ts`: a content string holding `</script>` is escaped, and `description` starts with `SAMPLE CONTENT` while `hasSamples` is true. |
| The page's descriptions are marked while samples remain | `tests/unit/site-metadata.test.ts`: `description`, the Open Graph and the Twitter description start with `SAMPLE CONTENT` while `hasSamples` is true and are the bare summary otherwise; `tests/e2e/resume.spec.ts` reads the three `meta` tags in the built HTML. |
| The OG image renders | `tests/e2e/og.spec.ts` reads the PNG's own header (1200 × 630) and `/`'s image metadata; `tests/unit/og-card.test.ts` parses the real `tokens.css` and checks the colours, the 2x sizes, the faces and the card's words; a link preview is checked by hand on a preview deployment at W-7. |
| The MCP tab lists exactly the served tools and invents nothing | `tests/unit/mcp-colophon.test.ts` checks `mcpRows()` against the served list (and an empty one) and the recorded call's text against `mcp-run`; `tests/e2e/mcp-tab.spec.ts` (with spec 03) compares the rendered rows with the registry's rule over the config, since Playwright cannot load the registry, and asserts the replayed call shows no JSON-RPC id. W-1 added the comparison with the built server itself: the e2e posts `tools/list` to `/api/mcp` and compares the names with the rows that read `exposed`, and asserts no `notServed` note. |
| The snippet works as pasted | by hand in Claude Code 2.1.325 (W-1): `claude mcp add --transport http agent-giorgi <endpoint>` added the server, `claude mcp list` showed it connected. |
