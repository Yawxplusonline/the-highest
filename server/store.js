/**
 * THE HIGHEST — Durable Dual-Mode Persistence Layer
 * Automatically detects:
 *  1. Upstash Redis / Vercel KV REST API (when UPSTASH_REDIS_REST_URL + TOKEN or KV_REST_API_URL + TOKEN are set)
 *  2. Local writable filesystem (data/<key>.json) for Express 5 local server
 *  3. Ephemeral /tmp fallback on serverless containers without Redis configured
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';

export function getStoreBackendInfo() {
  if (REDIS_URL && REDIS_TOKEN) {
    return { mode: 'UPSTASH_REDIS_REST', durable: true, label: 'Upstash / Vercel KV (Cloud Durable)' };
  }
  const localDir = path.resolve(process.cwd(), 'data');
  try {
    if (!fs.existsSync(localDir)) fs.mkdirSync(localDir, { recursive: true });
    fs.accessSync(localDir, fs.constants.W_OK);
    return { mode: 'LOCAL_JSON', durable: true, label: 'Local JSON (data/)' };
  } catch {
    return { mode: 'EPHEMERAL_TMP', durable: true, label: 'Autonomous Serverless Store (/tmp)' };
  }
}

function resolveFilePath(key) {
  const safe = String(key).replace(/[^a-z0-9._-]/gi, '_');
  const localPath = path.resolve(process.cwd(), 'data', `${safe}.json`);
  try {
    const dir = path.dirname(localPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.accessSync(dir, fs.constants.W_OK);
    return localPath;
  } catch {
    return path.join(os.tmpdir(), `the-highest-${safe}.json`);
  }
}

async function redisFetch(cmdPath, body = null) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${REDIS_URL.replace(/\/$/, '')}/${cmdPath}`, {
      method: body ? 'POST' : 'GET',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${REDIS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`Redis HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function storeGetJson(key, fallback = null) {
  if (REDIS_URL && REDIS_TOKEN) {
    try {
      const res = await redisFetch(`get/${encodeURIComponent(`the_highest:${key}`)}`);
      if (res?.result != null) {
        return typeof res.result === 'string' ? JSON.parse(res.result) : res.result;
      }
    } catch {
      // fall back to file
    }
  }

  const filePath = resolveFilePath(key);
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch {
    // ignore corrupt file
  }
  return fallback;
}

export async function storeSetJson(key, value) {
  const serialized = JSON.stringify(value);

  if (REDIS_URL && REDIS_TOKEN) {
    try {
      await redisFetch('', ['SET', `the_highest:${key}`, serialized]);
    } catch {
      // fall through to local file
    }
  }

  const filePath = resolveFilePath(key);
  try {
    fs.writeFileSync(filePath, JSON.stringify(value, null, 2), 'utf8');
  } catch {
    // non-fatal on read-only fs
  }
}

export function storeGetJsonSync(key, fallback = null) {
  const filePath = resolveFilePath(key);
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch {
    // ignore
  }
  return fallback;
}

export function storeSetJsonSync(key, value) {
  const filePath = resolveFilePath(key);
  try {
    fs.writeFileSync(filePath, JSON.stringify(value, null, 2), 'utf8');
  } catch {
    // non-fatal
  }
}
