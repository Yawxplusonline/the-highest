import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  SYSTEM_LEAGUES,
  AMG_CORE_LEAGUES,
  isExcludedCompetition,
  getSecondHalfAnchor,
  teamsSimilar,
  canonicalFixtureKey,
  getOddBoundsForMarket,
  isOddWithinSystemBand,
} from '../shared/constants.js';
import { TEAM_PROFILES } from '../shared/teamProfiles.js';
import {
  shinDeVig1X2,
  solveMarketCalibratedDixonColes,
  computeLiveTimeDecayDixonColes,
  computeEvAndKelly,
  computeHalfSplitPoisson,
  computeShannonEntropy1X2,
  computeClvPct,
  computeAutoBankroll,
  computeBrierScore,
  haversineKm,
} from '../shared/quant.js';
import { lookupRefereeProfile, lookupCityOrClubCoords } from '../shared/refereesAndVenues.js';
import { buildAnalyzedSystemMatch } from '../shared/analyzer.js';
import { evaluateZeroMistakeGate, evaluateSmartCash4of4, buildFullMissionIntelligence } from '../shared/sniper.js';
import { gradeTipByOfficialScore, summarizeLedger } from '../server/ledger.js';

test('Zero manual inputs (<input>, <form>, <select>, <textarea>) anywhere in src/', () => {
  function scan(dir) {
    const violations = [];
    for (const entry of fs.readdirSync(dir)) {
      const full = path.join(dir, entry);
      if (fs.statSync(full).isDirectory()) violations.push(...scan(full));
      else if (full.endsWith('.jsx') || full.endsWith('.js')) {
        const content = fs.readFileSync(full, 'utf8');
        if (/<(input|form|select|textarea)\b/i.test(content)) violations.push(full);
      }
    }
    return violations;
  }
  const found = scan(path.resolve(process.cwd(), 'src'));
  assert.deepEqual(found, [], `Found forbidden manual input tags in: ${found.join(', ')}`);
});

test('System universe counts & 5-layer permanent exclusions', () => {
  assert.equal(SYSTEM_LEAGUES.length, 17);
  assert.equal(AMG_CORE_LEAGUES.length, 10);
  assert.ok(TEAM_PROFILES.length >= 87);

  // DFB-Pokal blocked at slug, UID, name, and link layers
  assert.equal(isExcludedCompetition({ slug: 'ger.dfb_pokal' }), true);
  assert.equal(isExcludedCompetition({ uid: 's:600~l:3954~e:99999' }), true);
  assert.equal(isExcludedCompetition({ leagueName: 'DFB-Pokal' }), true);
  assert.equal(isExcludedCompetition({ links: [{ href: 'https://espn.com/soccer/league/ger.dfb_pokal' }] }), true);

  // Women, NCAA, Youth, Friendlies blocked
  assert.equal(isExcludedCompetition({ leagueName: 'UEFA Women Champions League' }), true);
  assert.equal(isExcludedCompetition({ homeTeam: 'Arsenal U21', awayTeam: 'Chelsea U21' }), true);
  assert.equal(isExcludedCompetition({ leagueName: 'Club Friendly' }), true);

  // Exeter City permanently excluded from 2H > 1H anchors
  assert.equal(getSecondHalfAnchor('Exeter City'), null);
  assert.ok(getSecondHalfAnchor('Gamba Osaka') !== null);
  assert.ok(getSecondHalfAnchor('Benfica') !== null);

  // Unicode NFD & alias deduplication
  assert.equal(teamsSimilar('SønderjyskE', 'SonderjyskE'), true);
  assert.equal(teamsSimilar('Internazionale', 'Inter Milan'), true);
  assert.equal(
    canonicalFixtureKey('2026-12-03', 'FC Barcelona', 'Real Madrid CF'),
    canonicalFixtureKey('2026-12-03', 'Barcelona', 'Real Madrid')
  );
});

test('Shin de-vigging, Dixon-Coles 8x8, Half-Split Poisson, Entropy, CLV & Brier math', () => {
  const shin = shinDeVig1X2(1.75, 3.60, 4.80);
  assert.ok(Math.abs(shin.p1 + shin.pX + shin.p2 - 1) < 0.001);
  assert.ok(shin.overroundPct > 100 && shin.overroundPct < 110);

  const dc = solveMarketCalibratedDixonColes({
    shin,
    rho: -0.06,
    leagueAvgGoals: 2.5,
    homeFortress: true,
    awayTravelKm: 1800,
  });
  assert.ok(Math.abs(dc.p1 + dc.pX + dc.p2 - 1) < 0.001);
  assert.equal(dc.heatmap5x5.length, 5);
  assert.equal(dc.heatmap5x5[0].length, 5);
  assert.equal(dc.topScores.length, 3);

  const tieredEv = computeEvAndKelly(0.82, 1.26, 'TIERED');
  const strictEv = computeEvAndKelly(0.82, 1.26, 'STRICT_5');
  assert.ok(tieredEv.evPct > 2.0 && tieredEv.evPct < 5.0);
  assert.equal(tieredEv.passesEvMode, true);
  assert.equal(strictEv.passesEvMode, false);
  assert.ok(tieredEv.quarterKellyPct > 0 && tieredEv.quarterKellyPct <= 1.5);

  const hs = computeHalfSplitPoisson(2.6, true, 0.37);
  assert.ok(Math.abs(hs.p2hGt1h + hs.pEqual + hs.p1hGt2h - 1) < 0.002);
  assert.ok(hs.p2hGt1h > hs.p1hGt2h);

  const entropyBalanced = computeShannonEntropy1X2(1 / 3, 1 / 3, 1 / 3);
  assert.ok(entropyBalanced > 99.5);
  assert.equal(computeClvPct(1.30, 1.25), 4.0);
  assert.ok(haversineKm(51.5549, -0.1084, 54.9756, -1.6217) > 350);
});

test('Strict market routing (Denmark O1.5 exclusive vs 1X/X2) & 6-Gate Zero-Mistake Sniper', () => {
  const denmarkMatch = buildAnalyzedSystemMatch({
    id: 'test_den_1',
    leagueSlug: 'den.2',
    leagueName: 'Denmark 1st Division',
    dateIso: '2026-12-03',
    kickoffIso: '2026-12-03T18:00:00Z',
    homeTeam: 'AC Horsens',
    awayTeam: 'Hvidovre IF',
    homeStats: { ppg: 2.2, gfPerGame: 2.3, gaPerGame: 1.1, rank: 2, winPct: 65, form10WinPct: 68, o25Pct: 74, trajectory: 'GAIN_BLUE' },
    awayStats: { ppg: 1.6, gfPerGame: 1.8, gaPerGame: 1.5, rank: 6, winPct: 48, form10WinPct: 50, o25Pct: 70, trajectory: 'NEUTRAL' },
    hasRealStandings: true,
    odds: { home: 1.90, draw: 3.60, away: 3.85, overUnderLine: 3.5, overOdds: 1.85, over15: 1.27, openO15: 1.33, hasRealOdds: true, source: 'Football.com Live' },
    steam: { dropO15Pct: 4.5, velocity20mPct: 4.5, lockJumpDetected: true, steamPct: 4.5 },
  });
  assert.ok(denmarkMatch);
  assert.equal(denmarkMatch.coreTip.market, 'Over 1.5 Goals');
  assert.equal(denmarkMatch.audit21.engines.length, 21);

  const gate = evaluateZeroMistakeGate({
    match: denmarkMatch,
    strategy: 'CORE_21E',
    market: denmarkMatch.coreTip.market,
    odd: denmarkMatch.coreTip.pickOdd,
    modelProb: denmarkMatch.coreTip.modelProb,
    minProbFloor: 0.75,
    minOddFloor: 1.20,
    maxOddCap: 1.28,
    evMode: 'TIERED',
    autoBankroll: 1000,
  });
  assert.equal(gate.passedAll6, true);

  // Confirm Strict +5% EV rejects a +2%–4% edge
  const strictGate = evaluateZeroMistakeGate({
    match: denmarkMatch,
    strategy: 'CORE_21E',
    market: denmarkMatch.coreTip.market,
    odd: denmarkMatch.coreTip.pickOdd,
    modelProb: denmarkMatch.coreTip.modelProb,
    minProbFloor: 0.75,
    minOddFloor: 1.20,
    maxOddCap: 1.28,
    evMode: 'STRICT_5',
    autoBankroll: 1000,
  });
  assert.equal(strictGate.passedAll6, false);

  const sc = evaluateSmartCash4of4(denmarkMatch);
  assert.equal(sc.score, 4);
  assert.equal(sc.isSmartCash4of4, true);

  // DFB-Pokal rejected at analyzer layer
  const rejected = buildAnalyzedSystemMatch({
    leagueSlug: 'ger.dfb_pokal',
    leagueName: 'DFB-Pokal',
    homeTeam: 'Bayern Munich',
    awayTeam: 'Hertha BSC',
  });
  assert.equal(rejected, null);
});

test('Official-FT Ledger grading across all markets, Auto-Bankroll & Brier calibration', () => {
  const base = { tipOdd: 1.25, stakeUnits: 2.0, stakeDollars: 20, modelProb: 0.84 };

  const g1xWin = gradeTipByOfficialScore({ ...base, market: '1X' }, 1, 1);
  assert.equal(g1xWin.status, 'WON');
  assert.equal(g1xWin.unitProfit, 0.5);
  assert.equal(g1xWin.kellyProfitDollars, 5);

  const gx2Loss = gradeTipByOfficialScore({ ...base, market: 'X2' }, 2, 0);
  assert.equal(gx2Loss.status, 'LOST');
  assert.equal(gx2Loss.unitProfit, -2.0);

  const go15 = gradeTipByOfficialScore({ ...base, market: 'Over 1.5 Goals' }, 1, 1);
  assert.equal(go15.status, 'WON');

  // 2H > 1H requires verified HT score; grades accurately when provided
  assert.equal(gradeTipByOfficialScore({ ...base, market: '2nd Half Highest Scoring (2H > 1H)' }, 2, 1, null, null), null);
  const g2h = gradeTipByOfficialScore({ ...base, market: '2nd Half Highest Scoring (2H > 1H)' }, 2, 1, 0, 0);
  assert.equal(g2h.status, 'WON');
  assert.equal(g2h.htScore, '0-0');

  const g2hO05 = gradeTipByOfficialScore({ ...base, market: '0–0 HT Pivot → 2H Over 0.5' }, 1, 0, 0, 0);
  assert.equal(g2hO05.status, 'WON');

  const settled = [
    { status: 'WON', kellyProfitDollars: 35, modelProb: 0.84 },
    { status: 'WON', kellyProfitDollars: 25, modelProb: 0.80 },
    { status: 'LOST', kellyProfitDollars: -15, modelProb: 0.72 },
  ];
  assert.equal(computeAutoBankroll(settled), 1045);
  const brier = computeBrierScore(settled);
  assert.ok(brier > 0 && brier < 0.25);
});

test('Zero fake or synthetic standby games allowed in realtime ingestion', () => {
  const realtimeSrc = fs.readFileSync(path.resolve(process.cwd(), 'server', 'realtime.js'), 'utf8');
  assert.equal(realtimeSrc.includes('buildStandbySystemSlate'), false, 'Standby fake slate must not exist');
  assert.equal(realtimeSrc.includes('SYSTEM_STANDBY'), false, 'SYSTEM_STANDBY must not exist');
});

test('Live time-decay Dixon-Coles, Red-Card Shield, Referee DB, Global Coords, HT-only Gate & Attribution', () => {
  // 1. Live time-decay Dixon-Coles
  const liveLeading = computeLiveTimeDecayDixonColes({
    lambdaH: 1.6, lambdaA: 1.1, minute: 70, homeScore: 1, awayScore: 0,
  });
  const liveTrailing = computeLiveTimeDecayDixonColes({
    lambdaH: 1.6, lambdaA: 1.1, minute: 70, homeScore: 0, awayScore: 1,
  });
  assert.ok(liveLeading.p1X > 0.90);
  assert.ok(liveTrailing.p1X < 0.35);

  const liveRed = computeLiveTimeDecayDixonColes({
    lambdaH: 1.5, lambdaA: 1.2, minute: 45, homeScore: 0, awayScore: 0, homeRedCards: 1, awayRedCards: 0,
  });
  assert.ok(liveRed.remLambdaA > liveRed.remLambdaH);

  // 2. Referee Strictness & Expanded Global Venue Atlas
  const strictRef = lookupRefereeProfile('Facundo Tello');
  assert.ok(strictRef.cardsPerGame >= 6.0);
  const laPaz = lookupCityOrClubCoords('Bolivar', 'La Paz');
  assert.ok(laPaz.elev >= 3500);
  const sg = lookupCityOrClubCoords('Lion City Sailors FC', 'Singapore');
  assert.ok(sg && Math.abs(sg.lat - 1.35) < 0.2);

  // 3a. Live Red Card on 10-man home team triggers E3 LIVE RED CARD SHIELD
  const flippedMatch = buildAnalyzedSystemMatch({
    id: 'espn_red_flip',
    leagueSlug: 'arg.1',
    leagueName: 'Argentina Liga Profesional',
    dateIso: '2026-12-03',
    kickoffIso: '2026-12-03T18:00:00Z',
    status: 'LIVE',
    minute: 45,
    homeScore: 0,
    awayScore: 0,
    homeTeam: 'River Plate',
    awayTeam: 'Racing Club',
    odds: { home: 1.80, draw: 3.40, away: 4.50, hasRealOdds: true },
    liveBoxscore: { hasLiveStats: true, homeShots: 2, awayShots: 1, homeSot: 0, awaySot: 0, homeRedCards: 1, awayRedCards: 0 },
  });
  assert.ok(flippedMatch.audit21.teamFails.some((f) => f.includes('E3')));

  // 3b. Live Red Card on heavy leading favorite still backed 1X triggers E3 LIVE RED CARD SHIELD
  const redCardMatch = buildAnalyzedSystemMatch({
    id: 'espn_red_test',
    leagueSlug: 'arg.1',
    leagueName: 'Argentina Liga Profesional',
    dateIso: '2026-12-03',
    kickoffIso: '2026-12-03T18:00:00Z',
    status: 'LIVE',
    minute: 60,
    homeScore: 1,
    awayScore: 0,
    homeTeam: 'River Plate',
    awayTeam: 'Racing Club',
    odds: { home: 1.25, draw: 5.50, away: 11.00 },
    liveBoxscore: { hasLiveStats: true, homeShots: 8, awayShots: 2, homeSot: 3, awaySot: 1, homeRedCards: 1, awayRedCards: 0 },
  });
  assert.equal(redCardMatch.coreTip.market, '1X');
  assert.ok(redCardMatch.audit21.teamFails.some((f) => f.includes('E3')));

  // Pre-match 0-0 HT Pivot must NOT pass into Bet Now
  const preMatchHighXg = buildAnalyzedSystemMatch({
    id: 'espn_pre_ht',
    leagueSlug: 'afc.cup',
    leagueName: 'AFC Champions League Two',
    dateIso: '2026-12-03',
    kickoffIso: '2026-12-03T18:00:00Z',
    status: 'SCHEDULED',
    homeTeam: 'Adelaide United FC',
    awayTeam: 'BG Pathum United',
    odds: { home: 1.80, draw: 3.80, away: 3.90, overUnderLine: 3.5 },
  });
  const intelPre = buildFullMissionIntelligence([preMatchHighXg]);
  assert.equal(intelPre.betNow.some((p) => p.market.includes('0–0 HT Pivot')), false);

  // 4. Ledger Day-by-Day Grouping + Strategy & League Attribution
  const summary = summarizeLedger({
    startDate: '2026-12-02',
    lastRolloverUtc: '2026-12-03',
    entries: Array.from({ length: 8 }, (_, i) => ({
      key: `k_${i}`,
      dateIso: i < 5 ? '2026-12-03' : '2026-12-02',
      strategy: 'CORE_21E',
      leagueShort: 'ARG LPF',
      leagueFlag: '🇦🇷',
      status: i < 7 ? 'WON' : 'LOST',
      unitProfit: i < 7 ? 0.5 : -1.5,
      kellyProfitDollars: i < 7 ? 5 : -15,
      clvPct: 2.1,
      modelProb: 0.80,
    })),
  });
  assert.equal(summary.attribution.byStrategy[0].throttleStatus, 'SHARP');
  assert.equal(summary.attribution.byLeague[0].winRatePct, 87.5);
  assert.equal(summary.dailyHistory.length, 2);
  assert.equal(summary.dailyHistory[0].dateIso, '2026-12-03');
  assert.equal(summary.dailyHistory[0].wonCount, 5);
  assert.equal(summary.dailyHistory[1].dateIso, '2026-12-02');
  assert.equal(summary.dailyHistory[1].wonCount, 2);
  assert.equal(summary.dailyHistory[1].lostCount, 1);

  // 5. Verify realtime pipeline filters FT games out of active UI slate
  const rtSrc = fs.readFileSync(path.resolve(process.cwd(), 'server', 'realtime.js'), 'utf8');
  assert.ok(rtSrc.includes("allMatches.filter((m) => m.status !== 'FT')"), 'FT games must be removed from active UI');

  // 6. Verify SCHEDULED matches NEVER have scores, fake odds are blocked, and club deduplication merges variants
  assert.equal(
    canonicalFixtureKey('2026-12-03', 'Tottenham', 'Fulham'),
    canonicalFixtureKey('2026-12-03', 'Tottenham Hotspur', 'Fulham')
  );
  assert.equal(
    canonicalFixtureKey('2026-12-04', 'Montpellier HSC', 'FC Nantes'),
    canonicalFixtureKey('2026-12-04', 'Montpellier', 'Nantes')
  );

  const scheduledWithBogusScore = buildAnalyzedSystemMatch({
    id: 'fc_sched_test',
    leagueSlug: 'rsa.1',
    leagueName: 'South African PSL',
    dateIso: '2026-12-04',
    kickoffIso: '2026-12-04T19:00:00Z',
    status: 'SCHEDULED',
    homeScore: 0,
    awayScore: 0,
    homeTeam: 'Marumo Gallants',
    awayTeam: 'Chippa United',
    hasRealStandings: true,
    homeStats: { ppg: 0.5, gfPerGame: 0.9, gaPerGame: 1.8, rank: 16, winPct: 10, form10WinPct: 10, o25Pct: 50, trajectory: 'DROP_RED' },
    awayStats: { ppg: 1.4, gfPerGame: 0.7, gaPerGame: 0.7, rank: 7, winPct: 30, form10WinPct: 30, o25Pct: 31, trajectory: 'NEUTRAL' },
    odds: { home: 2.30, draw: 2.95, away: 3.33, dc1X: 1.31, dcX2: 1.54, hasRealOdds: true, source: 'Football.com Live' },
  });
  assert.equal(scheduledWithBogusScore.homeScore, null);
  assert.equal(scheduledWithBogusScore.awayScore, null);

  const fakeOddsMatch = buildAnalyzedSystemMatch({
    id: 'espn_no_odds',
    leagueSlug: 'tur.1',
    leagueName: 'Verified 1X & X2 Targets',
    dateIso: '2026-12-04',
    kickoffIso: '2026-12-04T19:00:00Z',
    status: 'SCHEDULED',
    homeTeam: 'Galatasaray',
    awayTeam: 'Caykur Rizespor',
    hasRealStandings: true,
    odds: { home: null, draw: null, away: null, hasRealOdds: false, source: 'No Real Odds' },
  });
  const fakeIntel = buildFullMissionIntelligence([fakeOddsMatch]);
  assert.equal(fakeIntel.betNow.length, 0, 'Matches without real bookmaker odds must NEVER enter Bet Now');
});

test('System odds band enforcement: overall 1.20–1.28, DC 1X/X2 1.21–1.26, 2H O0.5 @ 1.28, high X2 ignored', () => {
  assert.deepEqual(getOddBoundsForMarket('1X'), { min: 1.21, max: 1.26, label: '1.21–1.26' });
  assert.deepEqual(getOddBoundsForMarket('X2'), { min: 1.21, max: 1.26, label: '1.21–1.26' });
  assert.equal(isOddWithinSystemBand(1.21, '1X'), true);
  assert.equal(isOddWithinSystemBand(1.26, 'X2'), true);
  assert.equal(isOddWithinSystemBand(1.20, '1X'), false);
  assert.equal(isOddWithinSystemBand(1.47, 'X2'), false);
  assert.equal(isOddWithinSystemBand(1.28, '0–0 HT Pivot → 2H Over 0.5'), true);
  assert.equal(isOddWithinSystemBand(1.29, '0–0 HT Pivot → 2H Over 0.5'), false);

  // 1. Short-priced 1X @ 1.23 qualifies; higher-priced CORE_21E X2 @ 1.47 is ignored
  const short1XMatch = buildAnalyzedSystemMatch({
    id: 'fc_short_1x',
    leagueSlug: 'eng.1',
    leagueName: 'Verified 1X & X2 Targets',
    dateIso: '2026-12-06',
    kickoffIso: '2026-12-06T15:00:00Z',
    status: 'SCHEDULED',
    homeTeam: 'Arsenal',
    awayTeam: 'Crystal Palace',
    hasRealStandings: true,
    homeStats: { ppg: 2.2, gfPerGame: 2.1, gaPerGame: 0.8, rank: 2, winPct: 68, form10WinPct: 70, o25Pct: 60, trajectory: 'GAIN_BLUE' },
    awayStats: { ppg: 1.1, gfPerGame: 1.0, gaPerGame: 1.5, rank: 14, winPct: 28, form10WinPct: 30, o25Pct: 48, trajectory: 'NEUTRAL' },
    odds: { home: 1.72, draw: 3.90, away: 5.00, dc1X: 1.23, dcX2: 2.08, hasRealOdds: true, source: 'Football.com Live' },
  });
  const shortX2Match = buildAnalyzedSystemMatch({
    id: 'fc_short_x2',
    leagueSlug: 'ger.1',
    leagueName: 'Verified 1X & X2 Targets',
    dateIso: '2026-12-06',
    kickoffIso: '2026-12-06T16:30:00Z',
    status: 'SCHEDULED',
    homeTeam: 'Mainz',
    awayTeam: 'Bayern Munich',
    hasRealStandings: true,
    homeStats: { ppg: 1.0, gfPerGame: 1.1, gaPerGame: 1.7, rank: 15, winPct: 25, form10WinPct: 25, o25Pct: 65, trajectory: 'NEUTRAL' },
    awayStats: { ppg: 2.3, gfPerGame: 2.5, gaPerGame: 0.9, rank: 1, winPct: 75, form10WinPct: 75, o25Pct: 75, trajectory: 'GAIN_BLUE' },
    odds: { home: 5.20, draw: 4.10, away: 1.65, dc1X: 2.15, dcX2: 1.24, hasRealOdds: true, source: 'Football.com Live' },
  });
  const highX2Match = buildAnalyzedSystemMatch({
    id: 'fc_high_x2_ignored',
    leagueSlug: 'afc.cup',
    leagueName: 'AFC Champions League Two',
    dateIso: '2026-12-06',
    kickoffIso: '2026-12-06T12:00:00Z',
    status: 'SCHEDULED',
    homeTeam: 'Kitchee SC',
    awayTeam: 'Kuching City',
    hasRealStandings: true,
    homeStats: { ppg: 1.3, gfPerGame: 1.2, gaPerGame: 1.3, rank: 6, winPct: 35, form10WinPct: 35, o25Pct: 50, trajectory: 'NEUTRAL' },
    awayStats: { ppg: 1.85, gfPerGame: 1.7, gaPerGame: 1.0, rank: 2, winPct: 55, form10WinPct: 55, o25Pct: 55, trajectory: 'GAIN_BLUE' },
    odds: { home: 2.65, draw: 3.15, away: 2.60, dc1X: 1.44, dcX2: 1.47, hasRealOdds: true, source: 'Football.com Live' },
  });

  // 2. Live 0-0 HT Pivot -> 2H Over 0.5 @ 1.28 passes
  const liveHt2hO05Match = buildAnalyzedSystemMatch({
    id: 'fc_live_ht_2ho05',
    leagueSlug: 'afc.cup',
    leagueName: 'AFC Champions League Two',
    dateIso: '2026-12-06',
    kickoffIso: '2026-12-06T10:00:00Z',
    status: 'LIVE',
    minute: 45,
    homeScore: 0,
    awayScore: 0,
    homeTeam: 'Shanghai Shenhua',
    awayTeam: 'PKR Svay Rieng',
    hasRealStandings: true,
    homeStats: { ppg: 2.1, gfPerGame: 2.2, gaPerGame: 1.0, rank: 2, winPct: 65, form10WinPct: 65, o25Pct: 68, trajectory: 'GAIN_BLUE' },
    awayStats: { ppg: 1.1, gfPerGame: 1.1, gaPerGame: 1.8, rank: 8, winPct: 30, form10WinPct: 30, o25Pct: 64, trajectory: 'NEUTRAL' },
    odds: { home: 1.50, draw: 4.15, away: 6.50, dc1X: 1.11, dcX2: 2.65, overUnderLine: 3.0, overOdds: 1.85, secondHalfO05: 1.28, hasRealOdds: true, source: 'Football.com Live' },
    liveBoxscore: { hasLiveStats: true, homeShots: 9, awayShots: 3, homeSot: 4, awaySot: 1, homeRedCards: 0, awayRedCards: 0 },
  });

  const intel = buildFullMissionIntelligence([short1XMatch, shortX2Match, highX2Match, liveHt2hO05Match]);

  assert.equal(intel.betNow.some((p) => p.matchId === 'fc_short_1x' && p.market === '1X' && p.odd === 1.23), true);
  assert.equal(intel.betNow.some((p) => p.matchId === 'fc_short_x2' && p.market === 'X2' && p.odd === 1.24), true);
  assert.equal(intel.betNow.some((p) => p.matchId === 'fc_high_x2_ignored'), false, 'High-priced X2 (1.40-1.53) must never enter Bet Now');
  assert.equal(intel.betNow.some((p) => p.matchId === 'fc_live_ht_2ho05' && p.strategy === 'STEP_DOWN' && p.odd === 1.28), true);
  assert.ok(intel.betNow.every((p) => p.odd >= 1.20 && p.odd <= 1.28), 'Every Bet Now tip must stay within 1.20-1.28');
});

test('Bet Now strict peak-quality filter: SUPREME DAILY_LOCK, <=1 MF, Entropy <96%, 0 warnings, clean live pressure', () => {
  // 1. Non-SUPREME (3/5 RECONCILED -> VERIFIED_VALUE) must NOT enter Bet Now
  const reconciledMatch = buildAnalyzedSystemMatch({
    id: 'fc_reconciled_only',
    leagueSlug: 'eng.1',
    leagueName: 'Verified 1X & X2 Targets',
    dateIso: '2026-12-06',
    kickoffIso: '2026-12-06T15:00:00Z',
    status: 'SCHEDULED',
    homeTeam: 'Arsenal',
    awayTeam: 'Everton',
    hasRealStandings: true,
    homeStats: { ppg: 1.50, gfPerGame: 1.4, gaPerGame: 1.1, rank: 7, winPct: 45, form10WinPct: 45, o25Pct: 52, trajectory: 'NEUTRAL' },
    awayStats: { ppg: 1.30, gfPerGame: 1.2, gaPerGame: 1.2, rank: 10, winPct: 38, form10WinPct: 42, o25Pct: 48, trajectory: 'NEUTRAL' },
    odds: { home: 1.80, draw: 3.70, away: 4.50, dc1X: 1.21, dcX2: 2.02, hasRealOdds: true, source: 'Football.com Live' },
  });

  // 2. High Entropy (>= 96%) must NOT enter Bet Now even in 1.21-1.26
  const highEntropyMatch = buildAnalyzedSystemMatch({
    id: 'fc_high_entropy',
    leagueSlug: 'eng.1',
    leagueName: 'Verified 1X & X2 Targets',
    dateIso: '2026-12-06',
    kickoffIso: '2026-12-06T15:00:00Z',
    status: 'SCHEDULED',
    homeTeam: 'Liverpool',
    awayTeam: 'Crystal Palace',
    hasRealStandings: true,
    homeStats: { ppg: 2.1, gfPerGame: 2.0, gaPerGame: 1.0, rank: 3, winPct: 62, form10WinPct: 65, o25Pct: 60, trajectory: 'GAIN_BLUE' },
    awayStats: { ppg: 1.2, gfPerGame: 1.1, gaPerGame: 1.4, rank: 13, winPct: 32, form10WinPct: 35, o25Pct: 50, trajectory: 'NEUTRAL' },
    odds: { home: 2.05, draw: 3.45, away: 3.60, dc1X: 1.26, dcX2: 1.76, hasRealOdds: true, source: 'Football.com Live' },
  });

  // 3. Live trailing pressure (Shots/SoT dominated while 0-0) must NOT enter Bet Now
  const liveWeakPressure = buildAnalyzedSystemMatch({
    id: 'fc_live_weak_shots',
    leagueSlug: 'ger.1',
    leagueName: 'Verified 1X & X2 Targets',
    dateIso: '2026-12-06',
    kickoffIso: '2026-12-06T15:00:00Z',
    status: 'LIVE',
    minute: 35,
    homeScore: 0,
    awayScore: 0,
    homeTeam: 'Bayern Munich',
    awayTeam: 'Mainz',
    hasRealStandings: true,
    homeStats: { ppg: 2.3, gfPerGame: 2.4, gaPerGame: 0.9, rank: 1, winPct: 72, form10WinPct: 72, o25Pct: 70, trajectory: 'GAIN_BLUE' },
    awayStats: { ppg: 1.0, gfPerGame: 1.0, gaPerGame: 1.7, rank: 15, winPct: 24, form10WinPct: 25, o25Pct: 60, trajectory: 'NEUTRAL' },
    odds: { home: 1.70, draw: 4.00, away: 5.00, dc1X: 1.22, dcX2: 2.15, hasRealOdds: true, source: 'Football.com Live' },
    liveBoxscore: { hasLiveStats: true, homeShots: 2, awayShots: 9, homeSot: 0, awaySot: 4, homeRedCards: 0, awayRedCards: 0 },
  });

  const intel = buildFullMissionIntelligence([reconciledMatch, highEntropyMatch, liveWeakPressure]);
  assert.equal(intel.betNow.some((p) => p.matchId === 'fc_reconciled_only'), false, 'Non-SUPREME CORE_21E must not enter Bet Now');
  assert.equal(intel.betNow.some((p) => p.matchId === 'fc_high_entropy'), false, 'High entropy >= 96% must not enter Bet Now');
  assert.equal(intel.betNow.some((p) => p.matchId === 'fc_live_weak_shots'), false, 'Weak live Shots/SoT pressure must not enter Bet Now');
});
