// Zero-dependency static file server with SPA fallback for the Ibtekar Platform.
// Serves the prebuilt Vite/React bundle in ./dist on PORT (default 3000).
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const DIST_DIR = resolve(__dirname, "dist");
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js":   "application/javascript; charset=utf-8",
  ".mjs":  "application/javascript; charset=utf-8",
  ".css":  "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg":  "image/svg+xml",
  ".png":  "image/png",
  ".jpg":  "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif":  "image/gif",
  ".webp": "image/webp",
  ".ico":  "image/x-icon",
  ".woff": "font/woff",
  ".woff2":"font/woff2",
  ".ttf":  "font/ttf",
  ".txt":  "text/plain; charset=utf-8",
  ".xml":  "application/xml; charset=utf-8",
  ".map":  "application/json; charset=utf-8",
};

async function tryFile(p) {
  try {
    const s = await stat(p);
    if (s.isFile()) return s;
  } catch { /* ignore */ }
  return null;
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    let pathname = decodeURIComponent(url.pathname);
    // prevent path traversal
    pathname = normalize(pathname).replace(/^([/\\])+/, "/");
    if (pathname.includes("..")) {
      res.writeHead(400); res.end("Bad request"); return;
    }

    let filePath = join(DIST_DIR, pathname);
    let s = await tryFile(filePath);

    // serve index.html for "/"
    if (!s && (pathname === "/" || pathname.endsWith("/"))) {
      filePath = join(DIST_DIR, "index.html");
      s = await tryFile(filePath);
    }

    // SPA fallback: any path with no extension that doesn't match a file -> index.html
    if (!s && !extname(pathname)) {
      filePath = join(DIST_DIR, "index.html");
      s = await tryFile(filePath);
    }

    if (!s) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }

    const ext = extname(filePath).toLowerCase();
    const type = MIME[ext] || "application/octet-stream";
    const data = await readFile(filePath);

    const headers = {
      "Content-Type": type,
      "Content-Length": data.length,
      "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=31536000, immutable",
      "Access-Control-Allow-Origin": "*",
    };
    res.writeHead(200, headers);
    res.end(data);
  } catch (err) {
    console.error("server error:", err);
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Internal Server Error");
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[ibtekar] serving ${DIST_DIR}`);
  console.log(`[ibtekar] listening on http://${HOST}:${PORT}`);
});
