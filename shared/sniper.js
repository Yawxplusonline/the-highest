/**
 * THE HIGHEST — Zero-Mistake Institutional Quality Gate (6 Hard Gates + AMG Shield),
 * Smart Cash 4/4 Autonomous Steam Monitor, 4 Strategy Terminal Evaluators,
 * Engine 5 Steam Forensics, and Autonomous Trap Radar.
 */

import { computeEvAndKelly, round } from './quant.js';
import { SYSTEM_ODD_BANDS, getOddBoundsForMarket } from './constants.js';

/**
 * Evaluates a candidate tip against all 6 Hard Zero-Mistake Institutional Gates
 * (merging APEX 6-Gate Sniper + AMG Mistake-Free Shield).
 */
export function evaluateZeroMistakeGate({
  match,
  strategy,
  market,
  odd,
  modelProb,
  minProbFloor = 0.70,
  minOddFloor = SYSTEM_ODD_BANDS.OVERALL.min,
  maxOddCap = SYSTEM_ODD_BANDS.OVERALL.max,
  maxMatchFails = 1,
  maxEntropyPct = strategy === 'CORE_21E' ? 96.0 : 98.5,
  requireSupremeCore = strategy === 'CORE_21E',
  evMode = 'TIERED',
  autoBankroll = 1000,
  allowCup = false,
  extraBlockedReasons = [],
}) {
  const ev = computeEvAndKelly(modelProb, odd, evMode);
  const blockedReasons = [...extraBlockedReasons];
  const sc = evaluateSmartCash4of4(match);
  const warnings = match.scouting?.warnings || [];

  const effectiveMatchFails =
    strategy === 'CORE_21E'
      ? match.audit21.matchFailCount
      : match.audit21.matchFails.filter((f) => !f.startsWith('E9 ') && !f.startsWith('E10 ')).length;

  // Gate 1: 0 Team-Level Engine Fails & <= 1 Match Fail
  if (match.audit21.teamFailCount > 0) {
    blockedReasons.push(`Team Fails (${match.audit21.teamFails.join(', ')})`);
  }
  if (effectiveMatchFails > maxMatchFails) {
    blockedReasons.push(`Match Fails (${effectiveMatchFails} > ${maxMatchFails})`);
  }

  // Gate 2: No Cup / Trap / RLM / Crashed-Bottom / AMG DROP_RED / Warning Pills / High Entropy
  if (!allowCup && match.isCup) {
    blockedReasons.push('CUP_VARIANCE rotation flag');
  }
  if (match.contextFlags.includes('TRAP')) {
    blockedReasons.push('TRAP market context');
  }
  if (match.steam.isRlmDrift) {
    blockedReasons.push(`Adverse RLM drift (${match.steam.steamPct}%)`);
  }
  if (match.steam.isCrashedBottom) {
    blockedReasons.push('Crashed Bottom (steam exhausted)');
  }
  if (match.contextFlags.includes('AMG_DROP_RED')) {
    blockedReasons.push('AMG DROP_RED Run-In regression');
  }
  if (warnings.length > 0) {
    blockedReasons.push(`Scouting Warning (${warnings[0]})`);
  }
  if (Number(match.entropyPct || 0) >= maxEntropyPct) {
    blockedReasons.push(`High Entropy (${match.entropyPct}% ≥ ${maxEntropyPct}%)`);
  }

  // Gate 2b: Clean Live Pressure & 0 Red Cards on Backed Side when LIVE
  if (match.status === 'LIVE') {
    const backedSide = match.coreTip?.backedSide;
    const hRed = match.liveBoxscore?.homeRedCards || 0;
    const aRed = match.liveBoxscore?.awayRedCards || 0;
    if ((backedSide === 'HOME' && hRed > 0) || (backedSide === 'AWAY' && aRed > 0)) {
      blockedReasons.push('Backed team received a live red card');
    }
    if (strategy === 'CORE_21E' && match.liveBoxscore?.hasLiveStats) {
      const hShots = match.liveBoxscore.homeShots || 0;
      const aShots = match.liveBoxscore.awayShots || 0;
      const hSot = match.liveBoxscore.homeSot || 0;
      const aSot = match.liveBoxscore.awaySot || 0;
      const hScore = match.homeScore ?? 0;
      const aScore = match.awayScore ?? 0;
      if (backedSide === 'HOME' && hScore <= aScore && hShots < aShots && hSot < aSot) {
        blockedReasons.push(`Weak live pressure (${hShots}-${aShots} shots · ${hSot}-${aSot} SoT)`);
      } else if (backedSide === 'AWAY' && aScore <= hScore && aShots < hShots && aSot < hSot) {
        blockedReasons.push(`Weak live pressure (${hShots}-${aShots} shots · ${hSot}-${aSot} SoT)`);
      } else if (backedSide === 'GOALS' && hScore + aScore < 2 && Number(match.minute || 0) >= 25 && (hShots + aShots < 5 && hSot + aSot < 2)) {
        blockedReasons.push(`Low live goal pressure (${hShots + aShots} shots · ${hSot + aSot} SoT)`);
      }
    }
  }

  // Gate 3: Real Bookmaker Odds Required + Clean Margin (<= 108.5%) & Target Odds Window
  if (!match.odds?.hasRealOdds) {
    blockedReasons.push('No real Football.com / sportsbook odds');
  }
  if (match.shin.overroundPct > 108.5) {
    blockedReasons.push(`High Juice (${match.shin.overroundPct}% > 108.5%)`);
  }
  if (odd < minOddFloor) {
    blockedReasons.push(`Odd @${odd.toFixed(2)} below ${minOddFloor.toFixed(2)} floor`);
  }
  if (maxOddCap != null && odd > maxOddCap) {
    blockedReasons.push(`Odd @${odd.toFixed(2)} exceeds ${maxOddCap.toFixed(2)} cap (ignored)`);
  }

  // Gate 4: High Model Win-Probability Floor
  if (modelProb < minProbFloor) {
    blockedReasons.push(`Prob ${round(modelProb * 100, 1)}% < ${Math.round(minProbFloor * 100)}% floor`);
  }

  // Gate 5: Shin De-Vigged Positive Expected Value (+2.0% Tiered / +5.0% Strict)
  if (!ev.passesEvMode) {
    blockedReasons.push(`EV ${ev.evPct > 0 ? '+' : ''}${ev.evPct}% < +${evMode === 'STRICT_5' ? '5.0' : '2.0'}% gate`);
  }

  // Gate 6: Positive Quarter-Kelly Stake & SUPREME LOCK Consensus (for Core plays)
  if (ev.quarterKellyPct <= 0) {
    blockedReasons.push('Zero Quarter-Kelly stake');
  }
  if (requireSupremeCore) {
    if (match.amg?.shieldTier !== 'DAILY_LOCK' || (match.amg?.votesForPick || 0) < 4 || match.tier !== 'SUPREME LOCK') {
      blockedReasons.push(`Requires SUPREME LOCK / DAILY_LOCK (${match.amg?.votesForPick ?? 0}/5 ${match.amg?.consensus || 'SPLIT'} · ${match.amg?.shieldTier || 'SKIP'})`);
    }
  }

  const passedAll6 = blockedReasons.length === 0;
  const isWatching =
    !passedAll6 &&
    match.audit21.teamFailCount === 0 &&
    effectiveMatchFails <= maxMatchFails &&
    warnings.length === 0 &&
    Number(match.entropyPct || 0) < maxEntropyPct &&
    !match.steam.isRlmDrift &&
    !match.steam.isCrashedBottom &&
    !match.contextFlags.includes('AMG_DROP_RED') &&
    modelProb >= minProbFloor &&
    (!requireSupremeCore || ((match.amg?.votesForPick || 0) >= 4 && (match.amg?.confidencePct || 0) >= 74)) &&
    odd < minOddFloor; // Waiting for Live Sniper price lift into target window

  const status = passedAll6 ? 'GREEN_LIGHT' : isWatching ? 'WATCHING_30S' : 'AUTO_BLOCKED';
  const stakeDollars = round((autoBankroll * ev.quarterKellyPct) / 100, 2);

  return {
    id: `${match.id}::${strategy}`,
    matchId: match.id,
    dateIso: match.dateIso,
    homeTeam: match.homeTeam,
    awayTeam: match.awayTeam,
    leagueName: match.leagueName,
    leagueShort: match.leagueShort,
    leagueFlag: match.leagueFlag,
    kickoffLabel: match.kickoffLabel,
    matchStatus: match.status,
    clock: match.clock,
    score: match.homeScore != null ? `${match.homeScore}-${match.awayScore}` : null,
    strategy,
    market,
    odd: round(odd, 2),
    fairOdd: ev.fairOdd,
    modelProb: ev.modelProb,
    modelProbPct: ev.modelProbPct,
    evPct: ev.evPct,
    quarterKellyPct: ev.quarterKellyPct,
    stakeUnits: ev.quarterKellyPct,
    stakeDollars,
    status,
    passedAll6,
    blockedReasons,
    minOddFloor: round(minOddFloor, 2),
    maxOddCap: maxOddCap != null ? round(maxOddCap, 2) : null,
    targetSniperOdd: round(Math.max(minOddFloor, ev.fairOdd * (evMode === 'STRICT_5' ? 1.05 : 1.02)), 2),
    amgConsensus: match.amg.consensus,
    amgShieldTier: match.amg.shieldTier,
    votesForPick: match.amg?.votesForPick ?? 0,
    tier: match.tier,
    teamFailCount: match.audit21.teamFailCount,
    matchFailCount: effectiveMatchFails,
    overroundPct: match.shin?.overroundPct ?? 0,
    entropyPct: match.entropyPct,
    warningCount: warnings.length,
    smartCashScore: sc.score,
    isSmartCash4of4: sc.isSmartCash4of4,
    smartCashVelocityPct: sc.velocity20mPct,
    liveShotsLabel:
      match.status === 'LIVE' && match.liveBoxscore?.hasLiveStats
        ? `Shots ${match.liveBoxscore.homeShots}-${match.liveBoxscore.awayShots} · SoT ${match.liveBoxscore.homeSot}-${match.liveBoxscore.awaySot}`
        : null,
    oddsSource: match.odds?.source || 'Football.com Live',
    footballComUrl: match.footballComUrl || null,
    footballComPath: `Football.com → ${match.leagueName} → ${match.homeTeam} vs ${match.awayTeam} → ${market}`,
  };
}

/**
 * Smart Cash 4/4 Autonomous Syndicate Steam Monitor
 * Checks all 4 institutional signals simultaneously:
 *  1. Speed (5-20m Plunge): >= 3% drop inside <= 20 min
 *  2. League Liquidity Profile: Mid/lower-tier & system leagues
 *  3. Pre-KO Timing Window: Early morning limits or T-60-90m XI leak
 *  4. Lock Reaction & Bottom Cap: Suspension/lock jump while staying above 20% ML / 12% DC Bottom Cap
 */
export function evaluateSmartCash4of4(match) {
  const s1Speed = (match.steam.velocity20mPct || match.steam.relevantDropPct || 0) >= 3.0;
  const s2Liquidity = match.liquidityTier === 'LOW' || match.liquidityTier === 'MID';
  const minsToKo = match.minsToKo ?? 90;
  const s3Timing = (minsToKo >= 45 && minsToKo <= 120) || minsToKo >= 240;
  const s4LockAndFloor = Boolean(match.steam.lockJumpDetected || match.steam.relevantDropPct >= 3.5) && !match.steam.isCrashedBottom;

  const score = [s1Speed, s2Liquidity, s3Timing, s4LockAndFloor].filter(Boolean).length;

  return {
    matchId: match.id,
    homeTeam: match.homeTeam,
    awayTeam: match.awayTeam,
    leagueShort: match.leagueShort,
    leagueFlag: match.leagueFlag,
    kickoffLabel: match.kickoffLabel,
    market: match.coreTip.market,
    pickOdd: match.coreTip.pickOdd,
    evPct: match.coreTip.evPct,
    velocity20mPct: round(match.steam.velocity20mPct || match.steam.relevantDropPct || 0, 2),
    score,
    isSmartCash4of4: score === 4 && match.audit21.teamFailCount === 0,
    signals: {
      speed: { passed: s1Speed, label: '5–20m Plunge ≥ 3%' },
      liquidity: { passed: s2Liquidity, label: `${match.liquidityTier} League Liquidity` },
      timing: { passed: s3Timing, label: 'Pre-KO / XI Leak Window' },
      lockCap: { passed: s4LockAndFloor, label: 'Lock Reaction & Above Cap' },
    },
  };
}

/**
 * Engine 5 Auto-Slate Steam Forensics classification
 */
export function classifySteamForensics(match) {
  const drop = match.steam.relevantDropPct;
  const mlDrop = match.steam.mlDropPct;
  const ev = match.coreTip.evPct;

  let classification = 'STABLE LINE';
  let severity = 'neutral';
  let note = 'Line holding near opening consensus.';

  if (match.steam.isCrashedBottom) {
    classification = 'CRASHED BOTTOM';
    severity = 'danger';
    note = `Steam exhausted (ML -${mlDrop}% / DC -${drop}%) with EV ${ev}% < 1.5% — DO NOT CHASE.`;
  } else if (match.steam.isRlmDrift) {
    classification = 'RLM TRAP';
    severity = 'danger';
    note = `Reverse Line Movement (${match.steam.steamPct}%) against public side — sharp fade warning.`;
  } else if (drop >= 2.5 && ev >= 1.5 && (match.liquidityTier === 'LOW' || match.liquidityTier === 'MID')) {
    classification = 'SMART MONEY';
    severity = 'success';
    note = `Sharp institutional move (-${drop}%) on ${match.liquidityTier} liquidity league with +${ev}% EV intact.`;
  } else if (drop >= 2.0 && match.liquidityTier === 'HIGH') {
    classification = 'PUBLIC HYPE';
    severity = 'warning';
    note = `Heavy casual money (-${drop}%) on high-profile club — verify Shin EV before entry.`;
  }

  return {
    matchId: match.id,
    homeTeam: match.homeTeam,
    awayTeam: match.awayTeam,
    leagueShort: match.leagueShort,
    leagueFlag: match.leagueFlag,
    market: match.coreTip.market,
    pickOdd: match.coreTip.pickOdd,
    dropPct: drop,
    mlDropPct: mlDrop,
    evPct: ev,
    classification,
    severity,
    note,
  };
}

/**
 * Autonomous Trap Radar & Counter-Tip Generator
 */
export function evaluateTrapRadar(match) {
  const traps = [];
  let counterTip = null;
  const bounds = getOddBoundsForMarket(match.coreTip.market);

  if (match.coreTip.pickOdd < bounds.min) {
    traps.push(`Sub-${bounds.min.toFixed(2)} Pre-Match Trap (@${match.coreTip.pickOdd})`);
    counterTip = `Wait for Live Sniper ${bounds.label} or pivot to 0–0 HT 2H O0.5 @ 1.28.`;
  } else if (match.coreTip.pickOdd > bounds.max) {
    traps.push(`Over-Cap ${match.coreTip.market} Odd (@${match.coreTip.pickOdd} > ${bounds.max.toFixed(2)} ignored)`);
    counterTip = `Ignored higher-priced ${match.coreTip.market} (> ${bounds.max.toFixed(2)}); focus ${bounds.label} or 2H O0.5 @ 1.28.`;
  }
  if (match.shin.overroundPct > 108.0) {
    traps.push(`High Bookmaker Juice (${match.shin.overroundPct}%)`);
    counterTip = counterTip || 'Skip high-vig book; require +5% EV or sharper exchange line.';
  }
  if (match.steam.isRlmDrift) {
    traps.push(`RLM Sharp Drift (${match.steam.steamPct}%)`);
    counterTip = `Respect sharp fade — consider opposite DC (${match.coreTip.market === '1X' ? 'X2' : '1X'}) only if EV ≥ +2%.`;
  }
  if (match.steam.isCrashedBottom) {
    traps.push('Crashed Bottom Steam');
    counterTip = 'Zero value left at crashed price — skip completely.';
  }
  if (match.amg.mismatchScanner.flagged) {
    traps.push(match.amg.mismatchScanner.label);
    counterTip = match.amg.mismatchScanner.detail;
  }
  if (match.scouting.warnings.length > 0) {
    traps.push(...match.scouting.warnings);
    counterTip = counterTip || match.scouting.backedProfile?.bestAction || 'Downgrade exposure until T-45m XI confirms.';
  }

  if (!traps.length) return null;
  return {
    matchId: match.id,
    homeTeam: match.homeTeam,
    awayTeam: match.awayTeam,
    leagueShort: match.leagueShort,
    leagueFlag: match.leagueFlag,
    market: match.coreTip.market,
    pickOdd: match.coreTip.pickOdd,
    overroundPct: match.shin.overroundPct,
    traps,
    counterTip,
    isMismatch: match.amg.mismatchScanner.flagged,
  };
}

/**
 * Runs all 4 Strategy Terminals + Smart Cash + Trap Radar + Bet Now + #1 EV Heatmap Spotlight
 * across the entire active slate.
 */
export function buildFullMissionIntelligence(matches = [], options = {}) {
  const evMode = options.evMode || 'TIERED';
  const autoBankroll = Number(options.autoBankroll || 1000);

  const allCandidates = [];
  const slowStartPlays = [];
  const stepDownPlays = [];
  const secondHalfPlays = [];
  const smartCashBoard = [];
  const steamForensics = [];
  const trapRadar = [];

  for (const m of matches) {
    // 1. Core 1X / X2 / Denmark Over 1.5 Candidate (short DC strictly 1.21–1.26; overall 1.20–1.28; ignore higher-priced X2)
    const coreBounds = getOddBoundsForMarket(m.coreTip.market);
    const coreExtraBlocks = [];
    if (!m.hasRealStandings && !m.scouting?.backedProfile) {
      coreExtraBlocks.push('Missing live league standings data');
    }
    if (m.amg && !m.amg.shieldPassed && m.amg.votesForPick < 3) {
      coreExtraBlocks.push(`AMG Shield/Consensus blocked (${m.amg.shieldReasons?.[0] || `${m.amg.votesForPick}/5 votes`})`);
    }
    const coreGate = evaluateZeroMistakeGate({
      match: m,
      strategy: 'CORE_21E',
      market: m.coreTip.market,
      odd: m.coreTip.pickOdd,
      modelProb: m.coreTip.modelProb,
      minProbFloor: m.coreTip.market === 'Over 1.5 Goals' ? 0.75 : 0.74,
      minOddFloor: coreBounds.min,
      maxOddCap: coreBounds.max,
      maxMatchFails: 1,
      maxEntropyPct: 96.0,
      requireSupremeCore: true,
      evMode,
      autoBankroll,
      extraBlockedReasons: coreExtraBlocks,
    });
    allCandidates.push(coreGate);

    // 2. 5-Min & 10-Min Slow-Start Interval Terminal (Slow-start leagues, non-cup, o1 >= 1.40, system odds 1.20–1.28)
    if (m.slowStartEligible && !m.isCup && m.odds.home >= 1.40) {
      const gate10m = evaluateZeroMistakeGate({
        match: m,
        strategy: 'INTERVAL_10M',
        market: '10-Min Draw (00:00–09:59)',
        odd: m.odds.draw10m,
        modelProb: m.slowStart.p10mDraw,
        minProbFloor: 0.80,
        minOddFloor: SYSTEM_ODD_BANDS.OVERALL.min,
        maxOddCap: SYSTEM_ODD_BANDS.OVERALL.max,
        evMode,
        autoBankroll,
      });
      const gate5m = evaluateZeroMistakeGate({
        match: m,
        strategy: 'INTERVAL_5M',
        market: '5-Min Under 0.5 (00:00–04:59)',
        odd: m.odds.under05_5m,
        modelProb: m.slowStart.p5mUnder05,
        minProbFloor: 0.85,
        minOddFloor: SYSTEM_ODD_BANDS.OVERALL.min,
        maxOddCap: SYSTEM_ODD_BANDS.OVERALL.max,
        evMode,
        autoBankroll,
      });
      slowStartPlays.push({
        match: m,
        play10m: gate10m,
        play5m: gate5m,
        earlyGoalPct: round((m.leagueEarlyRate || 0.074) * 100, 1),
      });
    }

    // 3. Goal-Safety Step-Down (Ex-O2.5 -> O1.5, Ex-O1.5 -> O0.5 Live) & Universal 0-0 HT Pivot
    const hasT1 = Boolean(m.scouting.stepDownT1);
    const hasT2 = Boolean(m.scouting.stepDownT2);
    const hasUniversalHtPivot = m.dixonColes.combinedXg >= 2.60;

    if (hasT1 || hasT2 || hasUniversalHtPivot) {
      let stepMarket = 'Over 1.5 Goals (Ex-O2.5)';
      let stepOdd = m.odds.over15;
      let stepProb = m.dixonColes.pO15;
      let floor = 0.78;
      let badge = 'Universal 0–0 HT Pivot (xG ≥ 2.60)';
      const liveExtraBlocks = [];

      const totalShots = (m.liveBoxscore?.homeShots || 0) + (m.liveBoxscore?.awayShots || 0);
      const totalSot = (m.liveBoxscore?.homeSot || 0) + (m.liveBoxscore?.awaySot || 0);
      const passesPressure = !m.liveBoxscore?.hasLiveStats || totalShots >= 7 || totalSot >= 3;

      if (hasT1 && m.dixonColes.combinedXg >= 2.65) {
        stepMarket = 'Over 1.5 Goals (Tier 1 Step-Down)';
        stepOdd = m.odds.over15;
        stepProb = m.dixonColes.pO15;
        floor = 0.78;
        badge = `${m.scouting.stepDownT1.record} → O1.5`;
      } else if (hasT2) {
        stepMarket = 'Live Over 0.5 (20\'-30\' 0-0 ≥ 1.20)';
        const isLiveWindow = m.status === 'LIVE' && m.minute >= 20 && m.homeScore === 0 && m.awayScore === 0;
        stepOdd = m.odds.over05;
        stepProb = m.dixonColes.pO05;
        floor = 0.85;
        badge = `${m.scouting.stepDownT2.record} → Live O0.5`;
        if (!isLiveWindow) liveExtraBlocks.push('Awaiting Live 20\'-30\' 0-0 window');
        else if (!passesPressure) liveExtraBlocks.push(`Dead-Game Filter (${totalShots} shots / ${totalSot} SoT)`);
      } else {
        stepMarket = '0–0 HT Pivot → 2H Over 0.5';
        stepOdd = m.odds.secondHalfO05;
        stepProb = m.halfSplit.p2hOver05;
        floor = 0.75;
        const isHtZeroZeroWindow = m.status === 'LIVE' && m.homeScore === 0 && m.awayScore === 0 && m.minute >= 40 && m.minute <= 58;
        if (!m.odds.hasReal2HO05Odd) {
          liveExtraBlocks.push('No live Football.com 2H O0.5 odd');
        }
        if (!isHtZeroZeroWindow) {
          liveExtraBlocks.push('Awaiting Live 0-0 Half-Time (40\'-58\')');
        } else if (!passesPressure) {
          liveExtraBlocks.push(`Dead-Game Filter (${totalShots} shots / ${totalSot} SoT)`);
        }
      }

      const stepBounds = getOddBoundsForMarket(stepMarket);
      const stepGate = evaluateZeroMistakeGate({
        match: m,
        strategy: 'STEP_DOWN',
        market: stepMarket,
        odd: stepOdd,
        modelProb: stepProb,
        minProbFloor: floor,
        minOddFloor: stepBounds.min,
        maxOddCap: stepBounds.max,
        evMode,
        autoBankroll,
        extraBlockedReasons: liveExtraBlocks,
      });

      stepDownPlays.push({
        match: m,
        gate: stepGate,
        badge,
        combinedXg: m.dixonColes.combinedXg,
        lowBlockShield: Boolean(m.scouting.stepDownT2?.lowBlockWarning),
        isLiveTriggerArmed: m.status === 'LIVE' && m.homeScore === 0 && m.awayScore === 0 && m.minute >= 20 && passesPressure,
      });
      if (stepGate.passedAll6) allCandidates.push(stepGate);
    }

    // 4. 2H > 1H Highest Scoring Terminal (11 Verified Anchor Clubs; Exeter City Excluded)
    if (m.scouting.secondHalfAnchor) {
      const anchor = m.scouting.secondHalfAnchor;
      const passes1HCeiling = m.halfSplit.lambda1H < 1.10;
      const passes2HFloor = m.halfSplit.p2hOver05 >= 0.80;
      const isHtZeroZero = m.status === 'LIVE' && m.homeScore === 0 && m.awayScore === 0 && m.minute >= 40 && m.minute <= 58;
      const secondHalfExtraBlocks = [];

      if (isHtZeroZero) {
        if (!m.odds.hasReal2HO05Odd) secondHalfExtraBlocks.push('No live Football.com 2H O0.5 odd');
      } else {
        if (!m.odds.hasReal2HOdd) secondHalfExtraBlocks.push('No live Football.com 2H > 1H odd');
        if (!passes1HCeiling) secondHalfExtraBlocks.push(`1H xG ${m.halfSplit.lambda1H} ≥ 1.10 ceiling`);
        if (!passes2HFloor) secondHalfExtraBlocks.push(`2H O0.5 ${m.halfSplit.p2hOver05Pct}% < 80% floor`);
        if (!m.hasRealStandings && !m.scouting.homeProfile && !m.scouting.awayProfile) {
          secondHalfExtraBlocks.push('Missing live standings/team profile');
        }
        if (anchor.tieRisk === 'HIGH') {
          secondHalfExtraBlocks.push('High Equal/Tie trap — wait for 0-0 HT Pivot');
        }
      }

      const gate2H = evaluateZeroMistakeGate({
        match: m,
        strategy: 'SECOND_HALF',
        market: isHtZeroZero ? '0–0 HT Pivot → 2H Over 0.5' : '2nd Half Highest Scoring (2H > 1H)',
        odd: isHtZeroZero ? m.odds.secondHalfO05 : m.odds.secondHalfGt1H,
        modelProb: isHtZeroZero ? m.halfSplit.p2hOver05 : m.halfSplit.p2hGt1h,
        minProbFloor: isHtZeroZero ? 0.78 : 0.52,
        minOddFloor: SYSTEM_ODD_BANDS.OVERALL.min,
        maxOddCap: SYSTEM_ODD_BANDS.OVERALL.max,
        evMode: isHtZeroZero ? evMode : 'STRICT_5', // Require >= +5% EV on 2H>1H props
        autoBankroll,
        extraBlockedReasons: secondHalfExtraBlocks,
      });

      secondHalfPlays.push({
        match: m,
        anchor,
        gate: gate2H,
        passes1HCeiling,
        passes2HFloor,
        isHtZeroZero,
        halfSplit: m.halfSplit,
      });
      if (gate2H.passedAll6) allCandidates.push(gate2H);
    }

    // 5. Smart Cash 4/4 Monitor
    smartCashBoard.push(evaluateSmartCash4of4(m));

    // 6. Steam Forensics
    steamForensics.push(classifySteamForensics(m));

    // 7. Trap Radar
    const trap = evaluateTrapRadar(m);
    if (trap) trapRadar.push(trap);
  }

  // Sort Bet Now (Peak Qualifying Plays only): 4/4 Smart Cash first, SUPREME LOCK next, then highest Shin EV
  const betNow = allCandidates
    .filter((c) => c.passedAll6)
    .sort((a, b) => {
      const scDiff = (b.isSmartCash4of4 ? 1 : 0) - (a.isSmartCash4of4 ? 1 : 0);
      if (scDiff !== 0) return scDiff;
      const supDiff = (b.tier === 'SUPREME LOCK' ? 1 : 0) - (a.tier === 'SUPREME LOCK' ? 1 : 0);
      if (supDiff !== 0) return supDiff;
      return b.evPct - a.evPct;
    });

  const sniperWatchlist = allCandidates
    .filter((c) => !c.passedAll6)
    .sort((a, b) => {
      if (a.status === 'WATCHING_30S' && b.status !== 'WATCHING_30S') return -1;
      if (b.status === 'WATCHING_30S' && a.status !== 'WATCHING_30S') return 1;
      return b.evPct - a.evPct;
    });

  // #1 Highest-EV Match 5x5 Dixon-Coles Scoreline Heatmap Spotlight (prefer clean matches inside active odds band)
  const spotlightMatch =
    [...matches].sort((a, b) => {
      const aClean = a.audit21.teamFailCount === 0 ? 1 : 0;
      const bClean = b.audit21.teamFailCount === 0 ? 1 : 0;
      if (bClean !== aClean) return bClean - aClean;
      const aBounds = getOddBoundsForMarket(a.coreTip.market);
      const bBounds = getOddBoundsForMarket(b.coreTip.market);
      const aInBand = a.coreTip.pickOdd >= aBounds.min && a.coreTip.pickOdd <= aBounds.max ? 1 : 0;
      const bInBand = b.coreTip.pickOdd >= bBounds.min && b.coreTip.pickOdd <= bBounds.max ? 1 : 0;
      if (bInBand !== aInBand) return bInBand - aInBand;
      return b.coreTip.evPct - a.coreTip.evPct;
    })[0] || null;

  const smartCashAlerts = smartCashBoard.filter((s) => s.isSmartCash4of4);
  const liveGames = matches.filter((m) => m.status === 'LIVE');
  const droppingOdds = steamForensics
    .filter((s) => s.dropPct >= 1.5 || s.mlDropPct >= 2.5)
    .sort((a, b) => b.dropPct - a.dropPct);
  const handicapBets = matches
    .filter((m) => m.amg.handicap.isValue || m.coreTip.evPct >= 1.5)
    .sort((a, b) => b.coreTip.evPct - a.coreTip.evPct);

  return {
    betNow,
    sniperWatchlist,
    spotlightMatch,
    smartCashBoard: smartCashBoard.sort((a, b) => b.score - a.score || b.velocity20mPct - a.velocity20mPct),
    smartCashAlerts,
    slowStartPlays,
    stepDownPlays,
    secondHalfPlays,
    steamForensics,
    trapRadar,
    amgScanners: {
      liveGames,
      droppingOdds,
      mismatchTraps: trapRadar.filter((t) => t.isMismatch),
      handicapBets,
    },
  };
}
