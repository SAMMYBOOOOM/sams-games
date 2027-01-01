// A small local web server for trying the built site: node scripts/serve.mjs FOLDER [PORT]
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { pathToFileURL } from "node:url";

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".webp": "image/webp", ".json": "application/json", ".mp3": "audio/mpeg", ".txt": "text/plain; charset=utf-8" };

// "answer" can deal with a request first, and returns false to leave it to the files.
export function serve(root, port = 0, answer = () => false) {
  const server = http.createServer(async (req, res) => {
    if (answer(req, res)) return;
    let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (path.endsWith("/")) path += "index.html";
    try {
      const body = await readFile(join(root, normalize(path)));
      res.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" }).end(body);
    } catch {
      res.writeHead(404).end("Not found");
    }
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve({ base: `http://127.0.0.1:${server.address().port}`, server })));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { base } = await serve(process.argv[2] ?? ".", Number(process.argv[3] ?? 8000));
  console.log(`Serving at ${base}`);
}
