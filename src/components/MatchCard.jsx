import React from 'react';
import { ArrowUpRight, Shield, AlertTriangle, CheckCircle2, Radio, Globe2 } from 'lucide-react';

export default function MatchCard({ match, onInspect }) {
  const { coreTip, dixonColes, audit21, amg, shin, scouting } = match;

  const tierStyle =
    match.tier === 'SUPREME LOCK'
      ? 'border-violet-400/50 bg-violet-500/20 text-violet-200'
      : match.tier === 'TOP PICK'
        ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
        : match.tier === 'LEAN'
          ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
          : 'border-rose-400/40 bg-rose-500/15 text-rose-200';

  const shieldBadge =
    amg.shieldTier === 'DAILY_LOCK'
      ? 'bg-emerald-500/15 text-emerald-200 border-emerald-400/35'
      : amg.shieldTier === 'VERIFIED_VALUE'
        ? 'bg-cyan-500/15 text-cyan-200 border-cyan-400/35'
        : 'bg-rose-500/15 text-rose-200 border-rose-400/35';

  return (
    <article className="th-card flex flex-col justify-between p-5">
      <div>
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <span>{match.leagueFlag}</span>
            <span>{match.leagueName}</span>
            {match.isAmgCore && (
              <span className="rounded border border-indigo-400/40 bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-bold text-indigo-200">
                AMG 10
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {match.status === 'LIVE' ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-rose-400/50 bg-rose-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-200">
                <Radio className="h-3 w-3 animate-pulse" /> LIVE {match.clock || `${match.minute}'`}
              </span>
            ) : (
              <span className="font-mono text-xs text-slate-400">{match.kickoffLabel}</span>
            )}
            <span className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${tierStyle}`}>
              {match.tier}
            </span>
          </div>
        </div>

        {/* Teams & Score */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="font-display text-base font-bold tracking-tight text-white">
            {match.homeTeam} <span className="font-normal text-slate-500">vs</span> {match.awayTeam}
          </div>
          {match.homeScore != null && (
            <div className="rounded-lg border border-emerald-400/35 bg-slate-950 px-2.5 py-1 font-mono text-sm font-extrabold text-emerald-300">
              {match.homeScore} - {match.awayScore}
            </div>
          )}
        </div>

        {/* Core Pick + Quant Numbers */}
        <div className="mt-3.5 grid grid-cols-4 gap-2 font-mono text-xs">
          <div className="th-metric-box">
            <div className="text-[10px] text-slate-400">Pick</div>
            <div className="mt-0.5 text-sm font-extrabold text-emerald-300">{coreTip.market}</div>
            <div className="text-[11px] text-slate-300">@{coreTip.pickOdd.toFixed(2)}</div>
          </div>
          <div className="th-metric-box">
            <div className="text-[10px] text-slate-400">Fair</div>
            <div className="mt-0.5 text-sm font-bold text-white">{coreTip.fairOdd.toFixed(2)}</div>
            <div className="text-[11px] text-cyan-300">{coreTip.modelProbPct}%</div>
          </div>
          <div className="th-metric-box">
            <div className="text-[10px] text-slate-400">Shin EV</div>
            <div className={`mt-0.5 text-sm font-extrabold ${coreTip.evPct >= 2 ? 'text-emerald-400' : coreTip.evPct >= 0 ? 'text-amber-300' : 'text-rose-400'}`}>
              {coreTip.evPct > 0 ? '+' : ''}{coreTip.evPct}%
            </div>
            <div className="text-[11px] text-slate-400">Vig {shin.overroundPct}%</div>
          </div>
          <div className="th-metric-box">
            <div className="text-[10px] text-slate-400">Q-Kelly</div>
            <div className="mt-0.5 text-sm font-bold text-amber-300">{coreTip.quarterKellyPct}%</div>
            <div className="text-[11px] text-slate-300">{coreTip.stakeUnits}u</div>
          </div>
        </div>

        {/* Dual-Engine Consensus Bar */}
        <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200">21-Engine Audit</span>
              <span className="font-mono text-[11px] text-slate-400">
                <strong className="text-emerald-400">{audit21.passCount}P</strong> ·{' '}
                <strong className="text-amber-300">{audit21.neutralCount}N</strong> ·{' '}
                <strong className="text-rose-400">{audit21.failCount}F</strong>
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between text-[11px]">
              <span className={audit21.teamFailCount === 0 ? 'font-semibold text-emerald-400' : 'font-semibold text-rose-400'}>
                Team Fails: {audit21.teamFailCount}
              </span>
              <span className="text-slate-400">Match Fails: {audit21.matchFailCount}</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200">AMG 5E</span>
              <span className="font-mono text-[11px] font-bold text-indigo-300">
                {amg.votesForPick}/5 {amg.consensus}
              </span>
            </div>
            <div className="mt-1.5">
              <span className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${shieldBadge}`}>
                {amg.shieldTier.replace(/_/g, ' ')} ({amg.autoStakeUnits}u)
              </span>
            </div>
          </div>
        </div>

        {/* Dixon-Coles xG, Live Pressure & H2H Line */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="rounded-md border border-slate-800 bg-slate-950 px-2 py-1 font-mono text-cyan-300">
            xG {dixonColes.lambdaH}–{dixonColes.lambdaA}
            {match.liveDixonColes ? ` · Rem ${match.liveDixonColes.remLambdaH}–${match.liveDixonColes.remLambdaA}` : ` (Σ ${dixonColes.combinedXg})`}
          </span>
          {match.liveBoxscore?.hasLiveStats && (
            <span className="rounded-md border border-emerald-500/30 bg-emerald-950/20 px-2 py-1 font-mono text-emerald-200">
              Shots {match.liveBoxscore.homeShots}-{match.liveBoxscore.awayShots} · SoT {match.liveBoxscore.homeSot}-{match.liveBoxscore.awaySot}
              {(match.liveBoxscore.homeRedCards > 0 || match.liveBoxscore.awayRedCards > 0) && (
                <strong className="ml-1 text-rose-400">
                  🟥 {match.liveBoxscore.homeRedCards}-{match.liveBoxscore.awayRedCards}
                </strong>
              )}
            </span>
          )}
          {match.h2h?.games > 0 && (
            <span className="rounded-md border border-slate-800 bg-slate-950 px-2 py-1 font-mono text-slate-300">
              H2H {match.h2h.homeWins}W-{match.h2h.draws}D-{match.h2h.awayWins}L
            </span>
          )}
          <span className="rounded-md border border-slate-800 bg-slate-950 px-2 py-1 font-mono text-slate-300">
            Entropy {match.entropyPct}%
          </span>
          {scouting.backedProfile && (
            <span className="inline-flex items-center gap-1 rounded-md border border-indigo-400/30 bg-indigo-500/15 px-2 py-1 text-indigo-200">
              <Globe2 className="h-3 w-3" /> {scouting.backedProfile.role}
            </span>
          )}
          {scouting.warnings.map((w, i) => (
            <span key={i} className="inline-flex items-center gap-1 rounded-md border border-amber-400/35 bg-amber-500/15 px-2 py-1 text-amber-200">
              <AlertTriangle className="h-3 w-3" /> {w}
            </span>
          ))}
        </div>
      </div>

        {/* Footer Action */}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-3 text-xs">
        <div className="flex items-center gap-1.5 text-slate-300 min-w-0">
          {audit21.teamFailCount === 0 ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          ) : (
            <Shield className="h-4 w-4 text-rose-400 shrink-0" />
          )}
          <span className="truncate max-w-[185px] font-mono text-[11px] text-emerald-300/90">
            {match.odds?.source || 'Football.com Live'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {match.footballComUrl && (
            <a
              href={match.footballComUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1.5 font-bold text-emerald-200 hover:bg-emerald-500/25 transition"
            >
              Football.com ↗
            </a>
          )}
          <button
            type="button"
            onClick={() => onInspect(match)}
            className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 font-bold text-cyan-200 hover:bg-cyan-500/25 transition cursor-pointer"
          >
            21E Audit <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
