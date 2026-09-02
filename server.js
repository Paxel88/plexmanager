// ============================================================
//  PlexManager — Servidor LOCAL (desarrollo / uso sin internet)
//  Ejecutar: node server.js   →   http://localhost:3000
//  Usa el mismo codigo de almacenamiento que la version de Vercel:
//  sin variables de entorno guarda en datos.json.
// ============================================================

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readData, writeData, usingRedis } from './api/_storage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const PASSWORD = process.env.APP_PASSWORD || '';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function authorized(req) {
  if (!PASSWORD) return true;
  return req.headers['x-app-password'] === PASSWORD;
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-app-password');

  const url = req.url.split('?')[0];

  if (req.method === 'OPTIONS') {
    res.writeHead(204).end();
    return;
  }

  if (url === '/api/data') {
    if (!authorized(req)) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'No autorizado' }));
      return;
    }
    try {
      if (req.method === 'GET') {
        const data = await readData();
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store, no-cache, must-revalidate', 'X-PlexManager-Storage': usingRedis ? 'redis' : 'file-local' });
        res.end(JSON.stringify(data));
        return;
      }
      if (req.method === 'POST') {
        let body = '';
        for await (const chunk of req) body += chunk;
        await writeData(JSON.parse(body));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, storage: usingRedis ? 'redis' : 'file' }));
        return;
      }
      res.writeHead(405).end();
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: String(err.message || err) }));
    }
    return;
  }

  // Estaticos desde public/
  const rel = url === '/' ? '/index.html' : url;
  const filePath = path.join(PUBLIC_DIR, path.normalize(rel).replace(/^(\.\.[/\\])+/, ''));
  if (filePath.startsWith(PUBLIC_DIR) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  res.writeHead(404).end('Not found');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('');
  console.log('  ╔══════════════════════════════════════════╗');
  console.log('  ║        PlexManager — Servidor OK         ║');
  console.log('  ╠══════════════════════════════════════════╣');
  console.log(`  ║  → http://localhost:${PORT}                  ║`);
  console.log(`  ║  Almacenamiento: ${usingRedis ? 'Redis (nube) ' : 'datos.json   '}           ║`);
  console.log('  ║  Cierra esta ventana para parar.         ║');
  console.log('  ╚══════════════════════════════════════════╝');
  console.log('');
});
