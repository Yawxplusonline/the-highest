/**
 * THE HIGHEST — AMG 5-Engine Consensus Prediction Model & Mistake-Free Shield
 * Implements Abradakabra Money God (AMG) core intelligence fused seamlessly into THE HIGHEST:
 *  - Engine 1: Opta Form & Venue Split (10-game adjusted Win% + Home/Away split)
 *  - Engine 2: Run-In & Schedule Trajectory (GAIN_BLUE surge vs DROP_RED regression vs NEUTRAL)
 *  - Engine 3: Live Standings PPG Power (overall PPG, Home vs Away PPG, rank differential)
 *  - Engine 4: Bookmaker Fair-Odds / Implied Pricing (Shin vig-free lean)
 *  - Engine 5: Dropping Odds / Sharp Money Flow (dropPct >= 1.5% from open to live)
 *  - Consensus: UNANIMOUS (4/5 or 5/5) vs RECONCILED (3/5 or split)
 *  - Mistake-Free Shield: DAILY_LOCK (2.0u-3.0u), VERIFIED_VALUE (1.0u-1.5u), MISTAKE_SHIELD_SKIP (0.0u)
 *  - 5 Live Scanners: In-Play Live, Dropping Odds, Bookmaker Trap & Mismatch, Winning Handicap & Value, PPG Matrix
 */

import { clamp, round } from './quant.js';
import { getOddBoundsForMarket } from './constants.js';

export function computeAmg5EngineConsensus({
  league,
  homeStats,
  awayStats,
  shin,
  odds,
  steam,
  dixonColes,
}) {
  const hWinPct = Number(homeStats?.homeWinPct ?? homeStats?.winPct ?? 52);
  const aWinPct = Number(awayStats?.awayWinPct ?? awayStats?.winPct ?? 36);
  const hAdjPct = Number(homeStats?.form10WinPct ?? hWinPct);
  const aAdjPct = Number(awayStats?.form10WinPct ?? aWinPct);

  const hTrajectory = homeStats?.trajectory || 'NEUTRAL'; // GAIN_BLUE | DROP_RED | NEUTRAL
  const aTrajectory = awayStats?.trajectory || 'NEUTRAL';

  const hPpg = Number(homeStats?.ppg ?? 1.45);
  const aPpg = Number(awayStats?.ppg ?? 1.25);
  const hRank = Number(homeStats?.rank ?? 8);
  const aRank = Number(awayStats?.rank ?? 11);

  const engines = [];

  // Engine 1: Opta Form & Venue Split
  let e1Vote = 'NEUTRAL';
  if (hAdjPct >= aAdjPct + 10) e1Vote = 'HOME';
  else if (aAdjPct >= hAdjPct + 10) e1Vote = 'AWAY';
  engines.push({
    id: 'AMG-1',
    name: 'Opta Form & Venue Split',
    vote: e1Vote,
    detail: `Home ${round(hAdjPct, 0)}% vs Away ${round(aAdjPct, 0)}%`,
  });

  // Engine 2: Run-In & Schedule Trajectory
  let e2Vote = 'NEUTRAL';
  if (hTrajectory === 'GAIN_BLUE' && aTrajectory !== 'GAIN_BLUE') e2Vote = 'HOME';
  else if (aTrajectory === 'GAIN_BLUE' && hTrajectory !== 'GAIN_BLUE') e2Vote = 'AWAY';
  else if (aTrajectory === 'DROP_RED' && hTrajectory !== 'DROP_RED') e2Vote = 'HOME';
  else if (hTrajectory === 'DROP_RED' && aTrajectory !== 'DROP_RED') e2Vote = 'AWAY';
  engines.push({
    id: 'AMG-2',
    name: 'Run-In & Schedule Trajectory',
    vote: e2Vote,
    detail: `Home ${hTrajectory} · Away ${aTrajectory}`,
  });

  // Engine 3: Live Standings PPG Power
  let e3Vote = 'NEUTRAL';
  const ppgDiff = round(hPpg - aPpg, 2);
  if (ppgDiff >= 0.25 || (ppgDiff >= 0.12 && aRank - hRank >= 3)) e3Vote = 'HOME';
  else if (ppgDiff <= -0.25 || (ppgDiff <= -0.12 && hRank - aRank >= 3)) e3Vote = 'AWAY';
  engines.push({
    id: 'AMG-3',
    name: 'Live Standings PPG Power',
    vote: e3Vote,
    detail: `PPG ${hPpg.toFixed(2)} (#${hRank}) vs ${aPpg.toFixed(2)} (#${aRank})`,
  });

  // Engine 4: Bookmaker Fair-Odds / Implied Pricing (Shin vig-free)
  let e4Vote = 'NEUTRAL';
  if (shin.p1 >= shin.p2 + 0.08) e4Vote = 'HOME';
  else if (shin.p2 >= shin.p1 + 0.08) e4Vote = 'AWAY';
  engines.push({
    id: 'AMG-4',
    name: 'Bookmaker Fair-Odds Pricing',
    vote: e4Vote,
    detail: `Shin 1X ${round((shin.p1 + shin.pX) * 100, 1)}% · X2 ${round((shin.p2 + shin.pX) * 100, 1)}%`,
  });

  // Engine 5: Dropping Odds / Sharp Money Flow (dropPct >= 1.5%)
  const drop1X = Number(steam?.drop1XPct ?? 0);
  const dropX2 = Number(steam?.dropX2Pct ?? 0);
  const dropH = Number(steam?.dropHomePct ?? 0);
  const dropA = Number(steam?.dropAwayPct ?? 0);
  let e5Vote = 'NEUTRAL';
  if (Math.max(drop1X, dropH) >= 1.5 && Math.max(drop1X, dropH) >= Math.max(dropX2, dropA)) e5Vote = 'HOME';
  else if (Math.max(dropX2, dropA) >= 1.5 && Math.max(dropX2, dropA) > Math.max(drop1X, dropH)) e5Vote = 'AWAY';
  engines.push({
    id: 'AMG-5',
    name: 'Dropping Odds / Sharp Steam',
    vote: e5Vote,
    detail: `Home/1X drop ${round(Math.max(drop1X, dropH), 1)}% · Away/X2 drop ${round(Math.max(dropX2, dropA), 1)}%`,
  });

  const homeVotes = engines.filter((e) => e.vote === 'HOME').length;
  const awayVotes = engines.filter((e) => e.vote === 'AWAY').length;

  // Determine recommended market respecting Denmark-Only Over 1.5 Rule
  const isDenmark = league?.id === 'denmark2' || league?.marketMode === 'OVER_1_5_EXCLUSIVE';
  const avgO25 = Number(homeStats?.o25Pct ?? 54) * 0.5 + Number(awayStats?.o25Pct ?? 54) * 0.5;

  let pickSide = homeVotes >= awayVotes ? 'HOME' : 'AWAY';
  let market = pickSide === 'HOME' ? '1X' : 'X2';
  let bookieOdd = pickSide === 'HOME' ? Number(odds?.dc1X || 1.28) : Number(odds?.dcX2 || 1.38);
  let baseProb = pickSide === 'HOME' ? dixonColes.p1X : dixonColes.pX2;

  if (isDenmark) {
    market = 'Over 1.5 Goals';
    pickSide = 'GOALS';
    bookieOdd = Number(odds?.over15 || 1.26);
    baseProb = dixonColes.pO15;
  }

  const votesForPick = pickSide === 'GOALS' ? Math.max(homeVotes, awayVotes, avgO25 >= 58 ? 4 : 3) : (pickSide === 'HOME' ? homeVotes : awayVotes);
  const votesAgainstPick = pickSide === 'GOALS' ? (avgO25 < 50 ? 2 : 0) : (pickSide === 'HOME' ? awayVotes : homeVotes);

  const consensus = votesForPick >= 4 ? 'UNANIMOUS' : 'RECONCILED';

  // AMG Model Probability formula: clamp(baseProb + (votesForPick - votesAgainstPick) * 0.02, 0.20, 0.90)
  const modelProb = clamp(baseProb + (votesForPick - votesAgainstPick) * 0.015, 0.20, 0.92);
  const confidencePct = round(modelProb * 100, 1);
  const fairOdd = round(1 / modelProb, 2);
  const evPct = round((modelProb * bookieOdd - 1) * 100, 2);

  // Mistake-Free Shield checks
  const backedTrajectory = pickSide === 'HOME' ? hTrajectory : pickSide === 'AWAY' ? aTrajectory : 'NEUTRAL';
  const shieldReasons = [];

  if (backedTrajectory === 'DROP_RED') {
    shieldReasons.push('Backed side carries DROP_RED Run-In regression risk');
  }
  if (evPct < 0) {
    shieldReasons.push(`Negative Expected Value (${evPct.toFixed(1)}% < 0%)`);
  }
  const oddBounds = getOddBoundsForMarket(market);
  if (bookieOdd < oddBounds.min) {
    shieldReasons.push(`${market} odd (${bookieOdd.toFixed(2)}) below ${oddBounds.min.toFixed(2)} floor`);
  }
  if (bookieOdd > oddBounds.max) {
    shieldReasons.push(`${market} odd (${bookieOdd.toFixed(2)}) exceeds ${oddBounds.max.toFixed(2)} cap (ignored)`);
  }
  if (pickSide !== 'GOALS' && votesForPick <= 2 && votesAgainstPick >= 2) {
    shieldReasons.push(`Split Engine Coin-Flip (${votesForPick}/5 vs ${votesAgainstPick}/5)`);
  }
  if (confidencePct < 68) {
    shieldReasons.push(`Below Probability Floor (${confidencePct}% < 68%)`);
  }

  let shieldTier = 'MISTAKE_SHIELD_SKIP';
  let autoStakeUnits = 0.0;
  const b = Math.max(0.01, bookieOdd - 1);
  const fullKelly = (modelProb * b - (1 - modelProb)) / b;
  const qKellyPct = fullKelly > 0 ? clamp(0.25 * fullKelly * 100, 1.0, 5.0) : 0;

  if (shieldReasons.length === 0) {
    if (consensus === 'UNANIMOUS' && evPct >= 2.0 && confidencePct >= 74 && bookieOdd >= oddBounds.min && bookieOdd <= oddBounds.max) {
      shieldTier = 'DAILY_LOCK';
      autoStakeUnits = round(clamp(2.0 + (qKellyPct / 5.0) * 1.0, 2.0, 3.0), 2);
    } else {
      shieldTier = 'VERIFIED_VALUE';
      autoStakeUnits = round(clamp(1.0 + (qKellyPct / 5.0) * 0.5, 1.0, 1.5), 2);
    }
  }

  const expectedProfitUnits = round(autoStakeUnits * (evPct / 100), 3);

  // Bookmaker Trap & Mismatch Scanner logic
  const isHomePpgTrap = hPpg >= 1.45 && hTrajectory !== 'DROP_RED' && Number(odds?.dc1X || 1.2) >= 1.38 && Number(odds?.home || 2.0) >= 2.25;
  const isAwayPpgTrap = aPpg >= 1.45 && aTrajectory !== 'DROP_RED' && Number(odds?.dcX2 || 1.2) >= 1.40 && Number(odds?.away || 2.0) >= 2.35;
  const mismatchScanner = isHomePpgTrap
    ? { flagged: true, side: 'HOME', label: 'Inverted Home PPG Mismatch', detail: `Home ${hPpg.toFixed(2)} PPG priced @ ${Number(odds.home).toFixed(2)} (1X @ ${Number(odds.dc1X).toFixed(2)})` }
    : isAwayPpgTrap
      ? { flagged: true, side: 'AWAY', label: 'Inverted Away PPG Mismatch', detail: `Away ${aPpg.toFixed(2)} PPG priced @ ${Number(odds.away).toFixed(2)} (X2 @ ${Number(odds.dcX2).toFixed(2)})` }
      : { flagged: false, side: null, label: 'Market Aligned', detail: 'Odds aligned with live standings PPG.' };

  // Winning Handicap (+0.5 / Asian) value summary
  const handicapLine = pickSide === 'HOME' ? `${homeStats?.shortName || 'Home'} +0.5 AH` : pickSide === 'AWAY' ? `${awayStats?.shortName || 'Away'} +0.5 AH` : 'Over 1.5 Goals';
  const handicapValue = evPct >= 1.5 && shieldReasons.length === 0;

  return {
    engines,
    homeVotes,
    awayVotes,
    votesForPick,
    votesAgainstPick,
    consensus,
    market,
    pickSide,
    bookieOdd: round(bookieOdd, 2),
    fairOdd,
    modelProb: round(modelProb, 4),
    confidencePct,
    evPct,
    shieldTier,
    shieldPassed: shieldReasons.length === 0,
    shieldReasons,
    autoStakeUnits,
    qKellyPct: round(qKellyPct, 2),
    expectedProfitUnits,
    homeTrajectory: hTrajectory,
    awayTrajectory: aTrajectory,
    ppgDelta: ppgDiff,
    mismatchScanner,
    handicap: {
      line: handicapLine,
      odd: round(bookieOdd, 2),
      evPct,
      isValue: handicapValue,
    },
  };
}
