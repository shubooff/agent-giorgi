// Serves the pinned canvas (design/source/canvas) on 127.0.0.1 for the design suite: the boards,
// their stylesheets, and the fonts under /_blob/. Read-only, no directory listing, nothing outside
// the canvas folder. `node tests/design/serve-boards.mjs <port>`.
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import process from "node:process";

const root = resolve(import.meta.dirname, "../../design/source/canvas");
const port = Number(process.argv[2] ?? process.env.DESIGN_BOARDS_PORT ?? 4173);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
};

createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url ?? "/", "http://x").pathname);
  const file = normalize(join(root, path));
  if (!file.startsWith(root + sep)) {
    response.writeHead(403).end();
    return;
  }
  let size;
  try {
    const stat = statSync(file);
    if (!stat.isFile()) throw new Error("not a file");
    size = stat.size;
  } catch {
    response.writeHead(404).end();
    return;
  }
  // The fonts under /_blob/ have no extension; the boards load them with @font-face.
  const type =
    TYPES[extname(file)] ??
    (path.startsWith("/_blob/") ? "font/woff2" : "application/octet-stream");
  response.writeHead(200, { "content-type": type, "content-length": size });
  createReadStream(file).pipe(response);
}).listen(port, "127.0.0.1", () => {
  console.log(`boards on http://127.0.0.1:${port}`);
});
