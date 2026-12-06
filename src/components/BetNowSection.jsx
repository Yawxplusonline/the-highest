import React, { useState } from 'react';
import { CheckCircle2, Copy, ShieldCheck, ArrowUpRight, Lock } from 'lucide-react';

export default function BetNowSection({
  betNow = [],
  evMode = 'TIERED',
  onChangeEvMode,
  onInspectMatch,
}) {
  const [copiedId, setCopiedId] = useState(null);

  const copyPlay = (play) => {
    const text = [
      `THE HIGHEST — GREEN-LIGHT PLAY (${evMode === 'STRICT_5' ? 'Strict +5% EV' : 'Tiered EV'})`,
      `${play.leagueFlag} ${play.leagueName} | ${play.homeTeam} vs ${play.awayTeam}`,
      `Pick: ${play.market} @ ${play.odd.toFixed(2)} (Fair ${play.fairOdd.toFixed(2)} · Model ${play.modelProbPct}% · EV +${play.evPct}%)`,
      `Quarter-Kelly Rating: ${play.quarterKellyPct}u`,
      `Path: ${play.footballComPath}`,
    ].join('\n');
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(play.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const copyFullSlip = () => {
    if (!betNow.length) return;
    const lines = betNow.map(
      (p, i) =>
        `${i + 1}. ${p.homeTeam} vs ${p.awayTeam} — ${p.market} @ ${p.odd.toFixed(2)} | EV +${p.evPct}% | ${p.quarterKellyPct}u`
    );
    const slip = `THE HIGHEST · GREEN-LIGHT SLIP (${betNow.length} PLAYS)\n${lines.join('\n')}`;
    navigator.clipboard?.writeText(slip).catch(() => {});
    setCopiedId('ALL');
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <section className="th-glass-panel th-panel-emerald p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" />
            <h2 className="font-display text-lg font-bold tracking-tight text-white">
              Bet Now — Football.com Green-Light Execution Deck
            </h2>
            <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-0.5 font-mono text-xs font-bold text-emerald-300">
              {betNow.length} GREEN-LIGHT
            </span>
          </div>
          <p className="mt-1.5 text-sm text-slate-300">
            Peak-Filtered Autonomous Queue · Requires 6/6 PASS, 0 Team Fails, ≤1 Match Fail, SUPREME DAILY_LOCK (4–5/5 UNANIMOUS, Model ≥74%) or Armed Live 0–0 HT Pivot (≥75%), Entropy &lt;96%, 0 Warnings, Margin ≤108.5%, and Odds 1.20–1.28 (1X/X2 1.21–1.26 · 2H O0.5 @ 1.28).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Zero-input EV Mode Toggle */}
          <div className="inline-flex rounded-xl border border-slate-700/80 bg-slate-950/90 p-1 text-xs">
            <button
              type="button"
              onClick={() => onChangeEvMode('TIERED')}
              className={`rounded-lg px-3.5 py-2 font-bold transition cursor-pointer ${
                evMode === 'TIERED'
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Tiered EV (+2%+)
            </button>
            <button
              type="button"
              onClick={() => onChangeEvMode('STRICT_5')}
              className={`rounded-lg px-3.5 py-2 font-bold transition cursor-pointer ${
                evMode === 'STRICT_5'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Strict +5% EV (1.05×)
            </button>
          </div>

          {betNow.length > 0 && (
            <button
              type="button"
              onClick={copyFullSlip}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3.5 py-2.5 text-xs font-bold text-emerald-100 hover:bg-emerald-500/30 transition cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              {copiedId === 'ALL' ? 'Slip Copied!' : 'Copy Bet Slip'}
            </button>
          )}
        </div>
      </div>

      {betNow.length === 0 ? (
        <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-slate-800/90 bg-slate-950/55 px-6 py-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-500/10">
            <ShieldCheck className="h-6 w-6 text-amber-300" />
          </div>
          <p className="mt-3 font-display text-base font-bold text-white">
            Zero-Mistake Gate Holding Fire ({evMode === 'STRICT_5' ? 'Strict +5% EV Mode' : 'Tiered EV Mode'})
          </p>
          <p className="mt-1.5 max-w-xl text-sm text-slate-300">
            No fixture currently clears all 6 institutional gates simultaneously. The 30-second autonomous sniper is tracking every line move below.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {betNow.map((play) => (
            <div
              key={play.id}
              className="th-card flex flex-col justify-between border-emerald-500/35 p-4.5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                    <span>{play.leagueFlag}</span>
                    <span>{play.leagueShort}</span>
                    <span className="text-slate-600">•</span>
                    <span className="font-mono text-slate-400">{play.kickoffLabel}</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {play.isSmartCash4of4 && (
                      <span className="rounded-md bg-amber-400 px-2 py-0.5 font-mono text-[10px] font-extrabold text-slate-950">
                        4/4 SMART CASH
                      </span>
                    )}
                    {play.tier === 'SUPREME LOCK' && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-violet-400/40 bg-violet-500/20 px-2 py-0.5 text-[10px] font-bold text-violet-200">
                        <Lock className="h-2.5 w-2.5" /> SUPREME
                      </span>
                    )}
                    <span className="rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                      6/6 PASS
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 font-display text-base font-bold text-white">
                  {play.homeTeam} <span className="font-normal text-slate-500">vs</span> {play.awayTeam}
                </div>

                <div className="mt-3 flex items-center justify-between rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2.5">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300/80">
                      {play.strategy.replace(/_/g, ' ')}
                    </div>
                    <div className="font-display text-base font-bold text-emerald-100">{play.market}</div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-lg font-extrabold text-white">@{play.odd.toFixed(2)}</div>
                    <div className="text-[11px] text-emerald-300">Fair {play.fairOdd.toFixed(2)}</div>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 text-center font-mono text-xs">
                  <div className="th-metric-box">
                    <div className="text-[10px] text-slate-400">Model</div>
                    <div className="mt-0.5 text-sm font-bold text-cyan-300">{play.modelProbPct}%</div>
                  </div>
                  <div className="th-metric-box">
                    <div className="text-[10px] text-slate-400">Shin EV</div>
                    <div className="mt-0.5 text-sm font-bold text-emerald-400">+{play.evPct}%</div>
                  </div>
                  <div className="th-metric-box">
                    <div className="text-[10px] text-slate-400">Q-Kelly</div>
                    <div className="mt-0.5 text-sm font-bold text-amber-300">
                      {play.quarterKellyPct}%
                    </div>
                  </div>
                </div>

                {/* Stacked Confirmation Signals Strip */}
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                  <span className="rounded border border-emerald-500/30 bg-emerald-950/30 px-1.5 py-0.5 text-emerald-300">
                    TF {play.teamFailCount ?? 0} · MF {play.matchFailCount ?? 0}/1
                  </span>
                  {play.strategy === 'CORE_21E' && (
                    <span className="rounded border border-indigo-400/35 bg-indigo-500/15 px-1.5 py-0.5 text-indigo-200">
                      DAILY LOCK {play.votesForPick ?? 4}/5
                    </span>
                  )}
                  <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-slate-300">
                    Entropy {play.entropyPct ?? '—'}%
                  </span>
                  <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-slate-300">
                    Vig {play.overroundPct ?? '—'}% · 0 Warn
                  </span>
                  {play.liveShotsLabel && (
                    <span className="rounded border border-cyan-500/30 bg-cyan-950/30 px-1.5 py-0.5 text-cyan-200">
                      {play.liveShotsLabel} · 0 Red
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-2 text-[11px] text-slate-300">
                  <span className="truncate">{play.footballComPath}</span>
                  {play.footballComUrl && (
                    <a
                      href={play.footballComUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 font-bold text-emerald-300 hover:text-emerald-200 underline"
                    >
                      Open ↗
                    </a>
                  )}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
                <button
                  type="button"
                  onClick={() => copyPlay(play)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800 transition cursor-pointer"
                >
                  {copiedId === play.id ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onInspectMatch?.(play.matchId)}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 transition cursor-pointer"
                >
                  21E Audit <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
