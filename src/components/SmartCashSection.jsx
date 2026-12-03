import React from 'react';
import { Zap, Check, X, ArrowUpRight } from 'lucide-react';

export default function SmartCashSection({ smartCashBoard = [], smartCashAlerts = [], onInspectMatch }) {
  const topBoard = smartCashBoard.slice(0, 6);

  return (
    <section className="th-glass-panel th-panel-amber p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Zap className="h-4 w-4 text-amber-400" />
            <h2 className="font-display text-lg font-bold tracking-tight text-white">
              SMART CASH · 4/4 AUTONOMOUS SYNDICATE STEAM MONITOR
            </h2>
            <span
              className={`rounded-full px-3 py-0.5 font-mono text-xs font-bold border ${
                smartCashAlerts.length > 0
                  ? 'bg-amber-500/20 text-amber-200 border-amber-400/50 animate-pulse'
                  : 'bg-slate-900 text-slate-300 border-slate-700'
              }`}
            >
              {smartCashAlerts.length} LIVE 4/4 TRIGGERS
            </span>
          </div>
          <p className="mt-1.5 text-sm text-slate-300">
            Scans 4 simultaneous signals every 30s: 5–20m Plunge (≥3%) · System Liquidity · Pre-KO/XI Window · Lock Jump above Bottom Cap.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {topBoard.map((item) => (
          <div
            key={item.matchId}
            className={`th-card p-4 ${
              item.isSmartCash4of4 ? 'border-amber-400/60 bg-amber-500/10' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-300">
                {item.leagueFlag} {item.leagueShort} ·{' '}
                <span className="font-mono text-slate-400">{item.kickoffLabel}</span>
              </span>
              <span
                className={`rounded-md px-2.5 py-0.5 font-mono text-[11px] font-extrabold ${
                  item.isSmartCash4of4
                    ? 'bg-amber-400 text-slate-950'
                    : item.score >= 3
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                      : 'bg-slate-800/90 text-slate-300 border border-slate-700'
                }`}
              >
                {item.score}/4 {item.isSmartCash4of4 ? 'SMART CASH' : 'SIGNALS'}
              </span>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-2">
              <div className="font-display text-base font-bold text-white">
                {item.homeTeam} <span className="font-normal text-slate-500">vs</span> {item.awayTeam}
              </div>
              <button
                type="button"
                onClick={() => onInspectMatch?.(item.matchId)}
                className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:border-amber-400/50 hover:text-amber-300 transition cursor-pointer"
                title="Open 21E Audit"
              >
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/75 px-3 py-2 font-mono text-xs">
              <span className="font-bold text-emerald-300">
                {item.market} @{item.pickOdd.toFixed(2)}
              </span>
              <span className="text-amber-300">
                Plunge -{item.velocity20mPct}% · EV {item.evPct > 0 ? '+' : ''}
                {item.evPct}%
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              {Object.values(item.signals).map((sig, i) => (
                <div
                  key={i}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 border ${
                    sig.passed
                      ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200 font-semibold'
                      : 'border-slate-800 bg-slate-950/60 text-slate-400'
                  }`}
                >
                  {sig.passed ? <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" /> : <X className="h-3.5 w-3.5 text-slate-500 shrink-0" />}
                  <span className="truncate">{sig.label}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
