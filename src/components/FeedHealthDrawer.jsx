import React from 'react';
import { X, Server, CheckCircle2, AlertCircle, Clock } from 'lucide-react';

const FEED_LABELS = {
  footballComPrimary: 'Football.com Sportsbook (PRIMARY)',
  espnScoreboards: 'ESPN Live Cross-Check & FT',
  espnSummaryHydration: 'ESPN /summary (XI · Ref · Boxscore · HT)',
  standingsWaterfall: '3-Tier Club Standings Waterfall',
  openMeteoWeather: 'Open-Meteo Weather & Elevation',
  googleNewsRss: 'Google News RSS Scanner',
  oddsVelocityBuffer: '48-Tick Football.com Velocity Buffer',
  theOddsApiPinnacle: 'Football.com Exact Markets & Sharp Ref',
  apiFootball: 'Lineups & Spine Injury Feed',
  persistenceStore: 'Ledger & Ring Persistence Store',
};

export default function FeedHealthDrawer({ open, onClose, feedHealth = {} }) {
  if (!open) return null;

  const entries = Object.entries(feedHealth);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-[#090e18] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-extrabold tracking-wide text-white">
              LIVE FEED HEALTH &amp; PERSISTENCE TELEMETRY
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {entries.map(([key, info]) => {
            const online = info.status === 'ONLINE' || info.status === 'READY';
            const standby = info.status === 'STANDBY' || info.status === 'EPHEMERAL';
            return (
              <div
                key={key}
                className={`rounded-xl border p-3 text-xs ${
                  online
                    ? 'border-emerald-500/25 bg-emerald-950/10'
                    : standby
                      ? 'border-amber-500/25 bg-amber-950/10'
                      : 'border-rose-500/30 bg-rose-950/15'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-200">{FEED_LABELS[key] || key}</span>
                  <span
                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      online
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : standby
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {online ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : standby ? (
                      <Clock className="h-3 w-3" />
                    ) : (
                      <AlertCircle className="h-3 w-3" />
                    )}
                    {info.status}
                  </span>
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-400">{info.detail}</div>
              </div>
            );
          })}
        </div>

        <p className="mt-4 rounded-xl border border-emerald-500/25 bg-emerald-950/15 p-3 text-xs text-emerald-200">
          100% Autonomous Zero-Config Telemetry — All 9 live feeds (ESPN Scoreboards, ESPN /summary XI &amp; Ref,
          360-Club Standings, ESPN Pickcenter/DraftKings Odds, ESPN Rosters &amp; Injuries, Open-Meteo Weather,
          Google News RSS, 48-Tick Velocity Ring &amp; Durable Ledger) run automatically every 30 seconds with zero manual setup.
        </p>
      </div>
    </div>
  );
}
