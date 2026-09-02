// ============================================================
//  Capa de almacenamiento
//  - En Vercel: usa Upstash Redis (REST) via variables de entorno.
//  - En local:  usa el fichero datos.json de siempre.
//  No requiere instalar dependencias: solo fetch nativo.
// ============================================================

import fs from 'node:fs';
import path from 'node:path';

const KEY = process.env.STORAGE_KEY || 'plexmanager:data';

// La integracion de Upstash/Vercel inyecta uno u otro par de nombres.
const REST_URL =
  process.env.KV_REST_API_URL ||
  process.env.UPSTASH_REDIS_REST_URL ||
  '';
const REST_TOKEN =
  process.env.KV_REST_API_TOKEN ||
  process.env.UPSTASH_REDIS_REST_TOKEN ||
  '';

export const usingRedis = Boolean(REST_URL && REST_TOKEN);
export const runningOnVercel = Boolean(process.env.VERCEL);

const EMPTY = { users: [], payments: [] };

function normalize(data) {
  const out = data && typeof data === 'object' ? data : {};
  if (!Array.isArray(out.users)) out.users = [];
  if (!Array.isArray(out.payments)) out.payments = [];
  return out;
}

// ── Upstash Redis REST ──────────────────────────────────────
async function redisCommand(command) {
  const res = await fetch(REST_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${REST_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
    cache: 'no-store',
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Upstash ${res.status}: ${text.slice(0, 200)}`);
  }
  const json = await res.json();
  if (json.error) throw new Error(`Upstash: ${json.error}`);
  return json.result;
}

// ── Fichero local (desarrollo) ──────────────────────────────
const LOCAL_FILE = path.join(process.cwd(), 'datos.json');

function readLocal() {
  try {
    return normalize(JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8')));
  } catch {
    return normalize(null);
  }
}

function writeLocal(data) {
  fs.writeFileSync(LOCAL_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// ── API publica ─────────────────────────────────────────────
export async function readData() {
  if (usingRedis) {
    const raw = await redisCommand(['GET', KEY]);
    if (raw == null) return normalize(null);
    try {
      return normalize(typeof raw === 'string' ? JSON.parse(raw) : raw);
    } catch {
      return normalize(null);
    }
  }
  if (runningOnVercel) {
    throw new Error('Almacenamiento no configurado: conecta Upstash Redis y vuelve a desplegar. Vercel no conserva datos en disco.');
  }
  return readLocal();
}

export async function writeData(data) {
  const clean = normalize(data);
  if (usingRedis) {
    await redisCommand(['SET', KEY, JSON.stringify(clean)]);
  } else if (runningOnVercel) {
    throw new Error('No se puede guardar: falta Upstash Redis. Configura KV_REST_API_URL y KV_REST_API_TOKEN en Vercel.');
  } else {
    const tmp = `${LOCAL_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(clean, null, 2), 'utf8');
    fs.renameSync(tmp, LOCAL_FILE);
  }
  return clean;
}

export { EMPTY };
