import React from 'react';
import { Timer, Target, Flame, ArrowUpRight, ShieldCheck, AlertTriangle } from 'lucide-react';

export default function StrategyTerminals({
  slowStartPlays = [],
  stepDownPlays = [],
  secondHalfPlays = [],
  onInspectMatch,
}) {
  return (
    <div className="space-y-6">
      {/* Terminal 1: 5-Min & 10-Min Slow-Start Interval Terminal */}
      <section className="th-glass-panel th-panel-cyan p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 text-cyan-400" />
            <h2 className="text-base font-extrabold text-white">
              5-MIN &amp; 10-MIN SLOW-START INTERVAL TERMINAL
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-400">
            Slow-start leagues only · o1 ≥ 1.40 · Non-cup · 00:00–04:59 U0.5 &amp; 00:00–09:59 Draw (X)
          </span>
        </div>

        {slowStartPlays.length === 0 ? (
          <p className="mt-4 text-xs text-slate-400">No slow-start eligible fixtures active right now.</p>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {slowStartPlays.map(({ match, play10m, play5m }) => (
              <div key={match.id} className="rounded-xl border border-slate-800 bg-[#0f1726] p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">
                    {match.leagueFlag} {match.leagueShort} · {match.kickoffLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => onInspectMatch?.(match.id)}
                    className="text-cyan-400 hover:text-cyan-300"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-1.5 text-sm font-bold text-white">
                  {match.homeTeam} vs {match.awayTeam}
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2 font-mono">
                  <div className={`rounded-lg border p-2 ${play10m.passedAll6 ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-slate-800 bg-slate-900/70'}`}>
                    <div className="text-[10px] text-slate-400">10-Min Draw (X)</div>
                    <div className="text-sm font-extrabold text-white">@{play10m.odd.toFixed(2)}</div>
                    <div className="text-[10px] text-cyan-300">
                      P {play10m.modelProbPct}% · EV {play10m.evPct > 0 ? '+' : ''}{play10m.evPct}%
                    </div>
                  </div>
                  <div className={`rounded-lg border p-2 ${play5m.passedAll6 ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-slate-800 bg-slate-900/70'}`}>
                    <div className="text-[10px] text-slate-400">5-Min Under 0.5</div>
                    <div className="text-sm font-extrabold text-white">@{play5m.odd.toFixed(2)}</div>
                    <div className="text-[10px] text-cyan-300">
                      P {play5m.modelProbPct}% · EV {play5m.evPct > 0 ? '+' : ''}{play5m.evPct}%
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Terminal 2: Goal-Safety Step-Down & Universal 0-0 HT Pivot */}
      <section className="th-glass-panel th-panel-emerald p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-emerald-400" />
            <h2 className="text-base font-extrabold text-white">
              GOAL-SAFETY STEP-DOWN &amp; UNIVERSAL 0–0 HT PIVOT
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-400">
            Tier 1 Ex-O2.5 → O1.5 · Tier 2 Ex-O1.5 → Live 20&apos;-30&apos; O0.5 (≥1.20) · Universal 0–0 HT → 2H O0.5 (@ 1.20–1.28)
          </span>
        </div>

        {stepDownPlays.length === 0 ? (
          <p className="mt-4 text-xs text-slate-400">No Step-Down or High-xG 0-0 HT Pivot matches active.</p>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {stepDownPlays.map(({ match, gate, badge, combinedXg, lowBlockShield, isLiveTriggerArmed }) => (
              <div key={match.id} className="rounded-xl border border-slate-800 bg-[#0f1726] p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-500/30">
                    {badge}
                  </span>
                  <span className="font-mono text-[11px] text-cyan-300">Σ xG {combinedXg}</span>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div className="text-sm font-bold text-white">
                    {match.homeTeam} vs {match.awayTeam}
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectMatch?.(match.id)}
                    className="text-cyan-400 hover:text-cyan-300"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between rounded-lg bg-slate-900/80 px-2.5 py-2 font-mono">
                  <span className="font-bold text-slate-200">{gate.market}</span>
                  <span className="text-emerald-300 font-extrabold">@{gate.odd.toFixed(2)} (P {gate.modelProbPct}%)</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px]">
                  {gate.passedAll6 ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                      <ShieldCheck className="h-3 w-3" /> Green-Light Active (EV +{gate.evPct}%)
                    </span>
                  ) : (
                    <span className="text-amber-300">
                      Sniper Watch · Target ≥ {gate.targetSniperOdd.toFixed(2)}
                    </span>
                  )}
                  {lowBlockShield && (
                    <span className="inline-flex items-center gap-1 text-amber-400">
                      <AlertTriangle className="h-3 w-3" /> Check Low-Block Shield
                    </span>
                  )}
                  {isLiveTriggerArmed && (
                    <span className="rounded bg-rose-500/20 px-1.5 py-0.5 font-bold text-rose-300 animate-pulse">
                      LIVE 0-0 TRIGGER ARMED
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Terminal 3: 2nd-Half Highest Scoring Terminal (2H > 1H & 0-0 HT Pivot) */}
      <section className="th-glass-panel th-panel-amber p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-amber-400" />
            <h2 className="text-base font-extrabold text-white">
              2ND-HALF HIGHEST SCORING TERMINAL (2H &gt; 1H · 11 ANCHOR CLUBS)
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-400">
            1H Ceiling λ1H &lt; 1.10 · 2H Floor O0.5 ≥ 80% · Exeter City Permanently Excluded
          </span>
        </div>

        {secondHalfPlays.length === 0 ? (
          <p className="mt-4 text-xs text-slate-400">No verified 2H &gt; 1H Anchor Club fixtures on the current slate.</p>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {secondHalfPlays.map(({ match, anchor, gate, passes1HCeiling, passes2HFloor, halfSplit }) => (
              <div key={match.id} className="rounded-xl border border-amber-500/25 bg-[#0f1726] p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300 border border-amber-500/30">
                    ANCHOR: {anchor.club.toUpperCase()} ({anchor.record})
                  </span>
                  <span className={`font-mono text-[10px] font-bold ${anchor.tieRisk === 'HIGH' ? 'text-rose-400' : 'text-emerald-400'}`}>
                    Tie Risk: {anchor.tieRisk}
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between">
                  <div className="text-sm font-bold text-white">
                    {match.homeTeam} vs {match.awayTeam}
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectMatch?.(match.id)}
                    className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300 font-bold"
                  >
                    Audit <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-2.5 grid grid-cols-4 gap-2 font-mono text-center">
                  <div className="rounded-lg bg-slate-900 p-1.5 border border-slate-800">
                    <div className="text-[10px] text-slate-400">λ1H</div>
                    <div className={`font-bold ${passes1HCeiling ? 'text-emerald-400' : 'text-amber-300'}`}>{halfSplit.lambda1H}</div>
                  </div>
                  <div className="rounded-lg bg-slate-900 p-1.5 border border-slate-800">
                    <div className="text-[10px] text-slate-400">λ2H</div>
                    <div className="font-bold text-cyan-300">{halfSplit.lambda2H}</div>
                  </div>
                  <div className="rounded-lg bg-slate-900 p-1.5 border border-slate-800">
                    <div className="text-[10px] text-slate-400">P(2H&gt;1H)</div>
                    <div className="font-bold text-amber-300">{halfSplit.p2hGt1hPct}%</div>
                  </div>
                  <div className="rounded-lg bg-slate-900 p-1.5 border border-slate-800">
                    <div className="text-[10px] text-slate-400">2H O0.5</div>
                    <div className={`font-bold ${passes2HFloor ? 'text-emerald-400' : 'text-slate-300'}`}>{halfSplit.p2hOver05Pct}%</div>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-300">
                  <span>{anchor.note}</span>
                  <span className="font-mono font-bold text-emerald-300">
                    @{gate.odd.toFixed(2)} (Fair {gate.fairOdd.toFixed(2)})
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
