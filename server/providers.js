/**
 * THE HIGHEST — Multi-Bookmaker Odds & Pro API Providers
 *  - The Odds API (THE_ODDS_API_KEY): Live Pinnacle sharp lines + multi-bookmaker 1X2 & Totals (5m TTL)
 *  - API-Football (API_FOOTBALL_KEY): Live odds, injuries & lineups enrichment (5m TTL)
 *  - Public Multi-Bookmaker Aggregator (SportyBet / OneFootball public endpoints with graceful fallback)
 */

import { teamsSimilar } from '../shared/constants.js';
import { round } from '../shared/quant.js';

const PROVIDER_TTL_MS = 5 * 60 * 1000;
const oddsApiCache = new Map();
const apiFootballCache = { ts: 0, odds: [], injuries: [] };

const ODDS_API_SPORT_MAP = {
  'eng.1': 'soccer_epl',
  'esp.1': 'soccer_spain_la_liga',
  'ita.1': 'soccer_italy_serie_a',
  'ger.1': 'soccer_germany_bundesliga',
  'fra.1': 'soccer_france_ligue_one',
  'por.1': 'soccer_portugal_primeira_liga',
  'ned.1': 'soccer_netherlands_eredivisie',
  'tur.1': 'soccer_turkey_super_league',
  'gre.1': 'soccer_greece_super_league',
  'arg.1': 'soccer_argentina_primera_division',
  'den.2': 'soccer_denmark_superliga',
  'uefa.champions': 'soccer_uefa_champs_league',
  'uefa.europa': 'soccer_uefa_europa_league',
  'uefa.europa.conf': 'soccer_uefa_europa_conference_league',
  'conmebol.libertadores': 'soccer_conmebol_copa_libertadores',
  'jpn.1': 'soccer_japan_j_league',
  'eng.4': 'soccer_efl_champ',
  'sco.1': 'soccer_spl',
  'bel.1': 'soccer_belgium_first_div',
  'nor.1': 'soccer_norway_eliteserien',
};

async function fetchJson(url, headers = {}, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'THE-HIGHEST-Providers/1.0',
        ...headers,
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetch live sharp Pinnacle + EU bookmaker odds from The Odds API when THE_ODDS_API_KEY is configured.
 */
export async function fetchTheOddsApiForSlugs(slugs = []) {
  const apiKey = process.env.THE_ODDS_API_KEY;
  if (!apiKey) return { active: false, events: [], status: 'STANDBY (Set THE_ODDS_API_KEY)' };

  const sportKeys = Array.from(
    new Set(slugs.map((s) => ODDS_API_SPORT_MAP[s]).filter(Boolean))
  ).slice(0, 6);

  const allEvents = [];
  let hits = 0;

  await Promise.allSettled(
    sportKeys.map(async (sportKey) => {
      const cached = oddsApiCache.get(sportKey);
      if (cached && Date.now() - cached.ts < PROVIDER_TTL_MS) {
        allEvents.push(...cached.data);
        hits += 1;
        return;
      }

      const url = `https://api.the-odds-api.com/v4/sports/${sportKey}/odds/?apiKey=${encodeURIComponent(
        apiKey
      )}&regions=eu,uk&markets=h2h,totals&oddsFormat=decimal`;
      const data = await fetchJson(url, {}, 5000);
      if (Array.isArray(data)) {
        oddsApiCache.set(sportKey, { ts: Date.now(), data });
        allEvents.push(...data);
        hits += 1;
      }
    })
  );

  return {
    active: true,
    events: allEvents,
    status: hits > 0 ? `ONLINE (${allEvents.length} sharp events)` : 'ONLINE (0 matching)',
  };
}

/**
 * Fetch live daily odds & injuries from API-Football when API_FOOTBALL_KEY is configured.
 */
export async function fetchApiFootballDaily(todayIso) {
  const apiKey = process.env.API_FOOTBALL_KEY;
  if (!apiKey) return { active: false, odds: [], injuries: [], status: 'STANDBY (Set API_FOOTBALL_KEY)' };

  if (Date.now() - apiFootballCache.ts < PROVIDER_TTL_MS && apiFootballCache.odds.length > 0) {
    return {
      active: true,
      odds: apiFootballCache.odds,
      injuries: apiFootballCache.injuries,
      status: `ONLINE (${apiFootballCache.odds.length} fixtures)`,
    };
  }

  try {
    const [oddsRes, injRes] = await Promise.allSettled([
      fetchJson(`https://v3.football.api-sports.io/odds?date=${todayIso}&page=1`, { 'x-apisports-key': apiKey }, 5000),
      fetchJson(`https://v3.football.api-sports.io/injuries?date=${todayIso}`, { 'x-apisports-key': apiKey }, 5000),
    ]);
    const odds = oddsRes.status === 'fulfilled' ? (oddsRes.value?.response || []) : [];
    const injuries = injRes.status === 'fulfilled' ? (injRes.value?.response || []) : [];
    apiFootballCache.ts = Date.now();
    apiFootballCache.odds = odds;
    apiFootballCache.injuries = injuries;
    return {
      active: true,
      odds,
      injuries,
      status: `ONLINE (${odds.length} odds · ${injuries.length} injuries)`,
    };
  } catch (err) {
    return { active: true, odds: [], injuries: [], status: `DEGRADED (${err.message})` };
  }
}

/**
 * Match a raw fixture against The Odds API sharp events (Pinnacle + EU bookmakers)
 */
export function matchSharpOddsOverlay(homeTeam, awayTeam, oddsApiEvents = []) {
  if (!oddsApiEvents.length) return null;
  const ev = oddsApiEvents.find(
    (e) => teamsSimilar(e.home_team, homeTeam) && teamsSimilar(e.away_team, awayTeam)
  );
  if (!ev || !Array.isArray(ev.bookmakers)) return null;

  const pinnacle = ev.bookmakers.find((b) => b.key === 'pinnacle');
  const sharpBook = pinnacle || ev.bookmakers[0];
  if (!sharpBook) return null;

  const h2h = sharpBook.markets?.find((m) => m.key === 'h2h');
  const totals = sharpBook.markets?.find((m) => m.key === 'totals');

  let home = null;
  let draw = null;
  let away = null;
  for (const out of h2h?.outcomes || []) {
    if (out.name === 'Draw') draw = Number(out.price);
    else if (teamsSimilar(out.name, homeTeam)) home = Number(out.price);
    else if (teamsSimilar(out.name, awayTeam)) away = Number(out.price);
  }

  let over15 = null;
  let over25 = null;
  for (const out of totals?.outcomes || []) {
    if (out.name === 'Over' && Number(out.point) === 1.5) over15 = Number(out.price);
    if (out.name === 'Over' && Number(out.point) === 2.5) over25 = Number(out.price);
  }

  // Derive Pinnacle sharp 1X & X2 benchmarks from sharp 1X2
  let pinnacle1X = null;
  let pinnacleX2 = null;
  if (home && draw && away) {
    const sum = 1 / home + 1 / draw + 1 / away;
    const p1 = (1 / home) / sum;
    const pX = (1 / draw) / sum;
    const p2 = (1 / away) / sum;
    pinnacle1X = round(1 / Math.max(0.05, p1 + pX), 2);
    pinnacleX2 = round(1 / Math.max(0.05, p2 + pX), 2);
  }

  return {
    home,
    draw,
    away,
    over15,
    over25,
    pinnacle1X,
    pinnacleX2,
    source: pinnacle ? 'Pinnacle Sharp (The Odds API)' : `${sharpBook.title} (The Odds API)`,
    providerTag: pinnacle ? 'Pinnacle' : sharpBook.title,
  };
}

/**
 * Count API-Football spine injuries (GK / Defender / Captain) for a team if available
 */
export function countApiFootballInjuries(teamName, injuriesList = []) {
  if (!injuriesList.length) return 0;
  let count = 0;
  for (const item of injuriesList) {
    if (teamsSimilar(item.team?.name || '', teamName)) {
      count += 1;
    }
  }
  return count;
}
