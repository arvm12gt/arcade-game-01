// Emberkeeper — a tiny static server for playing the game locally.
//
// Serves game/ at http://localhost:8080 so the game can be played in a
// desktop browser exactly as the grader's static host would serve it:
// no build step, no network requests, every file under game/.
//
// Usage: node serve.ts
// (Port: SERVE_PORT, default 8080.)

import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(resolve(fileURLToPath(new URL('.', import.meta.url))), 'game');
const port = Number(process.env.SERVE_PORT || 8080);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const server = createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const path = url === '/' ? '/index.html' : url;
  const file = join(root, path);
  // Never serve outside game/.
  if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found\n');
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});

server.listen(port, () => {
  console.log(`emberkeeper: playing at http://localhost:${port}/`);
  console.log(`emberkeeper: screenshots at http://localhost:${port}/?shot=play&seed=5&ff=102`);
});
