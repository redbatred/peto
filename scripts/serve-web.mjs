// Minimal static server for the exported Expo web build (dist/).
// SPA-aware: unknown non-asset routes fall back to index.html.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT) || 8090;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2',
};

const send = (res, code, body, type) => {
  res.writeHead(code, { 'Content-Type': type || 'text/plain' });
  res.end(body);
};

http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let filePath = path.join(DIST, urlPath);
  if (urlPath === '/' || urlPath.endsWith('/')) filePath = path.join(DIST, 'index.html');

  fs.readFile(filePath, (err, data) => {
    if (!err) return send(res, 200, data, TYPES[path.extname(filePath)] || 'application/octet-stream');
    // SPA fallback for client-side routes (no file extension).
    if (!path.extname(filePath)) {
      return fs.readFile(path.join(DIST, 'index.html'), (e2, html) =>
        e2 ? send(res, 404, 'Not found') : send(res, 200, html, TYPES['.html']));
    }
    send(res, 404, 'Not found');
  });
}).listen(PORT, () => console.log(`Static web build on http://localhost:${PORT}`));
