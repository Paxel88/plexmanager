// ============================================================
//  /api/data  — Funcion serverless de Vercel
//  GET  -> devuelve { users, payments }
//  POST -> guarda   { users, payments }
//
//  Usa solo la API estandar de Node (writeHead/end) para que
//  funcione igual en Vercel y en el servidor local.
// ============================================================

import { readData, writeData, usingRedis } from './_storage.js';

const PASSWORD = process.env.APP_PASSWORD || '';

function send(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

function authorized(req) {
  if (!PASSWORD) return true; // sin contrasena configurada = abierto
  return req.headers['x-app-password'] === PASSWORD;
}

async function readBody(req) {
  // Vercel ya parsea el JSON en req.body cuando el Content-Type es json.
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body.length) return JSON.parse(req.body);

  let raw = '';
  for await (const chunk of req) raw += chunk;
  if (!raw) throw new Error('Cuerpo vacio');
  return JSON.parse(raw);
}

function responseHeaders(res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('X-PlexManager-Storage', usingRedis ? 'redis' : 'file-local');
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-app-password');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (!authorized(req)) return send(res, 401, { error: 'No autorizado' });

  try {
    if (req.method === 'GET') {
      responseHeaders(res);
      return send(res, 200, await readData());
    }

    if (req.method === 'POST') {
      const parsed = await readBody(req);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return send(res, 400, { error: 'JSON invalido' });
      }
      await writeData(parsed);
      responseHeaders(res);
      return send(res, 200, { ok: true, storage: usingRedis ? 'redis' : 'file' });
    }

    return send(res, 405, { error: 'Metodo no permitido' });
  } catch (err) {
    console.error('[api/data]', err);
    return send(res, 500, { error: String(err.message || err) });
  }
}
