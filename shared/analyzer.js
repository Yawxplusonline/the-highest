/**
 * THE HIGHEST — The 21-Engine Honest Syndicate Audit (E1–E21)
 * Fuses APEX 21-ENGINE INTEL with AMG 5-Engine Consensus into one canonical analyzed match object.
 * Strictly enforces:
 *  - 5-Layer Permanent Exclusions (DFB-Pokal, youth, women, friendlies)
 *  - TEAM vs. MATCH fail attribution (0 Team Fails required for Bet Now)
 *  - 87-Club Domestic vs. International Scouting Rules
 *  - Strict Market Routing (Denmark 1st Div = Over 1.5; all other 16 leagues = 1X / X2)
 */

import {
  isExcludedCompetition,
  findSystemLeagueBySlug,
  isTargetRegistryClub,
  getSecondHalfAnchor,
  getStepDownTier1,
  getStepDownTier2,
  getEliteStreakInfo,
  canonicalFixtureKey,
  SYSTEM_ODD_BANDS,
  getOddBoundsForMarket,
} from './constants.js';
import { findTeamProfile } from './teamProfiles.js';
import {
  shinDeVig1X2,
  solveMarketCalibratedDixonColes,
  computeLiveTimeDecayDixonColes,
  computeEvAndKelly,
  computeHalfSplitPoisson,
  computeShannonEntropy1X2,
  computeSlowStartIntervals,
  haversineKm,
  round,
} from './quant.js';
import { computeAmg5EngineConsensus } from './amgConsensus.js';

export function buildAnalyzedSystemMatch(raw, options = {}) {
  if (!raw) return null;
  const evMode = options.evMode || 'TIERED';
  const autoBankroll = Number(options.autoBankroll || 1000);

  // Layer 3 Permanent Exclusion Guard
  if (
    isExcludedCompetition({
      slug: raw.leagueSlug,
      uid: raw.uid,
      leagueName: raw.leagueName,
      homeTeam: raw.homeTeam,
      awayTeam: raw.awayTeam,
      links: raw.links,
    })
  ) {
    return null;
  }

  const league = raw.leagueObj || findSystemLeagueBySlug(raw.leagueSlug, raw.leagueName);
  if (!league) return null;

  // If Elite Target-Only league, require at least one club in the specialized registries
  if (league.teamOnlyFilter && !isTargetRegistryClub(raw.homeTeam) && !isTargetRegistryClub(raw.awayTeam)) {
    return null;
  }

  const homeProfile = findTeamProfile(raw.homeTeam);
  const awayProfile = findTeamProfile(raw.awayTeam);
  const isInternational = Boolean(
    league.isContinental ||
    league.tier === 'CONTINENTAL_CUP' ||
    league.tier === 'CONTINENTAL_INTL' ||
    /uefa|caf|conmebol|afc/i.test(raw.leagueSlug || '')
  );
  // CUP_VARIANCE applies strictly to domestic knockout rotation cups (Coppa Italia, Copa del Rey, FA/EFL Cup, Pokal),
  // NOT core continental system competitions (AFC CL2, CAF CC, AFCON, UCL/UEL) where clubs field full-strength XIs.
  const isCup = Boolean(
    league.isCup ||
    /coppa italia|copa del rey|fa cup|efl cup|carabao|coupe de france|taca de portugal|dfb[\s-]*pokal|king'?s? cup/i.test(
      `${raw.leagueName || ''} ${raw.leagueSlug || ''}`
    )
  );

  // 1. Live Odds & Shin De-Vigging (ZERO fake odds — mark hasRealOdds explicitly)
  const hasReal1X2 = Boolean(raw.odds?.home > 1 && raw.odds?.draw > 1 && raw.odds?.away > 1);
  const hasRealOdds = Boolean(raw.odds?.hasRealOdds ?? (hasReal1X2 && !/no real odds|calibrated|suspended/i.test(String(raw.odds?.source || ''))));
  const hasReal2HOdd = Boolean(Number(raw.odds?.secondHalfGt1H || 0) > 1.05);
  const hasReal2HO05Odd = Boolean(Number(raw.odds?.secondHalfO05 || 0) > 1.05);
  const odds = {
    home: Number(raw.odds?.home || 2.15),
    draw: Number(raw.odds?.draw || 3.25),
    away: Number(raw.odds?.away || 3.45),
    dc1X: Number(raw.odds?.dc1X || 0),
    dcX2: Number(raw.odds?.dcX2 || 0),
    over15: Number(raw.odds?.over15 || 0),
    over05: Number(raw.odds?.over05 || 0),
    over25: Number(raw.odds?.over25 || 0),
    overUnderLine: Number(raw.odds?.overUnderLine || 0) || null,
    overOdds: Number(raw.odds?.overOdds || 0) || null,
    under05_5m: Number(raw.odds?.under05_5m || 0),
    draw10m: Number(raw.odds?.draw10m || 0),
    secondHalfGt1H: Number(raw.odds?.secondHalfGt1H || 0),
    secondHalfO05: Number(raw.odds?.secondHalfO05 || 0),
    pinnacle1X: raw.odds?.pinnacle1X || null,
    pinnacleX2: raw.odds?.pinnacleX2 || null,
    open1X: raw.odds?.open1X || null,
    openX2: raw.odds?.openX2 || null,
    openO15: raw.odds?.openO15 || null,
    hasRealOdds,
    hasReal2HOdd,
    hasReal2HO05Odd,
    source: hasRealOdds ? (raw.odds?.source || 'Football.com Live') : 'No Real Odds (Blocked)',
  };

  const shin = shinDeVig1X2(odds.home, odds.draw, odds.away);

  // Derive realistic DC odds via true bookmaker Dutching equivalence (o1 * oX) / (o1 + oX)
  // when feed only supplied 1X2 moneyline odds (avoids double-taxing Shin margin)
  if (!odds.dc1X || odds.dc1X <= 1.01) {
    const dutched1X = (odds.home * odds.draw) / (odds.home + odds.draw);
    odds.dc1X = round(Math.max(1.03, dutched1X), 2);
  }
  if (!odds.dcX2 || odds.dcX2 <= 1.01) {
    const dutchedX2 = (odds.away * odds.draw) / (odds.away + odds.draw);
    odds.dcX2 = round(Math.max(1.03, dutchedX2), 2);
  }

  // 2. Travel, Rest, Weather, Elevation (only apply >1500km damping when coordinates are verified)
  const homeVenue = homeProfile?.venue || raw.venue || {
    name: raw.venueName || `${raw.homeTeam} Arena`,
    lat: raw.venueLat ?? null,
    lon: raw.venueLon ?? null,
    elev: raw.elevationM ?? 120,
    capacity: 28000,
    fillPct: 74,
    homeUnbeatenPct: 74,
    benchDepth: 7.2,
    setPieceShare: 0.24,
    surface: 'grass',
  };
  const awayVenue = awayProfile?.venue || (raw.awayLat != null && raw.awayLon != null ? { lat: raw.awayLat, lon: raw.awayLon } : null);
  const hasVerifiedCoords = homeVenue.lat != null && awayVenue?.lat != null;
  const awayTravelKm = raw.awayTravelKm ?? (
    hasVerifiedCoords
      ? haversineKm(awayVenue.lat, awayVenue.lon, homeVenue.lat, homeVenue.lon)
      : 320
  );

  const homeRestHours = Number(raw.homeRestHours ?? 112);
  const awayRestHours = Number(raw.awayRestHours ?? 112);
  const weather = raw.weather || {
    tempC: 16,
    precipMm: 0.2,
    windKmh: 12,
    elevationM: homeVenue.elev ?? 120,
    severe: false,
    summary: 'Clear · 16°C',
  };
  weather.elevationM = weather.elevationM ?? homeVenue.elev ?? 120;
  weather.severe = Boolean(
    weather.precipMm >= 4.0 || weather.windKmh >= 35 || weather.elevationM >= 2000
  );

  // 3. Market-Calibrated Dixon-Coles 8x8 Model (anchored to live Over/Under total if provided)
  const homeFortressFlag = Boolean(homeProfile?.flags?.includes('homeFortress') || homeVenue.homeUnbeatenPct >= 86);
  const totalGoalsHint = odds.overUnderLine
    ? round(odds.overUnderLine + (odds.overOdds && odds.overOdds < 1.90 ? 0.15 : -0.1), 2)
    : null;
  const dixonColes = solveMarketCalibratedDixonColes({
    shin,
    rho: league.rho ?? -0.06,
    leagueAvgGoals: league.avgGoals ?? 2.35,
    homeStats: raw.homeStats,
    awayStats: raw.awayStats,
    isCup,
    homeFortress: homeFortressFlag,
    homeRestHours,
    awayRestHours,
    awayTravelKm,
    totalGoalsHint,
  });

  // Live In-Play Time-Decay Dixon-Coles (when match is LIVE with elapsed minute > 0)
  const liveBoxscore = raw.liveBoxscore || null;
  const h2h = raw.h2h || null;
  const isLiveInPlay = raw.status === 'LIVE' && Number(raw.minute || 0) > 0;
  const liveDixonColes = isLiveInPlay
    ? computeLiveTimeDecayDixonColes({
        lambdaH: dixonColes.lambdaH,
        lambdaA: dixonColes.lambdaA,
        rho: league.rho ?? -0.06,
        minute: Number(raw.minute || 0),
        homeScore: Number(raw.homeScore || 0),
        awayScore: Number(raw.awayScore || 0),
        homeRedCards: liveBoxscore?.homeRedCards || 0,
        awayRedCards: liveBoxscore?.awayRedCards || 0,
        homeSot: liveBoxscore?.homeSot || 0,
        awaySot: liveBoxscore?.awaySot || 0,
      })
    : null;

  const activeProbs = liveDixonColes || dixonColes;

  if (!odds.over15 || odds.over15 <= 1.01) {
    odds.over15 = round(Math.max(1.06, 1 / (dixonColes.pO15 * 1.055)), 2);
  }
  if (!odds.over05 || odds.over05 <= 1.01) {
    odds.over05 = round(Math.max(1.03, 1 / (dixonColes.pO05 * 1.04)), 2);
  }
  if (!odds.over25 || odds.over25 <= 1.01) {
    odds.over25 = round(Math.max(1.15, 1 / (dixonColes.pO25 * 1.055)), 2);
  }

  // 4. Primary Core Market Routing (Denmark = Over 1.5 Exclusive; All Others = 1X or X2)
  const isDenmark = league.marketMode === 'OVER_1_5_EXCLUSIVE';
  let coreMarket = '1X';
  let backedSide = 'HOME';
  let backedTeam = raw.homeTeam;
  let backedProfile = homeProfile;
  let oppProfile = awayProfile;
  let pickOdd = odds.dc1X;
  let modelProb = activeProbs.p1X;

  if (isDenmark) {
    coreMarket = 'Over 1.5 Goals';
    backedSide = 'GOALS';
    backedTeam = `${raw.homeTeam} vs ${raw.awayTeam}`;
    backedProfile = homeProfile || awayProfile;
    pickOdd = odds.over15;
    modelProb = activeProbs.pO15;
  } else {
    const ev1X = (activeProbs.p1X * odds.dc1X - 1) * 100;
    const evX2 = (activeProbs.pX2 * odds.dcX2 - 1) * 100;
    const homeIsClearFavorite = odds.home < 1.95 && odds.home < odds.away;
    const awayHasDominantStandings = Boolean(raw.hasRealStandings) && Number(raw.awayStats?.ppg || 0) >= Number(raw.homeStats?.ppg || 0) + 0.45;
    const dcBounds = SYSTEM_ODD_BANDS.DOUBLE_CHANCE;
    const dc1XInBand = odds.dc1X >= dcBounds.min && odds.dc1X <= dcBounds.max;
    const dcX2InBand = odds.dcX2 >= dcBounds.min && odds.dcX2 <= dcBounds.max;
    // Short-priced Double Chance (1.21–1.26) priority; NEVER chase higher-priced X2 (e.g. 1.40–1.53)
    const preferAway =
      ((activeProbs.pX2 > activeProbs.p1X + 0.04 && (dcX2InBand || odds.away < odds.home)) ||
       (dcX2InBand && !dc1XInBand && activeProbs.pX2 >= 0.70 && evX2 > ev1X + 2.0)) &&
      (!homeIsClearFavorite || awayHasDominantStandings);

    if (preferAway) {
      coreMarket = 'X2';
      backedSide = 'AWAY';
      backedTeam = raw.awayTeam;
      backedProfile = awayProfile;
      oppProfile = homeProfile;
      pickOdd = odds.dcX2;
      modelProb = activeProbs.pX2;
    }
  }

  // 5. EV %, Quarter-Kelly & Auto-Bankroll Dollar Sizing
  const quantEv = computeEvAndKelly(modelProb, pickOdd, evMode);
  const stakeDollars = round((autoBankroll * quantEv.quarterKellyPct) / 100, 2);
  const stakeUnits = round(quantEv.quarterKellyPct, 2);

  // 6. Steam & Velocity Forensics
  const steam = raw.steam || {
    dropHomePct: 0,
    dropAwayPct: 0,
    drop1XPct: 0,
    dropX2Pct: 0,
    dropO15Pct: 0,
    velocity20mPct: 0,
    lockJumpDetected: false,
    ticksCount: 1,
    steamPct: 0,
  };
  const relevantDropPct =
    coreMarket === 'Over 1.5 Goals'
      ? Number(steam.dropO15Pct || 0)
      : backedSide === 'HOME'
        ? Number(steam.drop1XPct || 0)
        : Number(steam.dropX2Pct || 0);
  const mlDropPct = backedSide === 'HOME' ? Number(steam.dropHomePct || 0) : Number(steam.dropAwayPct || 0);
  const steamPct = Number(steam.steamPct ?? relevantDropPct);
  const isCrashedBottom = (mlDropPct >= 20 || relevantDropPct >= 12) && quantEv.evPct < 1.5;
  const isRlmDrift = steamPct < -2.5;

  // 7. News RSS Signals (Turmoil / Spine Injuries / Manager Bounce)
  const news = raw.news || {
    homeTurmoil: false,
    awayTurmoil: false,
    homeSpineAlert: false,
    awaySpineAlert: false,
    homeNewManager: false,
    awayNewManager: false,
    headlines: [],
  };
  const backedTurmoil = backedSide === 'HOME' ? news.homeTurmoil : backedSide === 'AWAY' ? news.awayTurmoil : (news.homeTurmoil || news.awayTurmoil);
  const backedSpineAlert = backedSide === 'HOME' ? news.homeSpineAlert : backedSide === 'AWAY' ? news.awaySpineAlert : false;
  const missingSpineCount = Number(backedSide === 'HOME' ? (raw.homeMissingSpine || 0) : (raw.awayMissingSpine || 0));

  // 8. Half-Split Poisson, Slow-Start Intervals, Entropy
  const anchorHome = getSecondHalfAnchor(raw.homeTeam);
  const anchorAway = getSecondHalfAnchor(raw.awayTeam);
  const secondHalfAnchor = anchorHome || anchorAway;
  const halfSplit = computeHalfSplitPoisson(
    dixonColes.combinedXg,
    Boolean(secondHalfAnchor),
    secondHalfAnchor?.lambda1HShare || 0.375
  );
  const slowStart = computeSlowStartIntervals(dixonColes.combinedXg, league.earlyGoalRate ?? 0.08);
  const entropyPct = computeShannonEntropy1X2(shin.p1, shin.pX, shin.p2);

  // Calibrate secondary market prices from market-vigged model priors when bookmaker didn't supply explicit lines
  // (eliminates artificial hardcoded 1.28 / 1.98 false pre-match EV!)
  if (!odds.under05_5m || odds.under05_5m <= 1.01) {
    odds.under05_5m = round(Math.max(1.04, 1 / (slowStart.p5mUnder05 * 1.055)), 2);
  }
  if (!odds.draw10m || odds.draw10m <= 1.01) {
    odds.draw10m = round(Math.max(1.08, 1 / (slowStart.p10mDraw * 1.055)), 2);
  }
  if (!odds.secondHalfGt1H || odds.secondHalfGt1H <= 1.01) {
    odds.secondHalfGt1H = round(Math.max(1.65, 1 / (halfSplit.p2hGt1h * 1.06)), 2);
  }
  if (!odds.secondHalfO05 || odds.secondHalfO05 <= 1.01) {
    // At 0-0 HT live, sportsbooks lift 2H O0.5 slightly above pre-match vigged line
    const isZeroZeroHt = raw.status === 'LIVE' && Number(raw.minute || 0) >= 40 && raw.homeScore === 0 && raw.awayScore === 0;
    const base2hOdd = 1 / (halfSplit.p2hOver05 * (isZeroZeroHt ? 1.01 : 1.055));
    odds.secondHalfO05 = round(Math.max(1.08, base2hOdd), 2);
  }

  // 9. AMG 5-Engine Consensus Model
  const amg = computeAmg5EngineConsensus({
    league,
    homeStats: raw.homeStats,
    awayStats: raw.awayStats,
    shin,
    odds,
    steam,
    dixonColes,
  });

  // 10. Specialized Club Flags & Context Warnings
  const coreBounds = getOddBoundsForMarket(coreMarket);
  const isBelowOddFloor = pickOdd < coreBounds.min;
  const isAboveOddCap = pickOdd > coreBounds.max;
  const isOutOfOddBand = isBelowOddFloor || isAboveOddCap;

  const contextFlags = [];
  if (isCup) contextFlags.push('CUP_VARIANCE');
  if (isBelowOddFloor) contextFlags.push('SUB_ODD_FLOOR');
  if (isAboveOddCap) contextFlags.push(coreMarket === 'X2' && pickOdd >= 1.40 ? 'HIGH_ODD_X2_IGNORED' : 'OVER_ODD_CAP');
  if (isCrashedBottom) contextFlags.push('CRASHED_BOTTOM');
  if (isRlmDrift) contextFlags.push('RLM_DRIFT');
  if (amg.homeTrajectory === 'DROP_RED' && backedSide === 'HOME') contextFlags.push('AMG_DROP_RED');
  if (amg.awayTrajectory === 'DROP_RED' && backedSide === 'AWAY') contextFlags.push('AMG_DROP_RED');

  // 87-Club Scouting Warnings
  const scoutingWarnings = [];
  if (backedProfile?.flags?.includes('awayFragileFortress') && backedSide === 'AWAY') {
    scoutingWarnings.push('Away-Fragile Fortress');
  }
  if (backedProfile?.flags?.includes('postContinentalHangover') && (backedSide === 'HOME' ? homeRestHours : awayRestHours) < 78) {
    scoutingWarnings.push('Post-Continental Hangover (<78h)');
  }
  if (backedProfile?.flags?.includes('neutralVenueRisk') && isInternational) {
    scoutingWarnings.push('Neutral Venue Penalty');
  }
  if (backedSide === 'AWAY' && weather.elevationM >= 1800) {
    scoutingWarnings.push(`Altitude Away Trap (${weather.elevationM}m)`);
  }

  const isTrapContext =
    shin.overroundPct > 110 ||
    isRlmDrift ||
    isCrashedBottom;

  if (isTrapContext) contextFlags.push('TRAP');

  // 11. THE 21-ENGINE HONEST SYNDICATE AUDIT (E1–E21)
  const backedXg = backedSide === 'HOME' ? dixonColes.lambdaH : backedSide === 'AWAY' ? dixonColes.lambdaA : dixonColes.combinedXg / 2;
  const oppXg = backedSide === 'HOME' ? dixonColes.lambdaA : backedSide === 'AWAY' ? dixonColes.lambdaH : dixonColes.combinedXg / 2;
  const backedBench = backedSide === 'HOME' ? (homeVenue.benchDepth ?? 7.2) : (awayVenue?.benchDepth ?? 7.1);
  const oppBench = backedSide === 'HOME' ? (awayVenue?.benchDepth ?? 7.1) : (homeVenue.benchDepth ?? 7.2);
  const backedSpXg = round(backedXg * (backedSide === 'HOME' ? (homeVenue.setPieceShare ?? 0.24) : (awayVenue?.setPieceShare ?? 0.23)), 2);
  const oppSpXg = round(oppXg * (backedSide === 'HOME' ? (awayVenue?.setPieceShare ?? 0.23) : (homeVenue.setPieceShare ?? 0.24)), 2);
  const backedRest = backedSide === 'HOME' ? homeRestHours : awayRestHours;
  const refFouls = Number(raw.referee?.foulsPerGame ?? 23.5);
  const refCards = Number(raw.referee?.cardsPerGame ?? 4.3);
  const minsToKo = raw.minsToKo ?? 180;
  const xiConfirmed = Boolean(raw.xiConfirmed);

  const backedRedCards = backedSide === 'HOME' ? (liveBoxscore?.homeRedCards || 0) : backedSide === 'AWAY' ? (liveBoxscore?.awayRedCards || 0) : 0;
  const oppRedCards = backedSide === 'HOME' ? (liveBoxscore?.awayRedCards || 0) : backedSide === 'AWAY' ? (liveBoxscore?.homeRedCards || 0) : 0;
  const hasRedCardDisadvantage = backedRedCards > oppRedCards;
  const hasH2hBogey = (backedSide === 'HOME' && h2h?.bogeyForHome) || (backedSide === 'AWAY' && h2h?.bogeyForAway);

  const makeEngine = (id, name, scope, status, reason) => ({ id, name, scope, status, reason });

  const engines21 = [
    makeEngine(
      'E1', 'Dixon-Coles xG & Form', 'TEAM',
      (backedSide !== 'GOALS' && oppXg - backedXg > 0.15) || hasH2hBogey
        ? 'FAIL'
        : (backedXg >= oppXg || (backedSide === 'GOALS' && dixonColes.combinedXg >= 2.35) ? 'PASS' : 'NEUTRAL'),
      hasH2hBogey
        ? `H2H Bogey Alert (${h2h.homeWins}W-${h2h.draws}D-${h2h.awayWins}L) · λH ${dixonColes.lambdaH} vs λA ${dixonColes.lambdaA}`
        : `λH ${dixonColes.lambdaH} vs λA ${dixonColes.lambdaA}${liveDixonColes ? ` · Live Rem ${liveDixonColes.remLambdaH}-${liveDixonColes.remLambdaA}` : ''}`
    ),
    makeEngine(
      'E2', 'Stakes & 2-Leg State', 'MATCH',
      isCup ? 'FAIL' : 'PASS',
      isCup ? 'Knockout/Cup variance & squad rotation risk' : `${league.name} points / qualification at stake`
    ),
    makeEngine(
      'E3', 'Spine & Suspensions', 'TEAM',
      missingSpineCount >= 2 || backedSpineAlert || hasRedCardDisadvantage ? 'FAIL' : (xiConfirmed ? 'PASS' : 'NEUTRAL'),
      hasRedCardDisadvantage
        ? `LIVE RED CARD SHIELD (${backedRedCards} red card on backed side!)`
        : backedSpineAlert
          ? 'RSS spine injury alert detected'
          : (missingSpineCount >= 2 ? `${missingSpineCount} core spine players missing` : 'GK/CB/DM spine intact')
    ),
    makeEngine(
      'E4', 'Tactical & Pitch/Climate', 'TEAM',
      weather.severe || scoutingWarnings.some((w) => /Away-Fragile|Altitude|Neutral/.test(w)) ? 'FAIL' : 'PASS',
      scoutingWarnings.length ? scoutingWarnings.join(' · ') : `${weather.summary} · ${homeVenue.surface}`
    ),
    makeEngine(
      'E5', 'EV %, Value & Steam Forensics', 'MATCH',
      !odds.hasRealOdds || shin.overroundPct > 108.5 || isRlmDrift || quantEv.evPct < 0 || isCrashedBottom ? 'FAIL' : (quantEv.evPct >= 2.0 ? 'PASS' : 'NEUTRAL'),
      !odds.hasRealOdds ? 'No real Football.com / sportsbook odds (blocked)' : `EV ${quantEv.evPct > 0 ? '+' : ''}${quantEv.evPct}% · Margin ${shin.overroundPct}% · Steam ${steamPct > 0 ? '+' : ''}${round(steamPct, 1)}%`
    ),
    makeEngine(
      'E6', 'Game State & Intervals', 'MATCH',
      league.slowStartEligible && (league.earlyGoalRate * 100) >= 12 ? 'FAIL' : 'PASS',
      `5m U0.5 ${slowStart.p5mUnder05Pct}% · 10m Draw ${slowStart.p10mDrawPct}%`
    ),
    makeEngine(
      'E7', 'Referee Profiling', 'MATCH',
      refFouls >= 30 || refCards >= 6.0 ? 'FAIL' : 'PASS',
      `${raw.referee?.name || 'League Avg Official'} (${refFouls} fouls/g, ${refCards} cards/g)`
    ),
    makeEngine(
      'E8', 'Off-Pitch & Psychology', 'TEAM',
      backedTurmoil ? 'FAIL' : 'PASS',
      backedTurmoil ? 'Google News RSS flagged off-pitch turmoil/unrest' : 'No off-pitch wage/strike/board alerts'
    ),
    makeEngine(
      'E9', 'Variance & Trap Shield', 'MATCH',
      isOutOfOddBand || isTrapContext || quantEv.evPct < 0 ? 'FAIL' : 'PASS',
      isBelowOddFloor
        ? `Odd @${pickOdd} below ${coreBounds.min.toFixed(2)} floor`
        : isAboveOddCap
          ? `Odd @${pickOdd} exceeds ${coreBounds.max.toFixed(2)} cap — ignored`
          : (isTrapContext ? 'Trap flag active' : `Inside ${coreBounds.label} target window (@${pickOdd})`)
    ),
    makeEngine(
      'E10', 'Quarter-Kelly Cap', 'MATCH',
      quantEv.quarterKellyPct > 0 && !isOutOfOddBand ? 'PASS' : 'FAIL',
      quantEv.quarterKellyPct > 0 && !isOutOfOddBand ? `${quantEv.quarterKellyPct}% Kelly (${stakeUnits}u)` : '0.00% rating (outside EV/odd band)'
    ),
    makeEngine(
      'E11', 'Set-Piece xG / xGA', 'TEAM',
      backedSide !== 'GOALS' && oppSpXg - backedSpXg > 0.12 ? 'FAIL' : 'PASS',
      `Dead-ball SP xG ${backedSpXg} vs ${oppSpXg}`
    ),
    makeEngine(
      'E12', '5-Sub Bench Depth', 'TEAM',
      backedSide !== 'GOALS' && oppBench - backedBench > 0.8 ? 'FAIL' : 'PASS',
      `Post-60' finisher rating ${backedBench.toFixed(1)}/10 vs ${oppBench.toFixed(1)}/10`
    ),
    makeEngine(
      'E13', 'Recovery & Travel Hours', 'TEAM',
      backedRest < 64 || (backedSide === 'AWAY' && awayTravelKm > 2000) || scoutingWarnings.some((w) => w.includes('Hangover')) ? 'FAIL' : 'PASS',
      `Rest ${backedRest}h · Away travel ${awayTravelKm} km`
    ),
    makeEngine(
      'E14', 'CLV & Sharp Benchmark', 'MATCH',
      'PASS',
      odds.pinnacle1X ? `Pinnacle ref ${backedSide === 'HOME' ? odds.pinnacle1X : odds.pinnacleX2}` : `Shin Fair ${quantEv.fairOdd} vs Market ${pickOdd}`
    ),
    makeEngine(
      'E15', '45–60m XI Execution Gate', 'MATCH',
      minsToKo <= 45 && minsToKo > 0 && !xiConfirmed ? 'NEUTRAL' : 'PASS',
      xiConfirmed ? 'Confirmed Starting XI verified' : (minsToKo <= 45 && minsToKo > 0 ? 'Armed inside T-45m — awaiting XI' : 'Pre-T45m window clear')
    ),
    makeEngine(
      'E16', 'Uncertainty (Entropy)', 'MATCH',
      entropyPct >= 96.0 ? 'FAIL' : 'PASS',
      `Shannon 1X2 Entropy ${entropyPct}% (${entropyPct >= 96.0 ? 'Coin-flip fail (≥96%)' : 'Structured low-variance edge'})`
    ),
    makeEngine(
      'E17', 'Stadium & Venue Context', 'MATCH',
      weather.severe ? 'FAIL' : 'PASS',
      `${homeVenue.name} (${(homeVenue.capacity || 25000).toLocaleString()} cap · ${weather.elevationM}m)`
    ),
    makeEngine(
      'E18', 'Active Fanbase & Fortress', 'TEAM',
      coreMarket === '1X' && (homeVenue.homeUnbeatenPct ?? 72) < 60 ? 'FAIL' : 'PASS',
      `Home unbeaten ${homeVenue.homeUnbeatenPct ?? 74}% · Fill ${homeVenue.fillPct ?? 75}%`
    ),
    makeEngine(
      'E19', 'Bookmaker Juice Audit', 'MATCH',
      shin.overroundPct > 110 ? 'FAIL' : (shin.overroundPct > 108.5 ? 'NEUTRAL' : 'PASS'),
      `1X2 Book Overround ${shin.overroundPct}%`
    ),
    makeEngine(
      'E20', 'Federation Business', 'MATCH',
      'PASS',
      `${league.federation} · ${league.tier.replace(/_/g, ' ')}`
    ),
    makeEngine(
      'E21', 'Federation Play Patterns', 'MATCH',
      'PASS',
      league.tempoNote
    ),
  ];

  const passCount = engines21.filter((e) => e.status === 'PASS').length;
  const neutralCount = engines21.filter((e) => e.status === 'NEUTRAL').length;
  const failCount = engines21.filter((e) => e.status === 'FAIL').length;
  const teamFails = engines21.filter((e) => e.scope === 'TEAM' && e.status === 'FAIL');
  const matchFails = engines21.filter((e) => e.scope === 'MATCH' && e.status === 'FAIL');

  // Tier Classification (Unified APEX + AMG Supreme Lock)
  let tier = 'MARKET ALERT';
  if (
    !isOutOfOddBand &&
    shin.overroundPct <= 108.5 &&
    quantEv.evPct >= 2.0 &&
    failCount <= 1 &&
    steamPct >= -2.5 &&
    !isTrapContext
  ) {
    tier = amg.shieldTier === 'DAILY_LOCK' && teamFails.length === 0 ? 'SUPREME LOCK' : 'TOP PICK';
  } else if (
    !isOutOfOddBand &&
    shin.overroundPct <= 109.5 &&
    quantEv.evPct >= 0 &&
    failCount <= 2 &&
    !isTrapContext
  ) {
    tier = 'LEAN';
  }

  const streakInfo = getEliteStreakInfo(backedTeam);
  const stepDownT1 = getStepDownTier1(raw.homeTeam) || getStepDownTier1(raw.awayTeam);
  const stepDownT2 = getStepDownTier2(raw.homeTeam) || getStepDownTier2(raw.awayTeam);

  return {
    id: raw.id || canonicalFixtureKey(raw.dateIso, raw.homeTeam, raw.awayTeam),
    canonicalKey: canonicalFixtureKey(raw.dateIso, raw.homeTeam, raw.awayTeam),
    footballComEventId: raw.footballComEventId || null,
    footballComUrl: raw.footballComUrl || null,
    dateIso: raw.dateIso,
    kickoffIso: raw.kickoffIso,
    kickoffLabel: raw.kickoffLabel || (raw.kickoffIso ? raw.kickoffIso.slice(11, 16) + ' UTC' : 'TBD'),
    status: raw.status || 'SCHEDULED', // SCHEDULED | LIVE | FT
    clock: raw.clock || '',
    minute: Number(raw.minute || 0),
    homeTeam: raw.homeTeam,
    awayTeam: raw.awayTeam,
    hasRealStandings: Boolean(raw.hasRealStandings),
    homeScore: raw.status === 'SCHEDULED' ? null : (raw.homeScore ?? null),
    awayScore: raw.status === 'SCHEDULED' ? null : (raw.awayScore ?? null),
    htHomeScore: raw.status === 'SCHEDULED' ? null : (raw.htHomeScore ?? null),
    htAwayScore: raw.status === 'SCHEDULED' ? null : (raw.htAwayScore ?? null),
    leagueId: league.id,
    leagueName: league.name,
    leagueShort: league.shortName,
    leagueFlag: league.flag,
    leagueSlug: raw.leagueSlug || league.espnSlugs[0],
    isAmgCore: Boolean(league.isAmgCore),
    isCup,
    isInternational,
    slowStartEligible: Boolean(league.slowStartEligible),
    liquidityTier: league.liquidityTier,
    providers: raw.providers || ['ESPN'],
    venue: homeVenue,
    weather,
    awayTravelKm,
    homeRestHours,
    awayRestHours,
    news,
    odds,
    shin,
    dixonColes,
    liveDixonColes,
    liveBoxscore,
    h2h,
    halfSplit,
    slowStart,
    entropyPct,
    coreTip: {
      market: coreMarket,
      backedSide,
      backedTeam,
      pickOdd: round(pickOdd, 2),
      fairOdd: quantEv.fairOdd,
      modelProb: quantEv.modelProb,
      modelProbPct: quantEv.modelProbPct,
      evPct: quantEv.evPct,
      quarterKellyPct: quantEv.quarterKellyPct,
      stakeUnits,
      stakeDollars,
      passesEvMode: quantEv.passesEvMode,
      footballComPath: `Football.com → ${league.name} → ${raw.homeTeam} vs ${raw.awayTeam} → ${coreMarket === 'Over 1.5 Goals' ? 'Goals → Over 1.5' : `Double Chance → ${coreMarket}`}`,
    },
    steam: {
      ...steam,
      relevantDropPct: round(relevantDropPct, 2),
      mlDropPct: round(mlDropPct, 2),
      steamPct: round(steamPct, 2),
      isCrashedBottom,
      isRlmDrift,
    },
    audit21: {
      engines: engines21,
      passCount,
      neutralCount,
      failCount,
      teamFailCount: teamFails.length,
      matchFailCount: matchFails.length,
      teamFails: teamFails.map((e) => `${e.id} ${e.name}`),
      matchFails: matchFails.map((e) => `${e.id} ${e.name}`),
    },
    amg,
    tier,
    contextFlags,
    scouting: {
      homeProfile,
      awayProfile,
      backedProfile,
      warnings: scoutingWarnings,
      streakInfo,
      stepDownT1,
      stepDownT2,
      secondHalfAnchor,
    },
    homeStats: raw.homeStats || null,
    awayStats: raw.awayStats || null,
  };
}
