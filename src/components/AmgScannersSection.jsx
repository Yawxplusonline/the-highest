import React, { useState } from 'react';
import { Radio, TrendingDown, ShieldAlert, Award, BarChart3, ArrowUpRight } from 'lucide-react';

export default function AmgScannersSection({
  amgScanners = {},
  steamForensics = [],
  trapRadar = [],
  standings = {},
  onInspectMatch,
}) {
  const { liveGames = [], droppingOdds = [], handicapBets = [] } = amgScanners;
  const strongPpgMatrix = standings.strongPpgMatrix || [];
  const loadedTables = (standings.tables || []).filter((t) => (t.rows || []).length > 0);
  const [selectedTableId, setSelectedTableId] = useState('STRONG_PPG');

  const activeTable =
    selectedTableId === 'STRONG_PPG'
      ? null
      : loadedTables.find((t) => t.leagueId === selectedTableId) || null;
  const displayedRows = activeTable ? activeTable.rows : strongPpgMatrix.slice(0, 30);

  return (
    <div className="space-y-6">
      {/* Scanner 1: In-Play Live Games */}
      <section className="th-glass-panel border-rose-500/30 p-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-rose-400 animate-pulse" />
            <h2 className="text-base font-extrabold text-white">
              IN-PLAY LIVE GAMES SCANNER ({liveGames.length})
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-400">Real-Time Scores · Live Clocks · 21E×5E Tips</span>
        </div>

        {liveGames.length === 0 ? (
          <p className="mt-3 text-xs text-slate-400">
            Zero system matches currently in-play. Autonomous 30s stream promotes scheduled fixtures to LIVE automatically at kickoff.
          </p>
        ) : (
          <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {liveGames.map((m) => (
              <div key={m.id} className="rounded-xl border border-rose-500/30 bg-rose-950/15 p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">{m.leagueFlag} {m.leagueShort}</span>
                  <span className="font-mono font-bold text-rose-300">{m.clock || `${m.minute}'`}</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-sm font-extrabold text-white">
                  <span>{m.homeTeam} vs {m.awayTeam}</span>
                  <span className="font-mono text-emerald-300">{m.homeScore}-{m.awayScore}</span>
                </div>
                <div className="mt-2 flex items-center justify-between font-mono text-[11px]">
                  <span className="text-emerald-300">{m.coreTip.market} @{m.coreTip.pickOdd.toFixed(2)}</span>
                  <button
                    type="button"
                    onClick={() => onInspectMatch?.(m.id)}
                    className="inline-flex items-center gap-1 text-cyan-300 font-bold"
                  >
                    Audit <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Scanner 2 & 3: Engine 5 Dropping Odds Forensics + Trap Radar */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="th-glass-panel th-panel-emerald p-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <TrendingDown className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-extrabold text-white">
                ENGINE 5 STEAM &amp; DROPPING ODDS FORENSICS ({droppingOdds.length} SHARP)
              </h3>
            </div>
          </div>

          <div className="mt-3 max-h-[340px] space-y-2 overflow-y-auto pr-1">
            {steamForensics.map((item) => {
              const badge =
                item.classification === 'SMART MONEY'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : item.classification === 'PUBLIC HYPE'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : item.classification === 'RLM TRAP' || item.classification === 'CRASHED BOTTOM'
                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                      : 'bg-slate-800 text-slate-400 border-slate-700';

              return (
                <div key={item.matchId} className="rounded-xl border border-slate-800 bg-[#0f1726] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">
                      {item.leagueFlag} {item.homeTeam} vs {item.awayTeam}
                    </span>
                    <span className={`rounded border px-2 py-0.5 text-[10px] font-extrabold ${badge}`}>
                      {item.classification}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-slate-300">
                    <span>{item.market} @{item.pickOdd.toFixed(2)}</span>
                    <span>Drop -{item.dropPct}% · EV {item.evPct > 0 ? '+' : ''}{item.evPct}%</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{item.note}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-rose-500/20 bg-[#0b111c] p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-rose-400" />
              <h3 className="text-sm font-extrabold text-white">
                AUTONOMOUS TRAP RADAR, MISMATCH &amp; COUNTER-TIPS ({trapRadar.length})
              </h3>
            </div>
          </div>

          <div className="mt-3 max-h-[340px] space-y-2 overflow-y-auto pr-1">
            {trapRadar.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No high-juice or trap lines flagged on current slate.</p>
            ) : (
              trapRadar.map((t) => (
                <div key={t.matchId} className="rounded-xl border border-rose-500/25 bg-rose-950/10 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">
                      {t.leagueFlag} {t.homeTeam} vs {t.awayTeam}
                    </span>
                    <span className="font-mono text-[11px] text-rose-300">
                      @{t.pickOdd.toFixed(2)} · Vig {t.overroundPct}%
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {t.traps.map((tr, i) => (
                      <span key={i} className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-200">
                        {tr}
                      </span>
                    ))}
                  </div>
                  {t.counterTip && (
                    <div className="mt-2 rounded-lg bg-slate-900/90 px-2.5 py-1.5 text-[11px] text-amber-200 border border-amber-500/25">
                      <strong>Counter-Tip:</strong> {t.counterTip}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Scanner 4: Winning Handicap (+0.5 AH / Value Bets) */}
      <section className="th-glass-panel th-panel-indigo p-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-violet-400" />
            <h3 className="text-sm font-extrabold text-white">
              WINNING HANDICAP (+0.5 AH) &amp; VALUE BETS ({handicapBets.length})
            </h3>
          </div>
          <span className="font-mono text-xs text-slate-400">Positive +EV vs Live Standings PPG &amp; Opta Form</span>
        </div>

        <div className="mt-3 grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
          {handicapBets.slice(0, 9).map((m) => (
            <div key={m.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0f1726] px-3.5 py-2.5 text-xs">
              <div>
                <div className="font-bold text-white">{m.homeTeam} vs {m.awayTeam}</div>
                <div className="text-[11px] text-violet-300 font-semibold">{m.amg.handicap.line}</div>
              </div>
              <div className="text-right font-mono">
                <div className="font-extrabold text-emerald-300">@{m.amg.handicap.odd.toFixed(2)}</div>
                <div className="text-[10px] text-slate-400">EV +{m.coreTip.evPct}% · PPG Δ {m.amg.ppgDelta > 0 ? '+' : ''}{m.amg.ppgDelta}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Scanner 5: Live Club Standings & PPG Strength Matrix (3-Tier Waterfall) */}
      <section className="th-glass-panel th-panel-cyan p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-cyan-400" />
            <h3 className="font-display text-base font-bold text-white">
              LIVE STANDINGS OF THE CLUBS &amp; PPG MATRIX ({standings.totalClubs || 0} CLUBS)
            </h3>
          </div>
          <span className="font-mono text-xs text-slate-300">
            {standings.loadedCount || 0} / {standings.totalCount || 25} Live Tables · GAIN_BLUE vs DROP_RED
          </span>
        </div>

        {/* Zero-Input League Table Pill Switcher */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedTableId('STRONG_PPG')}
            className={`rounded-lg px-2.5 py-1 text-xs font-bold border transition cursor-pointer ${
              selectedTableId === 'STRONG_PPG'
                ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50'
                : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600'
            }`}
          >
            Top PPG Power ({strongPpgMatrix.length})
          </button>
          {loadedTables.map((tbl) => (
            <button
              key={tbl.leagueId}
              type="button"
              onClick={() => setSelectedTableId(tbl.leagueId)}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold border transition cursor-pointer ${
                selectedTableId === tbl.leagueId
                  ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600'
              }`}
            >
              {tbl.flag} {tbl.leagueName} ({tbl.rows.length})
            </button>
          ))}
        </div>

        {displayedRows.length === 0 ? (
          <p className="mt-4 text-xs text-slate-400">
            Standings waterfall is syncing live tables from ESPN Multi-Group / TheSportsDB...
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="py-2 pr-3">Rank</th>
                  <th className="py-2 pr-3">Club</th>
                  <th className="py-2 pr-3">League</th>
                  <th className="py-2 pr-3 text-right">P</th>
                  <th className="py-2 pr-3 text-right">W-D-L</th>
                  <th className="py-2 pr-3 text-right">Pts</th>
                  <th className="py-2 pr-3 text-right">PPG</th>
                  <th className="py-2 pr-3 text-right">GF/g</th>
                  <th className="py-2 pr-3 text-right">GA/g</th>
                  <th className="py-2 text-right">Trajectory</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono">
                {displayedRows.map((row, idx) => (
                  <tr key={`${row.leagueId || activeTable?.leagueId}_${row.team}_${idx}`} className="hover:bg-slate-900/50">
                    <td className="py-2 pr-3 text-slate-400">#{row.rank}</td>
                    <td className="py-2 pr-3 font-sans font-bold text-white">{row.team}</td>
                    <td className="py-2 pr-3 font-sans text-slate-300">
                      {row.leagueFlag || activeTable?.flag} {row.leagueName || activeTable?.leagueName}
                    </td>
                    <td className="py-2 pr-3 text-right text-slate-400">{row.played}</td>
                    <td className="py-2 pr-3 text-right text-slate-300">
                      {row.wins}-{row.draws}-{row.losses}
                    </td>
                    <td className="py-2 pr-3 text-right font-bold text-white">{row.points}</td>
                    <td className="py-2 pr-3 text-right font-extrabold text-emerald-300">{row.ppg.toFixed(2)}</td>
                    <td className="py-2 pr-3 text-right text-cyan-300">{row.gfPerGame.toFixed(2)}</td>
                    <td className="py-2 pr-3 text-right text-slate-300">{row.gaPerGame.toFixed(2)}</td>
                    <td className="py-2 text-right">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                          row.trajectory === 'GAIN_BLUE'
                            ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                            : row.trajectory === 'DROP_RED'
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                              : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {row.trajectory}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
