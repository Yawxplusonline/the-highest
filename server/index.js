/**
 * THE HIGHEST — Express 5 Real-Time Telemetry Server
 * - Server-Sent Events (/api/realtime/stream) pushing every 30s with 15s heartbeats
 * - REST Endpoints: /api/health, /api/realtime/snapshot, /api/realtime/sync, /api/ledger, /api/standings
 * - Serves built dist/ frontend in production mode
 */

import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';

// Automatically load .env if present (Node 20.12+ / 26 native loader)
try {
  if (fs.existsSync(path.resolve(process.cwd(), '.env'))) {
    process.loadEnvFile?.(path.resolve(process.cwd(), '.env'));
  }
} catch {
  // ignore malformed .env
}
import {
  SYSTEM_NAME,
  SYSTEM_VERSION,
  AUTO_REFRESH_MS,
  HEARTBEAT_MS,
} from '../shared/constants.js';
import { getLatestSnapshot, runLiveSync } from './realtime.js';
import { readLedgerAsync, summarizeLedger } from './ledger.js';
import { getAllSystemStandings } from './standings.js';
import { getProHooksStatus } from './signals.js';
import { getStoreBackendInfo } from './store.js';

const PORT = Number(process.env.PORT || 4000);
const app = express();

app.use(cors());
app.use(express.json());

const sseClients = new Set();

function broadcastSnapshot(snapshot) {
  const payload = `event: snapshot\ndata: ${JSON.stringify(snapshot)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    system: SYSTEM_NAME,
    version: SYSTEM_VERSION,
    mode: 'EXPRESS_SSE_LOCAL',
    sseClients: sseClients.size,
    proHooks: getProHooksStatus(),
    store: getStoreBackendInfo(),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/realtime/snapshot', async (req, res) => {
  try {
    const snapshot = await getLatestSnapshot(25000);
    res.json(snapshot);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Snapshot failed' });
  }
});

app.post('/api/realtime/sync', async (req, res) => {
  try {
    const snapshot = await runLiveSync({ force: true });
    broadcastSnapshot(snapshot);
    res.json(snapshot);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Sync failed' });
  }
});

app.get('/api/ledger', async (req, res) => {
  try {
    const ledger = await readLedgerAsync();
    res.json(summarizeLedger(ledger));
  } catch (err) {
    res.status(500).json({ error: err.message || 'Ledger read failed' });
  }
});

app.get('/api/standings', async (req, res) => {
  try {
    const data = await getAllSystemStandings();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Standings failed' });
  }
});

app.get('/api/realtime/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  sseClients.add(res);

  // Immediately push latest snapshot on connect
  try {
    const snapshot = await getLatestSnapshot(25000);
    res.write(`event: snapshot\ndata: ${JSON.stringify(snapshot)}\n\n`);
  } catch {
    res.write(`event: error\ndata: ${JSON.stringify({ message: 'Initial sync retrying...' })}\n\n`);
  }

  req.on('close', () => {
    sseClients.delete(res);
  });
});

// Serve built SPA in production
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Autonomous 30-second background telemetry loop
setInterval(async () => {
  try {
    const snapshot = await runLiveSync({ force: true });
    broadcastSnapshot(snapshot);
  } catch (err) {
    console.error('[THE HIGHEST] Autonomous 30s sync error:', err.message);
  }
}, AUTO_REFRESH_MS);

// 15-second SSE heartbeats
setInterval(() => {
  const hb = `event: heartbeat\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(hb);
    } catch {
      sseClients.delete(res);
    }
  }
}, HEARTBEAT_MS);

app.listen(PORT, () => {
  console.log(`[${SYSTEM_NAME}] Autonomous 21E x 5E Mission Machine running on http://localhost:${PORT}`);
  // Warm up initial telemetry cache immediately
  runLiveSync({ force: true })
    .then((snap) => console.log(`[${SYSTEM_NAME}] Initial sync ready: ${snap.totalMatches} system fixtures (${snap.telemetryMode}), ${snap.intelligence.TIERED.betNow.length} Bet Now plays`))
    .catch((err) => console.error(`[${SYSTEM_NAME}] Warmup error:`, err.message));
});
