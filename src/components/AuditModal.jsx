import React from 'react';
import { X, CheckCircle2, MinusCircle, XCircle, CloudRain, Plane, Newspaper, Globe2 } from 'lucide-react';

export default function AuditModal({ match, onClose }) {
  if (!match) return null;

  const { audit21, amg, dixonColes, halfSplit, weather, news, scouting, coreTip } = match;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-slate-700 bg-[#090e18] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>{match.leagueFlag} {match.leagueName}</span>
              <span>·</span>
              <span className="font-mono">{match.kickoffLabel}</span>
              <span>·</span>
              <span className="font-bold text-emerald-300">{match.tier}</span>
            </div>
            <h2 className="mt-1 text-xl font-extrabold text-white">
              {match.homeTeam} vs {match.awayTeam} — Deep 21E × 5E Syndicate Audit
            </h2>
            <p className="mt-1 font-mono text-xs text-cyan-300">
              Core Pick: {coreTip.market} @{coreTip.pickOdd.toFixed(2)} · Shin Fair {coreTip.fairOdd.toFixed(2)} · Model {coreTip.modelProbPct}% · EV {coreTip.evPct > 0 ? '+' : ''}{coreTip.evPct}% · Q-Kelly {coreTip.quarterKellyPct}% ({coreTip.stakeUnits}u)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 bg-slate-800 p-2 text-slate-300 hover:bg-slate-700 hover:text-white transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Live 10-Signal Telemetry Strip */}
        <div className="mt-4 grid gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="flex items-center gap-1.5 font-bold text-cyan-300">
              <CloudRain className="h-3.5 w-3.5" /> Open-Meteo Weather & Venue
            </div>
            <div className="mt-1 text-slate-300">{match.venue?.name}</div>
            <div className="font-mono text-[11px] text-slate-400">
              {weather.summary} · Elev {weather.elevationM}m · {match.venue?.surface}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="flex items-center gap-1.5 font-bold text-amber-300">
              <Plane className="h-3.5 w-3.5" /> Haversine Travel & Recovery
            </div>
            <div className="mt-1 font-mono text-slate-200">Away Travel: {match.awayTravelKm} km</div>
            <div className="font-mono text-[11px] text-slate-400">
              Home Rest: {match.homeRestHours}h · Away Rest: {match.awayRestHours}h
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="flex items-center gap-1.5 font-bold text-indigo-300">
              <Newspaper className="h-3.5 w-3.5" /> Live Pressure, H2H &amp; News RSS
            </div>
            <div className="mt-1 font-mono text-[11px] text-slate-300">
              {match.liveBoxscore?.hasLiveStats
                ? `Shots ${match.liveBoxscore.homeShots}-${match.liveBoxscore.awayShots} · SoT ${match.liveBoxscore.homeSot}-${match.liveBoxscore.awaySot} · Corn ${match.liveBoxscore.homeCorners}-${match.liveBoxscore.awayCorners}`
                : `λ1H ${halfSplit.lambda1H} / λ2H ${halfSplit.lambda2H} · P(2H>1H) ${halfSplit.p2hGt1hPct}%`}
            </div>
            <div className="truncate text-[11px] text-slate-400">
              {match.h2h?.games > 0
                ? `H2H (${match.h2h.games}g): ${match.h2h.homeWins}W-${match.h2h.draws}D-${match.h2h.awayWins}L (Avg ${match.h2h.avgGoals}g)`
                : news.headlines?.[0] || 'No turmoil or spine-injury RSS alerts'}
            </div>
          </div>
        </div>

        {/* AMG 5-Engine Consensus Breakdown */}
        <div className="mt-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-indigo-300">
              AMG 5-ENGINE CONSENSUS ({amg.votesForPick}/5 {amg.consensus} · {amg.shieldTier.replace(/_/g, ' ')})
            </h3>
            <span className="font-mono text-xs text-slate-400">
              Auto-Stake: {amg.autoStakeUnits}u · Exp Profit: {amg.expectedProfitUnits > 0 ? '+' : ''}{amg.expectedProfitUnits}u
            </span>
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-5">
            {amg.engines.map((eng) => (
              <div key={eng.id} className="rounded-xl border border-slate-800 bg-[#0e1626] p-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] text-slate-400">{eng.id}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      eng.vote === 'HOME'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : eng.vote === 'AWAY'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {eng.vote}
                  </span>
                </div>
                <div className="mt-1 font-bold text-slate-200">{eng.name}</div>
                <div className="mt-0.5 text-[10px] text-slate-400">{eng.detail}</div>
              </div>
            ))}
          </div>
        </div>

        {/* The 21-Engine Honest Syndicate Audit Grid */}
        <div className="mt-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-white">
              APEX 21-ENGINE SYNDICATE AUDIT ({audit21.passCount} PASS · {audit21.neutralCount} NEUTRAL · {audit21.failCount} FAIL)
            </h3>
            <span className="font-mono text-xs text-slate-400">
              Team Fails: <strong className={audit21.teamFailCount === 0 ? 'text-emerald-400' : 'text-rose-400'}>{audit21.teamFailCount}</strong> · Match Fails: {audit21.matchFailCount}
            </span>
          </div>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {audit21.engines.map((e) => (
              <div
                key={e.id}
                className={`rounded-xl border p-2.5 text-xs ${
                  e.status === 'PASS'
                    ? 'border-emerald-500/20 bg-emerald-950/10'
                    : e.status === 'FAIL'
                      ? 'border-rose-500/35 bg-rose-950/20'
                      : 'border-amber-500/25 bg-amber-950/10'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 font-bold text-slate-200">
                    {e.status === 'PASS' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    ) : e.status === 'FAIL' ? (
                      <XCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                    ) : (
                      <MinusCircle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    )}
                    <span>{e.id} · {e.name}</span>
                  </div>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                      e.scope === 'TEAM' ? 'bg-violet-500/20 text-violet-300' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {e.scope}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-slate-400">{e.reason}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Domestic vs International Club Scouting Matrix Report */}
        {(scouting.homeProfile || scouting.awayProfile) && (
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            {[scouting.homeProfile, scouting.awayProfile].filter(Boolean).map((p) => (
              <div key={p.club} className="rounded-xl border border-indigo-500/25 bg-indigo-950/15 p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-indigo-200">
                    <Globe2 className="h-3.5 w-3.5" /> {p.club} ({p.country})
                  </span>
                  <span className="rounded bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-300">
                    {p.role}
                  </span>
                </div>
                <div className="mt-2 space-y-1 text-[11px] text-slate-300">
                  <p><strong className="text-emerald-300">Domestic +:</strong> {p.domesticStrength}</p>
                  <p><strong className="text-rose-300">Domestic -:</strong> {p.domesticWeakness}</p>
                  <p><strong className="text-cyan-300">Intl +:</strong> {p.intlStrength}</p>
                  <p><strong className="text-amber-300">Intl -:</strong> {p.intlWeakness}</p>
                  <p className="pt-1 font-bold text-white">Best 21E Action: {p.bestAction}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
