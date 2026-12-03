import React, { useState, useMemo } from 'react';
import { CalendarDays, TrendingUp, CheckCircle2, XCircle, Clock, Trophy } from 'lucide-react';

function formatPrettyDate(dateIso = '') {
  if (!dateIso) return 'Unknown Date';
  const dt = new Date(`${dateIso}T12:00:00Z`);
  if (Number.isNaN(dt.getTime())) return dateIso;
  return dt.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export default function HistoryLedgerSection({ ledger = {} }) {
  const entries = ledger.entries || [];

  // Build daily groups from server dailyHistory (or compute client-side fallback)
  const dailyHistory = useMemo(() => {
    if (Array.isArray(ledger.dailyHistory) && ledger.dailyHistory.length > 0) {
      return ledger.dailyHistory;
    }
    const map = new Map();
    for (const e of entries) {
      const d = String(e.dateIso || 'Unknown').slice(0, 10);
      if (!map.has(d)) map.set(d, []);
      map.get(d).push(e);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([dateIso, dayEntries]) => {
        const settled = dayEntries.filter((e) => e.status === 'WON' || e.status === 'LOST');
        const wonCount = settled.filter((e) => e.status === 'WON').length;
        const lostCount = settled.filter((e) => e.status === 'LOST').length;
        const awaitingCount = dayEntries.filter((e) => e.status === 'AWAITING_FT').length;
        const winRatePct = settled.length ? Math.round((wonCount / settled.length) * 1000) / 10 : null;
        const netUnits = Math.round(settled.reduce((s, e) => s + Number(e.unitProfit || 0), 0) * 100) / 100;
        return { dateIso, totalGames: dayEntries.length, wonCount, lostCount, awaitingCount, winRatePct, netUnits, entries: dayEntries };
      });
  }, [ledger.dailyHistory, entries]);

  const [selectedDate, setSelectedDate] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL | WON | LOST | AWAITING_FT

  const visibleDays = useMemo(() => {
    const byDate = selectedDate === 'ALL' ? dailyHistory : dailyHistory.filter((d) => d.dateIso === selectedDate);
    if (statusFilter === 'ALL') return byDate;
    return byDate
      .map((day) => ({
        ...day,
        entries: day.entries.filter((e) => e.status === statusFilter),
      }))
      .filter((day) => day.entries.length > 0);
  }, [dailyHistory, selectedDate, statusFilter]);

  return (
    <section className="space-y-6">
      {/* Top 4 Cumulative Win / Loss KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="th-kpi-card border-emerald-500/30">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Cumulative Win / Loss
            </span>
            <Trophy className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 font-mono">
            <span className="text-2xl font-extrabold text-emerald-300">{ledger.wonCount || 0}W</span>
            <span className="text-slate-600">–</span>
            <span className="text-2xl font-extrabold text-rose-400">{ledger.lostCount || 0}L</span>
            {ledger.winRatePct != null && (
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-200">
                {ledger.winRatePct}%
              </span>
            )}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400">
            {ledger.awaitingFtCount || 0} Pending FT · {dailyHistory.length} Matchday(s)
          </div>
        </div>

        <div className="th-kpi-card">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Net Quarter-Kelly Units</div>
          <div className={`mt-1.5 font-mono text-2xl font-extrabold ${(ledger.netUnits || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {(ledger.netUnits || 0) > 0 ? '+' : ''}{(ledger.netUnits || 0).toFixed(2)}u
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400">Official FT Settled Profit</div>
        </div>

        <div className="th-kpi-card">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <TrendingUp className="h-3.5 w-3.5 text-cyan-400" /> Avg CLV %
          </div>
          <div className={`mt-1.5 font-mono text-2xl font-extrabold ${(ledger.avgClvPct || 0) >= 0 ? 'text-cyan-300' : 'text-amber-300'}`}>
            {(ledger.avgClvPct || 0) > 0 ? '+' : ''}{(ledger.avgClvPct || 0).toFixed(2)}%
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Tip Odd vs Closing Line Snapshot</div>
        </div>

        <div className="th-kpi-card">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Brier Calibration</div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-indigo-300">
            {ledger.brierScore != null ? ledger.brierScore.toFixed(4) : '—'}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">&lt; 0.1800 = institutional sharp</div>
        </div>
      </div>

      {/* Zero-Input Day-by-Day Date & Result Filter Dock */}
      <div className="th-glass-panel th-panel-emerald p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-emerald-400" />
              <h2 className="font-display text-lg font-bold text-white">
                DAY-BY-DAY WIN / LOSS TRACKER ({entries.length} GAMES)
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-300">
              Organized automatically by calendar date (UTC) · Grades WON / LOST strictly on official Full-Time scores.
            </p>
          </div>

          {/* Status Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'ALL', label: `All (${entries.length})` },
              { id: 'WON', label: `Won (${ledger.wonCount || 0})` },
              { id: 'LOST', label: `Lost (${ledger.lostCount || 0})` },
              { id: 'AWAITING_FT', label: `Pending (${ledger.awaitingFtCount || 0})` },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  statusFilter === f.id
                    ? f.id === 'WON'
                      ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                      : f.id === 'LOST'
                        ? 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                        : 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Date Picker Pill Strip (Zero Manual Inputs) */}
        {dailyHistory.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedDate('ALL')}
              className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-bold transition cursor-pointer ${
                selectedDate === 'ALL'
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                  : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
              }`}
            >
              All Dates ({dailyHistory.length})
            </button>
            {dailyHistory.map((day) => (
              <button
                key={day.dateIso}
                type="button"
                onClick={() => setSelectedDate(day.dateIso)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-xs font-bold transition cursor-pointer ${
                  selectedDate === day.dateIso
                    ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-100'
                    : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                }`}
              >
                <span>{day.dateIso}</span>
                <span className="text-emerald-400">{day.wonCount}W</span>
                <span className="text-rose-400">{day.lostCount}L</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Day-by-Day Date Cards */}
      {visibleDays.length === 0 ? (
        <div className="th-glass-panel p-10 text-center">
          <CalendarDays className="mx-auto h-8 w-8 text-slate-500" />
          <p className="mt-2 text-sm font-semibold text-slate-300">
            No games match this date/status filter yet.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Verified Football.com 6-Gate Green-Light plays log automatically by date and settle on official Full-Time scores.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {visibleDays.map((day) => (
            <div key={day.dateIso} className="th-glass-panel th-panel-cyan p-5">
              {/* Day Header Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-1 font-mono text-xs font-extrabold text-cyan-200">
                    {day.dateIso}
                  </span>
                  <h3 className="font-display text-base font-bold text-white">
                    {formatPrettyDate(day.dateIso)}
                  </h3>
                </div>

                {/* Daily Win / Loss Record Strip */}
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 font-bold text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {day.wonCount} WON
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-rose-400/35 bg-rose-500/15 px-2.5 py-1 font-bold text-rose-300">
                    <XCircle className="h-3.5 w-3.5" /> {day.lostCount} LOST
                  </span>
                  {day.awaitingCount > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 font-bold text-amber-200">
                      <Clock className="h-3.5 w-3.5" /> {day.awaitingCount} PENDING
                    </span>
                  )}
                  <span className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 font-bold text-white">
                    {day.winRatePct != null ? `${day.winRatePct}% WR` : 'Pending FT'}
                  </span>
                  <span
                    className={`rounded-md border px-2.5 py-1 font-extrabold ${
                      day.netUnits >= 0
                        ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                        : 'border-rose-400/35 bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    {day.netUnits > 0 ? '+' : ''}{day.netUnits.toFixed(2)}u
                  </span>
                </div>
              </div>

              {/* Day's Games Table */}
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                      <th className="py-2 pr-3">Fixture</th>
                      <th className="py-2 pr-3">Pick / Market</th>
                      <th className="py-2 pr-3 text-right">Tip / Close</th>
                      <th className="py-2 pr-3 text-right">CLV %</th>
                      <th className="py-2 pr-3 text-right">Stake</th>
                      <th className="py-2 pr-3 text-right">Score (HT)</th>
                      <th className="py-2 text-right">Result / P&amp;L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 font-mono">
                    {day.entries.map((e) => (
                      <tr key={e.key} className="hover:bg-slate-900/50">
                        <td className="py-2.5 pr-3 font-sans">
                          <div className="font-bold text-white">
                            {e.homeTeam} <span className="text-slate-500 font-normal">vs</span> {e.awayTeam}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {e.leagueFlag} {e.leagueShort} · {String(e.strategy || '').replace(/_/g, ' ')}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 font-sans font-bold text-emerald-300">{e.market}</td>
                        <td className="py-2.5 pr-3 text-right text-slate-200">
                          {Number(e.tipOdd).toFixed(2)} / {Number(e.closingOdd).toFixed(2)}
                        </td>
                        <td className={`py-2.5 pr-3 text-right ${e.clvPct >= 0 ? 'text-cyan-300' : 'text-amber-300'}`}>
                          {e.clvPct > 0 ? '+' : ''}{Number(e.clvPct || 0).toFixed(2)}%
                        </td>
                        <td className="py-2.5 pr-3 text-right text-amber-300">
                          {Number(e.stakeUnits).toFixed(2)}u
                        </td>
                        <td className="py-2.5 pr-3 text-right text-slate-200">
                          {e.finalScore ? (
                            <>
                              <strong className="text-white">{e.finalScore}</strong>
                              {e.htScore && <span className="ml-1 text-[10px] text-slate-400">({e.htScore})</span>}
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-2.5 text-right">
                          {e.status === 'WON' ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-200">
                              <CheckCircle2 className="h-3.5 w-3.5" /> WON +{Number(e.unitProfit).toFixed(2)}u
                            </span>
                          ) : e.status === 'LOST' ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-rose-400/40 bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-extrabold text-rose-200">
                              <XCircle className="h-3.5 w-3.5" /> LOST {Number(e.unitProfit).toFixed(2)}u
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300">
                              <Clock className="h-3.5 w-3.5 text-amber-400" /> Awaiting FT
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Strategy & League Self-Calibrating Attribution */}
      {((ledger.attribution?.byStrategy?.length || 0) > 0 || (ledger.attribution?.byLeague?.length || 0) > 0) && (
        <div className="grid gap-5 lg:grid-cols-2">
          {[
            { title: 'STRATEGY CALIBRATION ATTRIBUTION', rows: ledger.attribution?.byStrategy || [] },
            { title: 'LEAGUE CALIBRATION ATTRIBUTION', rows: ledger.attribution?.byLeague || [] },
          ].map((block) => (
            <div key={block.title} className="th-glass-panel th-panel-indigo p-5">
              <h3 className="font-display text-sm font-bold text-white border-b border-slate-800 pb-2.5">
                {block.title}
              </h3>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                      <th className="py-1.5 pr-2">Segment</th>
                      <th className="py-1.5 pr-2 text-right">W-L-P</th>
                      <th className="py-1.5 pr-2 text-right">Win%</th>
                      <th className="py-1.5 pr-2 text-right">Net u</th>
                      <th className="py-1.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 font-mono">
                    {block.rows.map((r) => (
                      <tr key={r.key}>
                        <td className="py-2 pr-2 font-sans font-bold text-white">{r.label}</td>
                        <td className="py-2 pr-2 text-right text-slate-300">{r.won}-{r.lost}-{r.awaiting}</td>
                        <td className="py-2 pr-2 text-right text-cyan-300">{r.winRatePct != null ? `${r.winRatePct}%` : '—'}</td>
                        <td className={`py-2 pr-2 text-right font-bold ${r.netUnits >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {r.netUnits > 0 ? '+' : ''}{r.netUnits.toFixed(2)}u
                        </td>
                        <td className="py-2 text-right">
                          <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            r.throttleStatus === 'SHARP'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : r.throttleStatus === 'COLD_THROTTLED'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-slate-800 text-slate-400'
                          }`}>
                            {r.throttleStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
