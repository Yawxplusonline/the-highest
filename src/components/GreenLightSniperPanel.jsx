import React from 'react';
import { Crosshair, Flame, ShieldAlert, Clock, ArrowUpRight } from 'lucide-react';

function HeatmapCell({ value }) {
  let cls = 'bg-slate-950/75 text-slate-500 border-slate-800/70';
  if (value >= 12) cls = 'bg-emerald-500/40 text-emerald-50 border-emerald-400/60 font-extrabold shadow-[inset_0_0_12px_rgba(16,185,129,0.28)]';
  else if (value >= 8.5) cls = 'bg-emerald-500/25 text-emerald-100 border-emerald-500/40 font-bold';
  else if (value >= 5) cls = 'bg-cyan-500/20 text-cyan-100 border-cyan-500/35 font-semibold';
  else if (value >= 2) cls = 'bg-slate-800/80 text-slate-200 border-slate-700/70';

  return (
    <div className={`flex h-10 items-center justify-center rounded-lg border font-mono text-xs transition ${cls}`}>
      {value.toFixed(1)}%
    </div>
  );
}

export default function GreenLightSniperPanel({
  spotlightMatch,
  sniperWatchlist = [],
  onInspectMatch,
}) {
  const watchingCount = sniperWatchlist.filter((w) => w.status === 'WATCHING_30S').length;
  const blockedCount = sniperWatchlist.filter((w) => w.status === 'AUTO_BLOCKED').length;

  return (
    <section className="grid gap-6 lg:grid-cols-12">
      {/* #1 Highest-EV Match 5x5 Dixon-Coles Heatmap Spotlight */}
      <div className="th-glass-panel th-panel-cyan lg:col-span-5 p-6">
        <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-3.5">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-cyan-300" />
            <h3 className="font-display text-base font-bold tracking-tight text-white">
              #1 HIGHEST-EV · 5×5 HEATMAP
            </h3>
          </div>
          {spotlightMatch && (
            <button
              type="button"
              onClick={() => onInspectMatch?.(spotlightMatch.id)}
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 transition cursor-pointer"
            >
              Full Audit <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {!spotlightMatch ? (
          <div className="py-12 text-center text-sm text-slate-400">Awaiting live telemetry...</div>
        ) : (
          <div className="mt-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="text-xs font-medium text-slate-300">
                  {spotlightMatch.leagueFlag} {spotlightMatch.leagueName} ·{' '}
                  <span className="font-mono text-slate-400">{spotlightMatch.kickoffLabel}</span>
                </div>
                <div className="mt-1 font-display text-base font-bold text-white">
                  {spotlightMatch.homeTeam} <span className="font-normal text-slate-500">vs</span>{' '}
                  {spotlightMatch.awayTeam}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-1.5 text-right font-mono">
                <div className="text-xs font-extrabold text-emerald-300">
                  {spotlightMatch.coreTip.market} @{spotlightMatch.coreTip.pickOdd.toFixed(2)}
                </div>
                <div className="text-[11px] text-cyan-300">
                  λH {spotlightMatch.dixonColes.lambdaH} · λA {spotlightMatch.dixonColes.lambdaA}
                </div>
              </div>
            </div>

            {/* 5x5 Dixon-Coles Scoreline Matrix (0-0 to 4-4) */}
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-400">
                <span>Rows: {spotlightMatch.homeTeam} (0–4)</span>
                <span>Cols: {spotlightMatch.awayTeam} (0–4)</span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                <div className="flex h-7 items-center justify-center font-mono text-[11px] font-bold text-slate-500">
                  H\A
                </div>
                {[0, 1, 2, 3, 4].map((a) => (
                  <div key={a} className="flex h-7 items-center justify-center font-mono text-xs font-bold text-slate-300">
                    {a}
                  </div>
                ))}
                {spotlightMatch.dixonColes.heatmap5x5.map((row, h) => (
                  <React.Fragment key={h}>
                    <div className="flex h-10 items-center justify-center font-mono text-xs font-bold text-slate-300">
                      {h}
                    </div>
                    {row.map((val, a) => (
                      <HeatmapCell key={`${h}-${a}`} value={val} />
                    ))}
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Top 3 Exact Scores + Market Totals */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2.5 font-mono text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-slate-400">Top Scores:</span>
                {spotlightMatch.dixonColes.topScores.map((s) => (
                  <span key={s.score} className="rounded-md bg-cyan-500/15 px-2 py-0.5 font-bold text-cyan-200 border border-cyan-500/30">
                    {s.score} ({s.pct}%)
                  </span>
                ))}
              </div>
              <span className="text-slate-300">
                O1.5 <strong className="text-white">{(spotlightMatch.dixonColes.pO15 * 100).toFixed(0)}%</strong> · BTTS{' '}
                <strong className="text-white">{(spotlightMatch.dixonColes.pBTTS * 100).toFixed(0)}%</strong>
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Autonomous Odds Sniper Watchlist */}
      <div className="th-glass-panel th-panel-indigo lg:col-span-7 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3.5">
          <div className="flex items-center gap-2">
            <Crosshair className="h-4 w-4 text-amber-300" />
            <h3 className="font-display text-base font-bold tracking-tight text-white">
              AUTONOMOUS ODDS SNIPER WATCHLIST (30s TELEMETRY)
            </h3>
          </div>
          <div className="flex items-center gap-2 font-mono text-xs">
            <span className="rounded-md border border-amber-400/30 bg-amber-500/15 px-2 py-0.5 font-bold text-amber-200">
              {watchingCount} Watching
            </span>
            <span className="rounded-md border border-rose-400/30 bg-rose-500/15 px-2 py-0.5 font-bold text-rose-200">
              {blockedCount} Blocked
            </span>
          </div>
        </div>

        <div className="mt-4 max-h-[370px] space-y-2.5 overflow-y-auto pr-1">
          {sniperWatchlist.slice(0, 12).map((item) => (
            <div
              key={item.id}
              className="th-card flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {item.status === 'WATCHING_30S' ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-200">
                      <Clock className="h-3 w-3" /> Auto-Watching 30s
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md border border-rose-400/35 bg-rose-500/15 px-2 py-0.5 text-[11px] font-bold text-rose-200">
                      <ShieldAlert className="h-3 w-3" /> AUTO-BLOCKED
                    </span>
                  )}
                  <span className="text-xs font-medium text-slate-400">
                    {item.leagueFlag} {item.leagueShort}
                  </span>
                  <span className="font-display text-sm font-bold text-white">
                    {item.homeTeam} vs {item.awayTeam}
                  </span>
                </div>
                <div className="mt-1.5 text-xs text-slate-300">
                  <span className="font-semibold text-white">{item.market}</span>{' '}
                  <span className="font-mono font-bold text-cyan-300">@{item.odd.toFixed(2)}</span>
                  <span className="mx-2 text-slate-600">|</span>
                  <span className="text-rose-300">{item.blockedReasons.slice(0, 2).join(' · ')}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 font-mono">
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    {item.maxOddCap != null && item.odd > item.maxOddCap ? 'Cap Status' : 'Sniper Window'}
                  </div>
                  <div className={`text-sm font-extrabold ${item.maxOddCap != null && item.odd > item.maxOddCap ? 'text-rose-300' : 'text-amber-300'}`}>
                    {item.maxOddCap != null && item.odd > item.maxOddCap
                      ? `IGNORED (>${item.maxOddCap.toFixed(2)})`
                      : `${item.targetSniperOdd.toFixed(2)}–${(item.maxOddCap ?? 1.28).toFixed(2)}`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectMatch?.(item.matchId)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-cyan-300 hover:border-cyan-400/50 hover:bg-slate-800 transition cursor-pointer"
                >
                  21E →
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
