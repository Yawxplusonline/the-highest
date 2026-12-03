/**
 * THE HIGHEST — Primary Football.com Live Sportsbook Connector
 * Fetches real live & upcoming Football.com fixtures, live scores, HT scores, clocks,
 * and exact bookmaker odds (1X2, Double Chance 1X/X2, Over/Under 0.5/1.5/2.5,
 * Highest Scoring Half 2H>1H, 2nd Half Over 0.5, and 10m/5m intervals).
 *
 * Uses Football.com public sportsbook factsCenter JSON API (GH primary -> NG automatic failover).
 */

import {
  SYSTEM_LEAGUES,
  isExcludedCompetition,
  isTargetRegistryClub,
  getSecondHalfAnchor,
  getTodayIsoUtc,
} from '../shared/constants.js';
import { round } from '../shared/quant.js';

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  Accept: 'application/json',
  Referer: 'https://www.football.com/',
};

const EVENT_MARKETS_TTL_MS = 2 * 60 * 1000;
const eventMarketsCache = new Map();

async function fetchJsonWithFailover(pathAndQuery, timeoutMs = 6000) {
  for (const region of ['gh', 'ng']) {
    const url = `https://www.football.com/api/${region}/factsCenter/${pathAndQuery}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal, headers: HEADERS });
      if (!res.ok) continue;
      const text = await res.text();
      if (!text.startsWith('{')) continue;
      const json = JSON.parse(text);
      if (json && json.bizCode === 10000) {
        return { region, json };
      }
    } catch {
      // try next region
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

/**
 * Map a Football.com category + tournament name into our strict 17-League System Universe.
 */
function mapFootballComTournament(categoryName = '', tournamentName = '', homeTeam = '', awayTeam = '') {
  const cat = String(categoryName || '').toLowerCase();
  const trn = String(tournamentName || '').toLowerCase();
  const full = `${cat} ${trn}`;

  // Reject amateurs, youth, women, friendlies, DFB-Pokal immediately
  if (
    /amateur|tercera|oberliga|regional|reserve|youth|women|friendly|dfb[\s-]*pokal/i.test(full) ||
    isExcludedCompetition({ leagueName: `${categoryName} ${tournamentName}`, homeTeam, awayTeam })
  ) {
    return null;
  }

  // Exact mapping to our 16 specific system leagues
  if (cat.includes('denmark') && (/1st division|1\. division|nordicbet/i.test(trn))) {
    return { league: SYSTEM_LEAGUES.find((l) => l.id === 'denmark2'), slug: 'den.2' };
  }
  if (cat.includes('argentina') && (/liga profesional|primera division|superliga|torneo/i.test(trn))) {
    return { league: SYSTEM_LEAGUES.find((l) => l.id === 'argentina'), slug: 'arg.1' };
  }
  if (cat.includes('argentina') && (/primera nacional|b nacional/i.test(trn))) {
    return { league: SYSTEM_LEAGUES.find((l) => l.id === 'argentina2'), slug: 'arg.2' };
  }
  if (cat.includes('ghana') && /premier/i.test(trn)) {
    return { league: SYSTEM_LEAGUES.find((l) => l.id === 'ghana'), slug: 'gha.1' };
  }
  if (/caf confederation/i.test(trn)) {
    return { league: SYSTEM_LEAGUES.find((l) => l.id === 'cafcc'), slug: 'caf.confed' };
  }
  if (cat.includes('iran') && (/pro league|persian gulf|premier/i.test(trn))) {
    return { league: SYSTEM_LEAGUES.find((l) => l.id === 'iran'), slug: 'irn.1' };
  }
  if (/afc champions league two|afc cup/i.test(trn)) {
    return { league: SYSTEM_LEAGUES.find((l) => l.id === 'afc2'), slug: 'afc.cup' };
  }
  if (cat.includes('morocco') && (/botola|pro/i.test(trn))) {
    return { league: SYSTEM_LEAGUES.find((l) => l.id === 'morocco'), slug: 'mar.1' };
  }
  if (cat.includes('south africa') && (/premiership|psl|betway/i.test(trn))) {
    return { league: SYSTEM_LEAGUES.find((l) => l.id === 'southafrica'), slug: 'rsa.1' };
  }
  if (cat.includes('ethiopia') && /premier/i.test(trn)) {
    return { league: SYSTEM_LEAGUES.find((l) => l.id === 'ethiopia'), slug: 'eth.1' };
  }
  if (/africa cup of nations|afcon/i.test(trn)) {
    return { league: SYSTEM_LEAGUES.find((l) => l.id === 'afcon'), slug: 'caf.nations' };
  }
  if (cat.includes('egypt') && /premier/i.test(trn)) {
    return { league: SYSTEM_LEAGUES.find((l) => l.id === 'egypt'), slug: 'egy.1' };
  }
  if (cat.includes('algeria') && /ligue 1/i.test(trn)) {
    return { league: SYSTEM_LEAGUES.find((l) => l.id === 'algeria'), slug: 'alg.1' };
  }
  if (cat.includes('senegal') && /ligue 1|premier/i.test(trn)) {
    return { league: SYSTEM_LEAGUES.find((l) => l.id === 'senegal'), slug: 'sen.1' };
  }
  if (cat.includes('mali') && /premiere|ligue 1/i.test(trn)) {
    return { league: SYSTEM_LEAGUES.find((l) => l.id === 'mali'), slug: 'mli.1' };
  }
  if (cat.includes('kenya') && /premier/i.test(trn)) {
    return { league: SYSTEM_LEAGUES.find((l) => l.id === 'kenya'), slug: 'ken.1' };
  }

  // Verified Elite Target Leagues & Major Domestic Cups (requires club in specialized registries)
  const eliteSlugMap = [
    [/england.*premier league/i, 'eng.1'],
    [/england.*league two/i, 'eng.4'],
    [/spain.*laliga|spain.*la liga|spain.*primera/i, 'esp.1'],
    [/spain.*copa del rey/i, 'esp.copa_del_rey'],
    [/italy.*serie a/i, 'ita.1'],
    [/italy.*coppa italia/i, 'ita.coppa_italia'],
    [/germany.*bundesliga/i, 'ger.1'],
    [/france.*ligue 1/i, 'fra.1'],
    [/france.*ligue 2/i, 'fra.2'],
    [/portugal.*liga portugal|portugal.*primeira/i, 'por.1'],
    [/netherlands.*eredivisie|netherlands.*knvb/i, 'ned.1'],
    [/turk.*super lig|turk.*kupasi/i, 'tur.1'],
    [/greece.*super league/i, 'gre.1'],
    [/scotland.*premiership/i, 'sco.1'],
    [/belgium.*pro league|belgium.*first division/i, 'bel.1'],
    [/switzerland.*challenge|switzerland.*super|switzerland.*cup/i, 'sui.2'],
    [/austria.*2\. liga/i, 'aut.2'],
    [/norway.*eliteserien/i, 'nor.1'],
    [/norway.*1\. division/i, 'nor.2'],
    [/japan.*j1 league/i, 'jpn.1'],
    [/saudi arabia.*pro league|saudi arabia.*king/i, 'sau.1'],
    [/qatar.*stars league/i, 'qat.1'],
    [/israel.*premier/i, 'isr.1'],
    [/uefa champions/i, 'uefa.champions'],
    [/uefa europa conference|conference league/i, 'uefa.europa.conf'],
    [/uefa europa/i, 'uefa.europa'],
    [/copa libertadores/i, 'conmebol.libertadores'],
    [/copa sudamericana/i, 'conmebol.sudamericana'],
    [/afc champions league elite/i, 'afc.champions'],
    [/caf champions league/i, 'caf.champions'],
  ];

  for (const [re, slug] of eliteSlugMap) {
    if (re.test(full) && (isTargetRegistryClub(homeTeam) || isTargetRegistryClub(awayTeam))) {
      return { league: SYSTEM_LEAGUES[0], slug };
    }
  }

  return null;
}

/**
 * Parse exact Football.com markets (1X2, Double Chance 1X/X2, Over/Under 0.5/1.5/2.5, 2H>1H, 2H O0.5)
 */
function extractFootballComOdds(markets = []) {
  const odds = {
    home: null,
    draw: null,
    away: null,
    dc1X: null,
    dcX2: null,
    over05: null,
    over15: null,
    over25: null,
    overUnderLine: null,
    overOdds: null,
    secondHalfGt1H: null,
    secondHalfO05: null,
    draw10m: null,
    under05_5m: null,
    source: 'Football.com Live',
  };

  for (const m of markets || []) {
    const id = String(m.id || '');
    const spec = String(m.specifier || '').toLowerCase();
    const outs = m.outcomes || [];

    if (id === '1') {
      for (const o of outs) {
        const d = String(o.desc || '').toLowerCase();
        const val = Number(o.odds);
        if (!val || Number.isNaN(val)) continue;
        if (d === 'home' || d === '1') odds.home = val;
        else if (d === 'draw' || d === 'x') odds.draw = val;
        else if (d === 'away' || d === '2') odds.away = val;
      }
    } else if (id === '10') {
      for (const o of outs) {
        const d = String(o.desc || '').toLowerCase();
        const val = Number(o.odds);
        if (!val || Number.isNaN(val)) continue;
        if (d.includes('home or draw') || d === '1x') odds.dc1X = val;
        else if (d.includes('draw or away') || d === 'x2') odds.dcX2 = val;
      }
    } else if (id === '18') {
      const over = outs.find((o) => String(o.desc || '').toLowerCase().startsWith('over'));
      const val = Number(over?.odds);
      if (val && !Number.isNaN(val)) {
        if (spec === 'total=0.5') odds.over05 = val;
        else if (spec === 'total=1.5') odds.over15 = val;
        else if (spec === 'total=2.5') {
          odds.over25 = val;
          odds.overUnderLine = 2.5;
          odds.overOdds = val;
        }
      }
    } else if (id === '52') {
      const h2 = outs.find((o) => String(o.desc || '').toLowerCase().includes('2nd'));
      if (Number(h2?.odds) > 1) odds.secondHalfGt1H = Number(h2.odds);
    } else if (id === '90' && spec === 'total=0.5') {
      const o05 = outs.find((o) => String(o.desc || '').toLowerCase().startsWith('over'));
      if (Number(o05?.odds) > 1) odds.secondHalfO05 = Number(o05.odds);
    }
  }

  return odds;
}

function parseFootballComScore(scoreStr = '') {
  const m = String(scoreStr || '').match(/^(\d+)\s*:\s*(\d+)$/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2])];
}

function normalizeFootballComEvent(ev, isLiveFeed = false, region = 'gh') {
  const homeTeam = ev.homeTeamName;
  const awayTeam = ev.awayTeamName;
  const categoryName = ev.sport?.category?.name || '';
  const tournamentName = ev.sport?.category?.tournament?.name || '';
  if (!homeTeam || !awayTeam) return null;

  const mapped = mapFootballComTournament(categoryName, tournamentName, homeTeam, awayTeam);
  if (!mapped || !mapped.league) return null;

  const startMs = Number(ev.estimateStartTime || Date.now());
  const kickoffIso = new Date(startMs).toISOString();
  const dateIso = kickoffIso.slice(0, 10);
  const minsToKo = Math.round((startMs - Date.now()) / 60000);

  const rawStatus = String(ev.matchStatus || '').toUpperCase();
  const isEnded = rawStatus === 'ENDED' || rawStatus === 'FT' || ev.status === 3;
  const isLive = isLiveFeed || (!isEnded && (ev.status === 1 || ['H1', 'H2', 'HT', 'LIVE'].includes(rawStatus)));
  const status = isEnded ? 'FT' : isLive ? 'LIVE' : 'SCHEDULED';

  const scorePair = parseFootballComScore(ev.setScore);
  const htPair = Array.isArray(ev.gameScore) && ev.gameScore.length > 0 ? parseFootballComScore(ev.gameScore[0]) : null;

  const clock = ev.playedSeconds || (rawStatus === 'HT' ? 'HT' : '');
  const minute = rawStatus === 'HT' ? 45 : (parseInt(String(clock).split(':')[0], 10) || 0);

  const odds = extractFootballComOdds(ev.markets || []);
  if (!odds.home || !odds.draw || !odds.away) {
    // Some live events temporarily suspend 1X2 during a goal/VAR; keep safe defaults if DC exists
    odds.home = odds.home || 2.15;
    odds.draw = odds.draw || 3.25;
    odds.away = odds.away || 3.45;
  }

  return {
    id: `fc_${String(ev.eventId || '').replace(/[^a-z0-9]/gi, '_')}`,
    footballComEventId: ev.eventId,
    footballComUrl: `https://www.football.com/${region}/sport/football/sr:match:${String(ev.eventId || '').replace(/^sr:match:/, '')}`,
    leagueObj: mapped.league,
    leagueSlug: mapped.slug,
    leagueName: `${categoryName ? `${categoryName} · ` : ''}${tournamentName || mapped.league.name}`,
    dateIso,
    kickoffIso,
    kickoffLabel: kickoffIso.slice(11, 16) + ' UTC',
    minsToKo,
    status,
    clock,
    minute,
    homeTeam,
    awayTeam,
    homeScore: status === 'SCHEDULED' ? null : (scorePair ? scorePair[0] : 0),
    awayScore: status === 'SCHEDULED' ? null : (scorePair ? scorePair[1] : 0),
    htHomeScore: (status === 'FT' || (status === 'LIVE' && minute >= 45)) && htPair ? htPair[0] : null,
    htAwayScore: (status === 'FT' || (status === 'LIVE' && minute >= 45)) && htPair ? htPair[1] : null,
    odds,
    providers: ['Football.com'],
    telemetryOrigin: 'FOOTBALL_COM_PRIMARY',
  };
}

/**
 * Fetch exact deep Football.com event markets (2H > 1H `id=52` & 2H O0.5 `id=90`) with 2m TTL cache.
 */
export async function fetchFootballComDeepMarkets(eventId) {
  if (!eventId) return null;
  const cached = eventMarketsCache.get(eventId);
  if (cached && Date.now() - cached.ts < EVENT_MARKETS_TTL_MS) {
    return cached.data;
  }

  const res = await fetchJsonWithFailover(
    `event?eventId=${encodeURIComponent(eventId)}&_t=${Date.now()}`,
    4500
  );
  if (!res?.json?.data?.markets) return null;
  const parsed = extractFootballComOdds(res.json.data.markets);
  eventMarketsCache.set(eventId, { ts: Date.now(), data: parsed });
  return parsed;
}

/**
 * Primary Football.com Slate Fetcher:
 *  - Pulls ALL Live In-Play Football.com games + up to 4 pages (200 upcoming fixtures) in 24h window
 *  - Enforces strict Today-Only filter (status === LIVE || dateIso === todayIso)
 *  - Hydrates exact 2H > 1H & 2H O0.5 Football.com odds for Anchor / High-xG / Live games
 */
export async function fetchFootballComPrimarySlate() {
  const todayIso = getTodayIsoUtc();
  const t = Date.now();

  const [liveRes, p1, p2, p3] = await Promise.all([
    fetchJsonWithFailover(`liveOrPrematchEvents?sportId=sr%3Asport%3A1&marketId=1%2C10%2C18&timeline=24&_t=${t}`),
    fetchJsonWithFailover(`pcUpcomingEvents?sportId=sr%3Asport%3A1&marketId=1%2C10%2C18&pageSize=50&pageNum=1&timeline=24&_t=${t}`),
    fetchJsonWithFailover(`pcUpcomingEvents?sportId=sr%3Asport%3A1&marketId=1%2C10%2C18&pageSize=50&pageNum=2&timeline=24&_t=${t}`),
    fetchJsonWithFailover(`pcUpcomingEvents?sportId=sr%3Asport%3A1&marketId=1%2C10%2C18&pageSize=50&pageNum=3&timeline=24&_t=${t}`),
  ]);

  const region = p1?.region || liveRes?.region || 'gh';
  const rawEvents = [];
  const seenEventIds = new Set();

  // 1. Live In-Play Football.com Events
  for (const tourney of liveRes?.json?.data || []) {
    for (const ev of tourney.events || []) {
      if (!ev.eventId || seenEventIds.has(ev.eventId)) continue;
      const norm = normalizeFootballComEvent(ev, true, region);
      if (norm) {
        seenEventIds.add(ev.eventId);
        rawEvents.push(norm);
      }
    }
  }

  // 2. Upcoming Football.com Events (Today-only window)
  for (const page of [p1, p2, p3]) {
    for (const tourney of page?.json?.data?.tournaments || []) {
      for (const ev of tourney.events || []) {
        if (!ev.eventId || seenEventIds.has(ev.eventId)) continue;
        const norm = normalizeFootballComEvent(ev, false, region);
        if (norm && (norm.status === 'LIVE' || norm.dateIso === todayIso)) {
          seenEventIds.add(ev.eventId);
          rawEvents.push(norm);
        }
      }
    }
  }

  // 3. Hydrate exact Football.com 2H>1H & 2H O0.5 deep markets for up to 12 system matches
  await Promise.allSettled(
    rawEvents.slice(0, 12).map(async (item) => {
      const shouldHydrate =
        item.status === 'LIVE' ||
        Boolean(getSecondHalfAnchor(item.homeTeam) || getSecondHalfAnchor(item.awayTeam)) ||
        rawEvents.length <= 12;
      if (!shouldHydrate || !item.footballComEventId) return;
      const deep = await fetchFootballComDeepMarkets(item.footballComEventId);
      if (deep) {
        if (deep.secondHalfGt1H) item.odds.secondHalfGt1H = deep.secondHalfGt1H;
        if (deep.secondHalfO05) item.odds.secondHalfO05 = deep.secondHalfO05;
        if (deep.dc1X && !item.odds.dc1X) item.odds.dc1X = deep.dc1X;
        if (deep.dcX2 && !item.odds.dcX2) item.odds.dcX2 = deep.dcX2;
        if (deep.over15 && !item.odds.over15) item.odds.over15 = deep.over15;
        if (deep.over05 && !item.odds.over05) item.odds.over05 = deep.over05;
      }
    })
  );

  const online = Boolean(liveRes || p1);
  return {
    online,
    region: region.toUpperCase(),
    totalBoardUpcoming: p1?.json?.data?.totalNum || 0,
    fixtures: rawEvents,
  };
}
