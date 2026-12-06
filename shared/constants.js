/**
 * THE HIGHEST — Strict System-League Universe, Permanent 5-Layer Exclusions,
 * Specialized Club Registries, and Unicode NFD Fixture Deduplication.
 *
 * Unifies:
 *  - APEX 21-ENGINE INTEL (17 Active System Leagues, 51 Elite Targets, Step-Down & 2H>1H Registries)
 *  - Abradakabra Money God / AMG (10 Core Winning Leagues, Today-Only Guardrails, Zero-Duplicate Matching)
 */

export const SYSTEM_NAME = 'THE HIGHEST';
export const SYSTEM_VERSION = '21E×5E-UNIFIED-1.0';
export const HISTORY_START_ISO = '2026-12-02';
export const AUTO_REFRESH_MS = 30000;
export const HEARTBEAT_MS = 15000;

/**
 * Canonical System Tip Odds Bands:
 *  - Overall System Tips: 1.20 – 1.28
 *  - Short-Priced Double Chance (1X / X2): 1.21 – 1.26 (ignores higher-priced X2 1.40–1.53+)
 *  - 2H Over 0.5 Goal (0–0 HT Pivot): 1.20 – 1.28 (@ 1.28 target/cap)
 */
export const SYSTEM_ODD_BANDS = {
  OVERALL: { min: 1.20, max: 1.28, label: '1.20–1.28' },
  DOUBLE_CHANCE: { min: 1.21, max: 1.26, label: '1.21–1.26' },
  SECOND_HALF_O05: { min: 1.20, max: 1.28, target: 1.28, label: '1.20–1.28 (@ 1.28)' },
};

export function getOddBoundsForMarket(market = '') {
  const m = String(market || '').toLowerCase().trim();
  if (m === '1x' || m === 'x2' || m === '2x') {
    return SYSTEM_ODD_BANDS.DOUBLE_CHANCE;
  }
  if (m.includes('2h over 0.5') || m.includes('2h o0.5')) {
    return SYSTEM_ODD_BANDS.SECOND_HALF_O05;
  }
  return SYSTEM_ODD_BANDS.OVERALL;
}

export function isOddWithinSystemBand(odd, market = '') {
  const n = Number(odd || 0);
  const { min, max } = getOddBoundsForMarket(market);
  return n >= min && n <= max;
}

/**
 * 17 Active System Leagues (Superset of all 10 AMG Core Leagues + 7 APEX Elite/System Leagues).
 * Strict Market Routing:
 *  - Denmark 1st Division (den.2): Exclusively Over 1.5 Goals (or dominant 1X/X2 in AMG)
 *  - All other 16 leagues: Strictly 1X or X2 pre-match (never straight 1/2 ML pre-match)
 */
export const SYSTEM_LEAGUES = [
  {
    id: 'elite_targets',
    name: 'Verified 1X & X2 Targets',
    shortName: 'UEFA/Elite',
    flag: '🏆',
    espnSlugs: [
      'eng.1', 'esp.1', 'ita.1', 'ger.1', 'fra.1',
      'por.1', 'ned.1', 'tur.1', 'gre.1', 'sco.1',
      'bel.1', 'sui.2', 'aut.2', 'nor.1', 'nor.2',
      'jpn.1', 'eng.4', 'sau.1', 'qat.1', 'isr.1',
      'uefa.champions', 'uefa.europa', 'uefa.europa.conf',
      'conmebol.libertadores', 'conmebol.sudamericana',
      'afc.champions', 'caf.champions',
    ],
    federation: 'UEFA / FIFA Elite',
    tier: 'ELITE_TARGET_ONLY',
    teamOnlyFilter: true,
    isAmgCore: false,
    slowStartEligible: false,
    marketMode: 'DOUBLE_CHANCE',
    rho: -0.055,
    earlyGoalRate: 0.135,
    avgGoals: 2.75,
    liquidityTier: 'HIGH',
    tempoNote: 'Elite tactical tempo; club-registry gated (TEAM_ONLY_TARGETS + Step-Down + 2H>1H).',
  },
  {
    id: 'denmark2',
    name: 'Denmark 1st Division',
    shortName: 'DEN 1st',
    flag: '🇩🇰',
    espnSlugs: ['den.2'],
    soccerStatsKey: 'denmark2',
    theSportsDbId: '4624',
    federation: 'UEFA',
    tier: 'DOMESTIC_2',
    isAmgCore: true,
    slowStartEligible: false,
    marketMode: 'OVER_1_5_EXCLUSIVE',
    rho: -0.04,
    earlyGoalRate: 0.145,
    avgGoals: 2.95,
    liquidityTier: 'MID',
    tempoNote: 'High-scoring Nordic 2nd tier — Exclusively routed to Over 1.5 Goals.',
  },
  {
    id: 'argentina',
    name: 'Argentina Liga Profesional',
    shortName: 'ARG LPF',
    flag: '🇦🇷',
    espnSlugs: ['arg.1'],
    soccerStatsKey: 'argentina',
    theSportsDbId: '4406',
    federation: 'CONMEBOL',
    tier: 'DOMESTIC_1',
    isAmgCore: true,
    slowStartEligible: true,
    marketMode: 'DOUBLE_CHANCE',
    rho: -0.072,
    earlyGoalRate: 0.088,
    avgGoals: 2.18,
    liquidityTier: 'MID',
    tempoNote: 'Physical home-fortress league with high draw gravity — strict 1X/X2 edge.',
  },
  {
    id: 'argentina2',
    name: 'Argentina Primera Nacional',
    shortName: 'ARG PN',
    flag: '🇦🇷',
    espnSlugs: ['arg.2'],
    soccerStatsKey: 'argentina2',
    theSportsDbId: '4631',
    federation: 'CONMEBOL',
    tier: 'DOMESTIC_2',
    isAmgCore: false,
    slowStartEligible: true,
    marketMode: 'DOUBLE_CHANCE',
    rho: -0.08,
    earlyGoalRate: 0.075,
    avgGoals: 1.96,
    liquidityTier: 'LOW',
    tempoNote: 'Ultra-tight home advantage & slow opening quarters; prime 1X & 10m draw market.',
  },
  {
    id: 'ghana',
    name: 'Ghana Premier League',
    shortName: 'GHA PL',
    flag: '🇬🇭',
    espnSlugs: ['gha.1'],
    soccerStatsKey: 'ghana',
    theSportsDbId: '4782',
    federation: 'CAF',
    tier: 'DOMESTIC_1',
    isAmgCore: true,
    slowStartEligible: true,
    marketMode: 'DOUBLE_CHANCE',
    rho: -0.078,
    earlyGoalRate: 0.076,
    avgGoals: 1.98,
    liquidityTier: 'LOW',
    tempoNote: 'Strong home unbeaten floor & cautious first 15 minutes across CAF pitches.',
  },
  {
    id: 'cafcc',
    name: 'CAF Confederation Cup',
    shortName: 'CAF CC',
    flag: '🌍',
    espnSlugs: ['caf.confed'],
    soccerStatsKey: 'cafcc',
    theSportsDbId: '4820',
    federation: 'CAF',
    tier: 'CONTINENTAL_CUP',
    isAmgCore: true,
    isContinental: true,
    isCup: false,
    slowStartEligible: true,
    marketMode: 'DOUBLE_CHANCE',
    rho: -0.074,
    earlyGoalRate: 0.082,
    avgGoals: 2.12,
    liquidityTier: 'MID',
    tempoNote: 'Two-leg continental knockout — North African home fortresses dominate home legs.',
  },
  {
    id: 'iran',
    name: 'Iran Persian Gulf Pro League',
    shortName: 'IRN Pro',
    flag: '🇮🇷',
    espnSlugs: ['irn.1'],
    soccerStatsKey: 'iran',
    theSportsDbId: '4691',
    federation: 'AFC',
    tier: 'DOMESTIC_1',
    isAmgCore: true,
    slowStartEligible: true,
    marketMode: 'DOUBLE_CHANCE',
    rho: -0.08,
    earlyGoalRate: 0.068,
    avgGoals: 1.92,
    liquidityTier: 'LOW',
    tempoNote: 'Ultra-disciplined defensive league (<7% early goals); goldmine for 1X & 5m/10m draws.',
  },
  {
    id: 'afc2',
    name: 'AFC Champions League Two',
    shortName: 'AFC CL2',
    flag: '🌏',
    espnSlugs: ['afc.cup'],
    soccerStatsKey: 'afc2',
    theSportsDbId: '4821',
    federation: 'AFC',
    tier: 'CONTINENTAL_CUP',
    isAmgCore: true,
    isContinental: true,
    isCup: false,
    slowStartEligible: false,
    marketMode: 'DOUBLE_CHANCE',
    rho: -0.052,
    earlyGoalRate: 0.112,
    avgGoals: 2.65,
    liquidityTier: 'MID',
    tempoNote: 'East/West Asian continental travel creates heavy away fatigue (E13) & home 1X value.',
  },
  {
    id: 'morocco',
    name: 'Morocco Botola Pro',
    shortName: 'MAR Botola',
    flag: '🇲🇦',
    espnSlugs: ['mar.1'],
    soccerStatsKey: 'morocco',
    theSportsDbId: '4695',
    federation: 'CAF',
    tier: 'DOMESTIC_1',
    isAmgCore: true,
    slowStartEligible: true,
    marketMode: 'DOUBLE_CHANCE',
    rho: -0.076,
    earlyGoalRate: 0.072,
    avgGoals: 2.02,
    liquidityTier: 'LOW',
    tempoNote: 'Compact tactical structure, ferocious Casablanca/Tangier home crowds & slow starts.',
  },
  {
    id: 'southafrica',
    name: 'South African PSL',
    shortName: 'RSA PSL',
    flag: '🇿🇦',
    espnSlugs: ['rsa.1'],
    soccerStatsKey: 'southafrica',
    theSportsDbId: '4685',
    federation: 'CAF',
    tier: 'DOMESTIC_1',
    isAmgCore: true,
    slowStartEligible: true,
    marketMode: 'DOUBLE_CHANCE',
    rho: -0.075,
    earlyGoalRate: 0.074,
    avgGoals: 2.05,
    liquidityTier: 'MID',
    tempoNote: 'High-altitude Highveld venues + patient possession buildup; elite 1X & 10m draw DNA.',
  },
  {
    id: 'ethiopia',
    name: 'Ethiopian Premier League',
    shortName: 'ETH PL',
    flag: '🇪🇹',
    espnSlugs: ['eth.1'],
    soccerStatsKey: 'ethiopia',
    theSportsDbId: '4855',
    federation: 'CAF',
    tier: 'DOMESTIC_1',
    isAmgCore: true,
    slowStartEligible: true,
    marketMode: 'DOUBLE_CHANCE',
    rho: -0.078,
    earlyGoalRate: 0.075,
    avgGoals: 1.98,
    liquidityTier: 'LOW',
    tempoNote: 'High-altitude Addis/Hawassa venues (2,300m+) damp tempo; strict 1X/X2 safety.',
  },
  {
    id: 'afcon',
    name: 'AFCON 2027 Qualifiers',
    shortName: 'AFCON',
    flag: '🌍',
    espnSlugs: ['caf.nations', 'caf.nations_qual'],
    soccerStatsKey: 'afcon',
    theSportsDbId: '4500',
    federation: 'CAF',
    tier: 'CONTINENTAL_INTL',
    isAmgCore: true,
    isContinental: true,
    isCup: false,
    slowStartEligible: true,
    marketMode: 'DOUBLE_CHANCE',
    rho: -0.076,
    earlyGoalRate: 0.08,
    avgGoals: 2.04,
    liquidityTier: 'MID',
    tempoNote: 'Tight international tactical caution; home nations hold huge travel/climate edge.',
  },
  {
    id: 'egypt',
    name: 'Egypt Premier League',
    shortName: 'EGY PL',
    flag: '🇪🇬',
    espnSlugs: ['egy.1'],
    soccerStatsKey: 'egypt',
    theSportsDbId: '4689',
    federation: 'CAF',
    tier: 'DOMESTIC_1',
    isAmgCore: false,
    slowStartEligible: true,
    marketMode: 'DOUBLE_CHANCE',
    rho: -0.078,
    earlyGoalRate: 0.069,
    avgGoals: 2.04,
    liquidityTier: 'LOW',
    tempoNote: 'Al Ahly/Pyramids discipline + ultra-slow opening 15m across Cairo stadiums.',
  },
  {
    id: 'algeria',
    name: 'Algeria Ligue 1',
    shortName: 'ALG L1',
    flag: '🇩🇿',
    espnSlugs: ['alg.1'],
    soccerStatsKey: 'algeria',
    theSportsDbId: '4694',
    federation: 'CAF',
    tier: 'DOMESTIC_1',
    isAmgCore: false,
    slowStartEligible: true,
    marketMode: 'DOUBLE_CHANCE',
    rho: -0.08,
    earlyGoalRate: 0.065,
    avgGoals: 1.88,
    liquidityTier: 'LOW',
    tempoNote: 'Prime global slow-start league (<7% 1–15m goals) & brutal home unbeaten bias.',
  },
  {
    id: 'senegal',
    name: 'Senegal Ligue 1',
    shortName: 'SEN L1',
    flag: '🇸🇳',
    espnSlugs: ['sen.1'],
    soccerStatsKey: 'senegal',
    theSportsDbId: '4856',
    federation: 'CAF',
    tier: 'DOMESTIC_1',
    isAmgCore: false,
    slowStartEligible: true,
    marketMode: 'DOUBLE_CHANCE',
    rho: -0.079,
    earlyGoalRate: 0.071,
    avgGoals: 1.85,
    liquidityTier: 'LOW',
    tempoNote: 'Physical West African low-scoring league; strong 1X & early draw profile.',
  },
  {
    id: 'mali',
    name: 'Mali Première Division',
    shortName: 'MLI D1',
    flag: '🇲🇱',
    espnSlugs: ['mli.1'],
    soccerStatsKey: 'mali',
    theSportsDbId: '4857',
    federation: 'CAF',
    tier: 'DOMESTIC_1',
    isAmgCore: false,
    slowStartEligible: true,
    marketMode: 'DOUBLE_CHANCE',
    rho: -0.079,
    earlyGoalRate: 0.073,
    avgGoals: 1.90,
    liquidityTier: 'LOW',
    tempoNote: 'Tight low-margin fixtures with massive home field leverage.',
  },
  {
    id: 'kenya',
    name: 'Kenya Premier League',
    shortName: 'KEN PL',
    flag: '🇰🇪',
    espnSlugs: ['ken.1'],
    soccerStatsKey: 'kenya',
    theSportsDbId: '4783',
    federation: 'CAF',
    tier: 'DOMESTIC_1',
    isAmgCore: false,
    slowStartEligible: true,
    marketMode: 'DOUBLE_CHANCE',
    rho: -0.077,
    earlyGoalRate: 0.075,
    avgGoals: 1.94,
    liquidityTier: 'LOW',
    tempoNote: 'High-elevation Nairobi/Machakos pitches + disciplined defensive openings.',
  },
];

export const AMG_CORE_LEAGUES = SYSTEM_LEAGUES.filter((l) => l.isAmgCore);

/**
 * 5-LAYER PERMANENT COMPETITION & ENTITY EXCLUSIONS
 *  - DFB-Pokal (ger.dfb_pokal / ~l:3954~) — blocked at ESPN fetch, parser, analyzer, storage, ledger
 *  - Women's football, NCAA/college, U17–U23 youth, reserves/B-teams, friendlies
 *  - Exeter City permanently excluded from 2H > 1H Anchor Club list
 */
export const PERMANENT_EXCLUDED_SLUGS = new Set([
  'ger.dfb_pokal',
  'dfb_pokal',
  'dfb-pokal',
  'fifa.friendly',
  'club.friendly',
  'ncaa',
]);

export const PERMANENT_EXCLUDED_UID_TOKENS = ['~l:3954~'];

export const PERMANENT_EXCLUDED_PATTERNS = [
  /dfb[\s-]*pokal/i,
  /ger\.dfb_pokal/i,
  /\bwomen\b|\bfemenin|\bfeminin|\bladies\b|\bnwsl\b|\bwsl\b|\buwcl\b|\(w\)/i,
  /\bncaa\b|\bcollege\b|\buniversity\b/i,
  /\bu[\s-]?(17|18|19|20|21|23)\b|\byouth\b|\bprimavera\b|\bacademy\b/i,
  /\breserves?\b|\bii\b$|\b\s+b$/i,
  /\bfriendl(y|ies)\b|\bclub friendly\b|\binternational friendly\b/i,
];

export const EXCLUDED_2H_ANCHORS = new Set(['exeter city', 'exeter']);

/**
 * 51 Core Elite Target Clubs (TEAM_ONLY_TARGETS across UEFA Top-5, CAF Giants, CONMEBOL, AFC)
 */
export const TEAM_ONLY_TARGETS = [
  // Europe Top-5 & UEFA Elite (29)
  'Manchester City', 'Arsenal', 'Liverpool', 'Chelsea', 'Aston Villa', 'Newcastle United', 'Tottenham Hotspur',
  'Barcelona', 'Real Madrid', 'Atletico Madrid',
  'Inter Milan', 'AC Milan', 'Juventus', 'Atalanta', 'Napoli', 'AS Roma', 'Lazio',
  'Bayern Munich', 'Bayer Leverkusen', 'Borussia Dortmund', 'RB Leipzig',
  'Paris Saint-Germain', 'Sporting CP', 'Benfica', 'FC Porto',
  'PSV Eindhoven', 'Feyenoord', 'Galatasaray', 'Panathinaikos',
  // Africa CAF Giants (12)
  'Al Ahly', 'Pyramids FC', 'Mamelodi Sundowns', 'Orlando Pirates',
  'Esperance Tunis', 'RS Berkane', 'FAR Rabat', 'Raja Casablanca', 'Wydad AC',
  'USM Alger', 'CR Belouizdad', 'MC Alger',
  // South America CONMEBOL Giants (5)
  'River Plate', 'Boca Juniors', 'Racing Club', 'Estudiantes LP', 'Velez Sarsfield',
  // Asia / Middle East AFC Giants (5)
  'Al-Hilal', 'Persepolis', 'Esteghlal', 'Sepahan', 'Tractor',
];

/**
 * 10 Elite High-Win-Rate Streak Clubs (75%–93% win rate — protected with 1X/X2)
 */
export const ELITE_STREAK_CLUBS = {
  'barcelona': { winRate: 92.9, note: '92.9% W — 4.0 GF/g, protect against post-UCL 1-1 trap' },
  'al hilal': { winRate: 92.0, note: '92% W (11/12) — protect after midweek AFC travel' },
  'panathinaikos': { winRate: 92.0, note: '92% W (11/12) — short domestic odds, use Live Sniper' },
  'lazio': { winRate: 84.6, note: '84.6% W (Unbeaten 11-2-0) — monitor E13 Europe rest' },
  'galatasaray': { winRate: 83.0, note: '83% W (Unbeaten 10-2-0) — RAMS Park home fortress' },
  'real madrid': { winRate: 78.6, note: '78.6% W (10W run) — elite late-goal inevitability' },
  'atletico madrid': { winRate: 78.6, note: '78.6% W — Metropolitano fortress' },
  'inter milan': { winRate: 76.9, note: '76.9% W (100% Home) — avoid <1.10 pre-match trap' },
  'arsenal': { winRate: 75.0, note: '75% W (100% Home) — #1 set-piece xG (E11)' },
  'paris saint germain': { winRate: 75.0, note: '75% W — watch pre-UCL complacent 1-1 draws' },
};

/**
 * 10 Step-Down Tier 1 Clubs (90%–100% Over 2.5 → converted to Over 1.5 Goals)
 */
export const STEP_DOWN_TIER1_O15 = {
  'fc vaduz': { rate: 100.0, record: '15/15 O2.5', homeOnly: false },
  'vaduz': { rate: 100.0, record: '15/15 O2.5', homeOnly: false },
  'fc liefering': { rate: 100.0, record: '100% O2.5', homeOnly: false },
  'liefering': { rate: 100.0, record: '100% O2.5', homeOnly: false },
  'viking fk': { rate: 100.0, record: '100% Home O2.5', homeOnly: true },
  'viking': { rate: 100.0, record: '100% Home O2.5', homeOnly: true },
  'kongsvinger': { rate: 100.0, record: '100% Home O2.5', homeOnly: true },
  'barcelona': { rate: 92.9, record: '4.0 GF/g O2.5', homeOnly: false },
  'bayer leverkusen': { rate: 90.9, record: '90.9% O2.5', homeOnly: false },
  'fc augsburg': { rate: 90.9, record: '10/11 O2.5', homeOnly: false },
  'augsburg': { rate: 90.9, record: '10/11 O2.5', homeOnly: false },
  'al sadd': { rate: 90.9, record: '90.9% O2.5', homeOnly: false },
  'maccabi haifa': { rate: 90.9, record: '10/11 O2.5', homeOnly: false },
  'maccabi petah tikva': { rate: 90.9, record: '10/11 O2.5', homeOnly: false },
};

/**
 * 14 Step-Down Tier 2 Clubs (100% Over 1.5 → converted to Over 0.5 Goals via Live 20'-30' 0-0 >= 1.18)
 */
export const STEP_DOWN_TIER2_O05 = {
  'barcelona': { rate: 100, record: '100% O1.5' },
  'ac milan': { rate: 100, record: '100% O1.5' },
  'bayer leverkusen': { rate: 100, record: '100% O1.5' },
  'rb leipzig': { rate: 100, record: '100% O1.5' },
  'fc augsburg': { rate: 100, record: '100% O1.5' },
  'tsg hoffenheim': { rate: 100, record: '100% O1.5' },
  'hoffenheim': { rate: 100, record: '100% O1.5' },
  'fiorentina': { rate: 100, record: '100% O1.5' },
  'sassuolo': { rate: 100, record: '100% O1.5' },
  'torino': { rate: 100, record: '100% O1.5', lowBlockWarning: true },
  'brentford': { rate: 100, record: '12/12 O1.5' },
  'brighton': { rate: 100, record: '26G in 12' },
  'brighton hove albion': { rate: 100, record: '26G in 12' },
  'hearts': { rate: 100, record: '14/14 O1.5' },
  'heart of midlothian': { rate: 100, record: '14/14 O1.5' },
  'rc strasbourg': { rate: 100, record: '100% O1.5' },
  'strasbourg': { rate: 100, record: '100% O1.5' },
  'le mans': { rate: 100, record: '100% O1.5' },
};

/**
 * 11 Verified 2H > 1H Anchor Clubs (Exeter City PERMANENTLY EXCLUDED)
 */
export const SECOND_HALF_ANCHOR_CLUBS = {
  'gamba osaka': { record: '16/16 (100%)', lambda1HShare: 0.365, tieRisk: 'LOW', note: 'Premier 2H > 1H & 0-0 HT Pivot club' },
  'milton keynes dons': { record: '16/16 (100%)', lambda1HShare: 0.375, tieRisk: 'HIGH', note: 'L2 ~30.8% tie trap — require 0-0 HT >= 1.25 or 2H>1H >= 1.91' },
  'mk dons': { record: '16/16 (100%)', lambda1HShare: 0.375, tieRisk: 'HIGH', note: 'L2 ~30.8% tie trap — require 0-0 HT >= 1.25 or 2H>1H >= 1.91' },
  'oud heverlee leuven': { record: '14/14 (100%)', lambda1HShare: 0.370, tieRisk: 'MODERATE', note: 'Cautious 1H shape opens wide after 55\'' },
  'oh leuven': { record: '14/14 (100%)', lambda1HShare: 0.370, tieRisk: 'MODERATE', note: 'Cautious 1H shape opens wide after 55\'' },
  'benfica': { record: '12/12 (100%)', lambda1HShare: 0.370, tieRisk: 'LOW', note: '100% 2H > 1H domestic record & deep bench (E12)' },
  'as monaco': { record: '12/12 (100%)', lambda1HShare: 0.380, tieRisk: 'LOW', note: 'Explosive athletic bench tears tired Ligue 1 legs after 60\'' },
  'monaco': { record: '12/12 (100%)', lambda1HShare: 0.380, tieRisk: 'LOW', note: 'Explosive athletic bench tears tired Ligue 1 legs after 60\'' },
  'union berlin': { record: '11/11 (100%)', lambda1HShare: 0.365, tieRisk: 'MODERATE', note: 'Alte Forsterei 1H low-block -> 2H set-pieces & subs' },
  'fc st pauli': { record: 'Verified Anchor', lambda1HShare: 0.375, tieRisk: 'MODERATE', note: 'Compact Millerntor 1H + strong late push' },
  'st pauli': { record: 'Verified Anchor', lambda1HShare: 0.375, tieRisk: 'MODERATE', note: 'Compact Millerntor 1H + strong late push' },
  'tottenham hotspur': { record: 'Verified Anchor', lambda1HShare: 0.385, tieRisk: 'LOW', note: 'High-tempo 2H surge as opponents tire' },
  'tottenham': { record: 'Verified Anchor', lambda1HShare: 0.385, tieRisk: 'LOW', note: 'High-tempo 2H surge as opponents tire' },
  'fc nantes': { record: 'Verified Anchor', lambda1HShare: 0.375, tieRisk: 'MODERATE', note: 'Cagey 1H opens late when chasing/countering' },
  'nantes': { record: 'Verified Anchor', lambda1HShare: 0.375, tieRisk: 'MODERATE', note: 'Cagey 1H opens late when chasing/countering' },
  'vissel kobe': { record: 'Verified Anchor', lambda1HShare: 0.370, tieRisk: 'LOW', note: 'Superior J1 conditioning & relentless 2H pressure' },
  'sevilla': { record: 'Verified Anchor', lambda1HShare: 0.380, tieRisk: 'MODERATE', note: 'Cautious 1H La Liga rhythm + Sanchez-Pizjuan 2H lift' },
  'sevilla fc': { record: 'Verified Anchor', lambda1HShare: 0.380, tieRisk: 'MODERATE', note: 'Cautious 1H La Liga rhythm + Sanchez-Pizjuan 2H lift' },
};

/**
 * Unicode NFD normalization & club prefix/suffix stripping for zero-duplicate cross-provider matching.
 */
const CLUB_NOISE_WORDS = new Set([
  'fc', 'cf', 'ca', 'sc', 'ac', 'as', 'rc', 'cd', 'ud', 'sd', 'sk', 'fk', 'bk', 'ik', 'if',
  'hsc', 'sfc', 'osc', 'ogc', 'aj', 'stade', 'racing', 'hotspur', 'calcio', 'istanbul',
  'tehran', 'madeira', 'united', 'city', 'rovers', 'town', 'athletic', 'atletico', 'sporting',
  'club', 'clube', 'real', 'deportivo', 'football', 'futbol', 'sv', 'vfb', 'tsv', 'rb',
  'us', 'ss', 'ssc', 'afc', 'de', 'la', 'el', 'al', 'es', 'cs',
]);

export function normalizeTeamName(name = '') {
  return String(name || '')
    .replace(/ø/gi, 'o')
    .replace(/æ/gi, 'ae')
    .replace(/ß/gi, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function coreTeamTokens(name = '') {
  const norm = normalizeTeamName(name);
  const tokens = norm.split(' ').filter(Boolean);
  const stripped = tokens.filter((t) => !CLUB_NOISE_WORDS.has(t) && t.length > 1);
  return stripped.length > 0 ? stripped : tokens;
}

export function teamsSimilar(nameA = '', nameB = '') {
  const a = normalizeTeamName(nameA);
  const b = normalizeTeamName(nameB);
  if (!a || !b) return false;
  if (a === b || a.includes(b) || b.includes(a)) return true;

  // Common canonical aliases
  const aliasPairs = [
    ['inter milan', 'internazionale'],
    ['inter', 'internazionale'],
    ['paris saint germain', 'psg'],
    ['tottenham hotspur', 'spurs'],
    ['milton keynes dons', 'mk dons'],
    ['oud heverlee leuven', 'oh leuven'],
    ['ittihad tanger', 'ir tanger'],
    ['cr belouizdad', 'belouizdad'],
    ['mamelodi sundowns', 'sundowns'],
    ['esperance tunis', 'esperance sportive de tunis'],
    ['atletico madrid', 'atletico de madrid'],
    ['heart of midlothian', 'hearts'],
    ['brighton hove albion', 'brighton'],
    ['estudiantes lp', 'estudiantes de la plata'],
    ['velez sarsfield', 'velez'],
  ];
  for (const [x, y] of aliasPairs) {
    if ((a.includes(x) && b.includes(y)) || (a.includes(y) && b.includes(x))) return true;
  }

  const tokA = coreTeamTokens(a);
  const tokB = coreTeamTokens(b);
  if (!tokA.length || !tokB.length) return false;
  const setB = new Set(tokB);
  const overlap = tokA.filter((t) => setB.has(t)).length;
  const ratio = overlap / Math.min(tokA.length, tokB.length);
  return ratio >= 0.65;
}

export function isSameFixturePair(matchA, matchB) {
  if (!matchA || !matchB) return false;
  const dateA = (matchA.dateIso || matchA.date || '').slice(0, 10);
  const dateB = (matchB.dateIso || matchB.date || '').slice(0, 10);
  if (dateA && dateB && dateA !== dateB) return false;
  return teamsSimilar(matchA.homeTeam, matchB.homeTeam) && teamsSimilar(matchA.awayTeam, matchB.awayTeam);
}

export function canonicalFixtureKey(dateIso, homeTeam, awayTeam) {
  const d = String(dateIso || '').slice(0, 10);
  const h = coreTeamTokens(homeTeam).join('_') || normalizeTeamName(homeTeam);
  const a = coreTeamTokens(awayTeam).join('_') || normalizeTeamName(awayTeam);
  return `${d}::${h}::${a}`;
}

/**
 * 5-Layer Exclusion Guard — called at ESPN ingestion, parser, analyzer, storage, and ledger.
 */
export function isExcludedCompetition({ slug = '', uid = '', leagueName = '', homeTeam = '', awayTeam = '', links = [] } = {}) {
  const s = String(slug || '').toLowerCase();
  if (PERMANENT_EXCLUDED_SLUGS.has(s)) return true;

  const u = String(uid || '').toLowerCase();
  for (const tok of PERMANENT_EXCLUDED_UID_TOKENS) {
    if (u.includes(tok)) return true;
  }

  const linkHrefs = Array.isArray(links)
    ? links.map((l) => (typeof l === 'string' ? l : l?.href || '')).join(' ')
    : '';
  const combined = `${s} ${leagueName} ${homeTeam} ${awayTeam} ${linkHrefs}`;
  for (const re of PERMANENT_EXCLUDED_PATTERNS) {
    if (re.test(combined)) return true;
  }
  return false;
}

export function findSystemLeagueBySlug(slug = '', leagueName = '') {
  const s = String(slug || '').toLowerCase().trim();
  const n = String(leagueName || '').toLowerCase().trim();

  // Direct slug match first (non-elite specific system leagues take priority)
  for (const league of SYSTEM_LEAGUES) {
    if (!league.teamOnlyFilter && league.espnSlugs.includes(s)) return league;
  }
  // Elite target leagues
  for (const league of SYSTEM_LEAGUES) {
    if (league.teamOnlyFilter && league.espnSlugs.includes(s)) return league;
  }
  // Fuzzy name match for non-ESPN providers
  for (const league of SYSTEM_LEAGUES) {
    if (n && (n.includes(league.name.toLowerCase()) || league.name.toLowerCase().includes(n))) {
      return league;
    }
  }
  return null;
}

export function isTargetRegistryClub(teamName = '') {
  const norm = normalizeTeamName(teamName);
  if (!norm) return false;
  if (TEAM_ONLY_TARGETS.some((t) => teamsSimilar(norm, t))) return true;
  if (Object.keys(STEP_DOWN_TIER1_O15).some((t) => teamsSimilar(norm, t))) return true;
  if (Object.keys(STEP_DOWN_TIER2_O05).some((t) => teamsSimilar(norm, t))) return true;
  if (Object.keys(SECOND_HALF_ANCHOR_CLUBS).some((t) => teamsSimilar(norm, t))) return true;
  return false;
}

export function getSecondHalfAnchor(teamName = '') {
  const norm = normalizeTeamName(teamName);
  if (!norm || EXCLUDED_2H_ANCHORS.has(norm) || norm.includes('exeter')) return null;
  for (const [key, data] of Object.entries(SECOND_HALF_ANCHOR_CLUBS)) {
    if (teamsSimilar(norm, key)) return { club: key, ...data };
  }
  return null;
}

export function getStepDownTier1(teamName = '') {
  const norm = normalizeTeamName(teamName);
  if (!norm) return null;
  for (const [key, data] of Object.entries(STEP_DOWN_TIER1_O15)) {
    if (teamsSimilar(norm, key)) return { club: key, ...data };
  }
  return null;
}

export function getStepDownTier2(teamName = '') {
  const norm = normalizeTeamName(teamName);
  if (!norm) return null;
  for (const [key, data] of Object.entries(STEP_DOWN_TIER2_O05)) {
    if (teamsSimilar(norm, key)) return { club: key, ...data };
  }
  return null;
}

export function getEliteStreakInfo(teamName = '') {
  const norm = normalizeTeamName(teamName);
  if (!norm) return null;
  for (const [key, data] of Object.entries(ELITE_STREAK_CLUBS)) {
    if (teamsSimilar(norm, key)) return { club: key, ...data };
  }
  return null;
}

export function getTodayIsoUtc(now = new Date()) {
  return now.toISOString().slice(0, 10);
}
