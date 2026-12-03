/**
 * THE HIGHEST — Vercel Scheduled Background Sync Endpoint (/api/cron/sync)
 * Runs autonomously via vercel.json crons every 5 minutes to maintain:
 *  - Closing Line Value (CLV) odds snapshotting
 *  - 48-Tick odds velocity ring buffer persistence
 *  - 00:00 UTC rollover & Official-FT automatic grading
 */

import { runLiveSync } from '../../server/realtime.js';

export default async function handler(req, res) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && req.headers.authorization !== `Bearer ${cronSecret}`) {
    return res.status(401).json({ error: 'Unauthorized cron invocation' });
  }

  try {
    const snap = await runLiveSync({ force: true });
    res.status(200).json({
      ok: true,
      generatedAt: snap.generatedAt,
      todayIso: snap.todayIso,
      telemetryMode: snap.telemetryMode,
      totalMatches: snap.totalMatches,
      betNowCount: snap.intelligence.TIERED.betNow.length,
      autoBankroll: snap.autoBankroll,
      ledgerSettled: snap.ledger.settledCount,
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || 'Cron sync failed' });
  }
}
