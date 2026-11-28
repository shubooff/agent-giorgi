# 05 — Machine protocols

Serves: **P-1** MCP server, **P-2** `/llms.txt` and Markdown, **P-3** résumé page and metadata, **P-4** MCP mode panel.
Relies on: **D-003** (one content source behind every surface), **D-009** (Markdown by `rewrites()`, no proxy file), **D-011** (a plain `/resume` page), **D-016** (samples are tagged everywhere).

Every surface here reads `registry` (spec 01, section 2) and nothing else. None of them calls a model.

**Library facts.** Checked on 2026-11-28: `mcp-handler` 2's `createMcpHandler(initializeServer, options?)` returning a `(request: Request) => Promise<Response>` exported as both `GET` and `POST`, `server.registerTool(name, { title, description, inputSchema: z.object(...) }, handler)` returning `{ content: [{ type: 'text', text }] }`, a fresh `McpServer` per request with stateless Streamable HTTP and no Redis; and the Next.js 16.4 `rewrites()` form with `has: [{ type: 'header', key: 'accept', value: '(.*)text/markdown(.*)' }]` together with `Vary: Accept` on the response. **`structuredContent`:** the MCP TypeScript SDK's `registerTool` accepts an `outputSchema` and then expects `structuredContent` in the result, and `mcp-handler` passes unknown option keys through to `new McpServer(...)`, so it is very likely available — it was not verified against an installed SDK. This spec deliberately does **not** use it: the tool output is one JSON text block, which every client can read, and a second typed channel would be a second place for the same data to drift. **Not verified:** `next/og`'s `ImageResponse` and `export const dynamic = 'force-static'` were not re-checked against Next.js 16.4 in this pass; P-2 and P-3 confirm them against the bundled documentation.

## 1. P-1 · MCP server

`src/app/api/mcp/route.ts`.

```ts
import { createMcpHandler } from 'mcp-handler'

const handler = createMcpHandler(
  (server) => { for (const t of mcpTools) server.registerTool(t.name, t.meta, t.run) },
  { serverInfo: { name: 'agent-giorgi', version: PACKAGE_VERSION } },
)
export { handler as GET, handler as POST }
export const runtime = 'nodejs'
export const maxDuration = 30
```

- **`serverInfo.version` is the package version string**, read from `package.json` at build time — not a URI, and not the agent's identity. It is what every client shows as the server's version during initialisation, so a URI there would be plainly wrong. `mcp-handler`'s own default is `{ name: "mcp-typescript server on vercel", version: "0.1.0" }`, which is the shape to match.
- **Read-only.** The exposed tools are `read_memory`, `get_stack`, `search_adrs`, and `inspect_github` when `config.features.githubTool` is true. `contact_dispatch` is **not** exposed: it is the one tool left out, and a machine client therefore cannot even prepare a message, let alone send one (D-006, D-018, and architecture section 9).
- **One source.** `mcpTools` is generated from the same registry as the live tools (spec 01, section 4). A tool's name, description and input schema come from one place, so the MCP surface and the model surface cannot drift. Tool names are the snake_case slugs (rule 15).
- **Output.** Each handler returns `{ content: [{ type: 'text', text }] }` where `text` is the tool's typed output as formatted JSON, plus a leading line naming the tool and the item count. The `sample` flag of each item is in that JSON, so a machine client sees the `SAMPLE` state too (D-016).
- **Statelessness.** `mcp-handler` 2 builds a fresh server per request and needs no store. The handler never inspects the pathname, so the mount point is the route (`/api/mcp`).
- **Errors.** An input that fails its schema is the SDK's own validation error. A tool that throws returns `content` with a short message; no stack and no provider text.
- **Caching.** The route is dynamic. Its tools read the registry, which is built at module load, so a call is a few comparisons and no I/O except `inspect_github`, which carries its own hourly cache (spec 04, section 7).

P-1's "done when": Claude Code connects to a preview deployment and calls each tool. That is done by hand, with the transcript of the calls recorded in the session log.

## 2. P-2 · `/llms.txt` and the Markdown view

### 2.1 `/llms.txt`

`src/app/llms.txt/route.ts`, a static route (`export const dynamic = 'force-static'`), generated from the registry.

Structure, in this order: the identity line and summary; the links; a section per memory cluster naming its items by id and title; the ADRs with their one-line decision; the case studies with their problem line; the stack grouped by category; and a closing section naming `/api/mcp`, `/resume` and the Markdown view with the header to send. Every sample item's line ends with ` (SAMPLE)`.

It is plain text with Markdown headings, ordered by the registry's stable order so the bytes do not change between builds.

### 2.2 Markdown for `/`

`next.config.ts`:

```ts
async rewrites() {
  return {
    beforeFiles: [{
      source: '/',
      destination: '/api/markdown',
      has: [{ type: 'header', key: 'accept', value: '(.*)text/markdown(.*)' }],
    }],
  }
}
```

`beforeFiles` is required: an `afterFiles` rewrite is tried after the static `/` has already been served.

`src/app/api/markdown/route.ts` returns the same content as `/` in Markdown:

```ts
return new Response(body, {
  headers: {
    'Content-Type': 'text/markdown; charset=utf-8',
    'Vary': 'Accept',
    'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
  },
})
```

**Both halves carry `Vary: Accept`.** The route handler sets it as above, and `/`'s static HTML gets it from a `headers()` entry in `next.config.ts` for the `/` source. The reason is not the one it looks like: on Vercel the negotiation is already safe, because Vercel's CDN includes `Accept` in its cache key by default, and `Vary` has an effect only alongside a `Cache-Control` that enables caching. The header is there for everywhere else — a shared proxy or a browser cache that stored the HTML variant of `/` first could otherwise serve it to a `text/markdown` request, and `/`'s response is the half that would have been missing it. D-009's known limits say the same.

Both responses stay cacheable, which is the whole reason for a rewrite rather than a proxy file (D-009).

The body is the identity, the summary, the featured queries as questions, then the content: ADRs with both variants, the case studies, the stack table. A `SAMPLE` marker on every sample item.

P-2's "done when": `curl -H "Accept: text/markdown" <url>` gets Markdown, a browser gets the static HTML, and both are cacheable.

Edge cases: a client sending `Accept: */*` gets HTML, which is right — `*/*` is not asking for Markdown. A client sending `text/markdown;q=0.1` gets Markdown, because the regular expression does not read `q` values; accepted, and named in D-009's known limits. `/llms.txt` is not negotiated: it is one static file at one path.

## 3. P-3 · Résumé page and metadata

### 3.1 `/resume`

`src/app/resume/page.tsx`, a static Server Component (D-011). Semantic HTML only: `<h1>` with the name and role, the summary, the links, then sections for experience (the case studies), decisions (the ADRs, both variants as a definition list), and the stack as a table. Every sample item carries the `SAMPLE` tag.

No JavaScript is needed and none is loaded beyond what the framework ships. It is linked from the top strip (spec 02, section 7). P-3's "done when" includes that it reads well with JavaScript disabled.

### 3.2 JSON-LD

`src/components/telemetry/JsonLd.tsx`, rendered on `/` and on `/resume`. The only file allowed to use `dangerouslySetInnerHTML` (rule 17). It emits a `Person` with `name`, `jobTitle`, `description`, `url` and `sameAs` from `config.links`, inside a `ProfilePage`. Values come from the registry; nothing is written twice.

While any content is a sample the `description` is prefixed with `SAMPLE CONTENT —`, so a crawler that indexes it before P-7 does not publish invented claims as fact (D-016).

### 3.3 Open Graph image

`src/app/opengraph-image.tsx`, generated at build time with `next/og`'s `ImageResponse`, 1200×630. It shows the agent URI, the role, and a static drawing of the graph laid out by the same `layout.ts` — the node boxes and the edge paths, no live state. Colours come from the tokens, so it cannot drift from the site (rule 7).

Metadata in `src/app/layout.tsx`: `title`, `description`, `openGraph` and `twitter` from the registry, and `alternates` naming `/llms.txt`.

P-3's "done when": the page reads well with JavaScript disabled and a link preview shows the image.

## 4. P-4 · MCP mode panel

The third mode of the top strip (spec 02, section 8). `data-mode="mcp"` on the app root shows it (spec 02, section 2); the panel is in the server HTML, so it needs no fetch.

Content:

1. The endpoint, as an absolute URL built from the deployment's own origin, which comes from a `NEXT_PUBLIC_*` variable (spec 06, section 1) and never from a literal.
2. The tool list: each tool's name, its one-line description and its input fields, read from the same `mcpTools` definitions, so the panel cannot list a tool the server does not serve.
3. Two copyable snippets, each with a copy button:
   - **Claude Code**: the `claude mcp add` command for an HTTP transport, naming the server `agent-giorgi` and the endpoint.
   - **Cursor**: the `mcpServers` JSON object with the same name, a `url` field and the endpoint.
4. One line saying the server is read-only and that contact is not exposed.

The snippets are built from one template per client in `src/lib/content/mcp-snippets.ts` with the endpoint interpolated, so the two cannot disagree about the URL. The exact flag spelling of `claude mcp add` and the exact Cursor configuration key are **not verified** in this spec; P-4's task is to paste each one into the real client and fix the template until it works, which is also its "done when": the snippets work as pasted.

The copy button uses `navigator.clipboard.writeText` with the snippet also present as selectable text, so a browser that blocks the clipboard still lets a visitor copy by hand.

## 5. How this is verified

| Claim | How |
|---|---|
| Claude Code connects to a preview deployment and calls each tool | By hand, once F-6 and a preview exist. The call list and its output go in the session log. P-1's "done when". |
| The MCP server exposes no contact tool | `tests/unit/mcp-tools.test.ts` asserts `contact_dispatch` is absent from `mcpTools` and that every entry's name is in the read-only list. |
| `serverInfo.version` is the package version | the same suite asserts it equals `package.json`'s `version` and matches `^\d+\.\d+\.\d+` — a URI would fail. |
| Both halves of the negotiation carry `Vary: Accept` | `tests/e2e/markdown.spec.ts` asserts the header on the Markdown response **and** on `/`'s HTML response. |
| MCP tool output carries the sample flag | the same suite, asserting the serialised text contains `"sample": true` for a sample item. |
| `curl -H "Accept: text/markdown"` gets Markdown and a browser gets HTML | `tests/e2e/markdown.spec.ts` makes both requests against the built app and asserts the content type, the `Vary: Accept` header and the first heading of each body. P-2's "done when". |
| Both responses are cacheable | the same test asserts the `Cache-Control` header on the Markdown response and that `/` is prerendered in the build output. |
| `/llms.txt` is stable across builds | `tests/unit/llms-txt.test.ts` compares the generated text with a committed snapshot; a content change updates the snapshot in the same pull request. |
| `/resume` reads well with JavaScript disabled | `tests/e2e/resume.spec.ts` with `javaScriptEnabled: false`: the headings, every content section, and no empty section. P-3's "done when". |
| A link preview shows the image | By hand against a preview deployment, with the preview recorded in the session log; `tests/e2e/og.spec.ts` asserts the route returns an image of the right size. |
| The MCP panel lists exactly the served tools | `tests/e2e/mcp-panel.spec.ts` compares the panel's tool names with `mcpTools`. |
| The snippets work as pasted | By hand in Claude Code and in Cursor. Until then the templates are marked not verified above. P-4's "done when". |
