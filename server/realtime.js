/**
 * THE HIGHEST — Live Multi-Source Fixture Ingestion, ESPN /summary Hydration,
 * Multi-Bookmaker Sharp Odds Overlay, 10-Signal Enrichment & Autonomous Snapshot Orchestrator
 */

import {
  SYSTEM_LEAGUES,
  isExcludedCompetition,
  findSystemLeagueBySlug,
  isTargetRegistryClub,
  isSameFixturePair,
  canonicalFixtureKey,
  getTodayIsoUtc,
} from '../shared/constants.js';
import { findTeamProfile } from '../shared/teamProfiles.js';
import { lookupRefereeProfile, lookupCityOrClubCoords } from '../shared/refereesAndVenues.js';
import { buildAnalyzedSystemMatch } from '../shared/analyzer.js';
import { buildFullMissionIntelligence } from '../shared/sniper.js';
import { round } from '../shared/quant.js';
import {
  fetchLiveWeather,
  scanClubNewsRss,
  recordOddsTick,
  hydrateOddsRingBuffer,
  persistOddsRingBuffer,
  getProHooksStatus,
  getSignalCacheMetrics,
  pruneSignalCaches,
} from './signals.js';
import {
  fetchTheOddsApiForSlugs,
  fetchApiFootballDaily,
  matchSharpOddsOverlay,
  countApiFootballInjuries,
} from './providers.js';
import { fetchFootballComPrimarySlate } from './footballCom.js';
import { getAllSystemStandings, lookupTeamStanding } from './standings.js';
import { readLedgerAsync, summarizeLedger, syncLedgerWithSnapshot } from './ledger.js';
import { getStoreBackendInfo } from './store.js';

const SUMMARY_TTL_MS = 8 * 60 * 1000;
const summaryCache = new Map();

let lastSnapshot = null;
let lastRealRawFixtures = [];
let lastSyncTs = 0;
let syncInFlight = null;

function formatYmd(date = new Date()) {
  return date.toISOString().slice(0, 10).replace(/-/g, '');
}

const NON_LEAGUE_SEGMENTS = new Set(['match', 'scoreboard', 'table', 'fixtures', 'results', 'team', 'player', 'news', 'standings']);

function extractSlugFromLinks(links = []) {
  for (const link of links || []) {
    const href = typeof link === 'string' ? link : link?.href || '';
    const m = href.match(/\/league\/([a-z0-9._-]+)/i) || href.match(/soccer\/([a-z0-9._-]+)\//i);
    if (m && m[1] && !NON_LEAGUE_SEGMENTS.has(m[1].toLowerCase())) {
      return m[1].toLowerCase();
    }
  }
  return '';
}

function parseAmericanToDecimal(ml) {
  const n = Number(ml);
  if (!n || Number.isNaN(n)) return null;
  if (n > 0) return round(1 + n / 100, 2);
  return round(1 + 100 / Math.abs(n), 2);
}

/**
 * Per-Match ESPN /summary Hydration (5-15m TTL)
 * Extracts:
 *  - Confirmed Starting XI (xiConfirmed -> E15)
 *  - Assigned Referee (referee -> E7)
 *  - Official Half-Time Score (htHomeScore / htAwayScore -> 2H > 1H & 2H O0.5 grading)
 *  - Exact Rest Hours between previous match & kickoff (homeRestHours / awayRestHours -> E13)
 *  - Real Last-5 Form W/D/L & Win% (E1 / AMG-1)
 */
async function fetchEspnMatchSummary(slug, espnEventId, kickoffIso, homeTeamId, awayTeamId) {
  if (!slug || !espnEventId) return null;
  const key = `${slug}:${espnEventId}`;
  const cached = summaryCache.get(key);
  if (cached && Date.now() - cached.ts < SUMMARY_TTL_MS) {
    return cached.data;
  }

  const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/summary?event=${espnEventId}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'THE-HIGHEST-Summary/1.0' },
    });
    if (!res.ok) return null;
    const json = await res.json();

    // 1. Confirmed Starting XI check (rosters with >= 11 starters each) & Live Spine Injuries
    const rosters = json.rosters || [];
    let starterCounts = 0;
    for (const r of rosters) {
      const starters = (r.roster || []).filter((p) => p.starter === true).length;
      if (starters >= 11) starterCounts += 1;
    }
    const xiConfirmed = starterCounts >= 2;

    const SPINE_POS_RE = /\b(gk|goalkeeper|defender|centre-back|center-back|cb|dm|defensive midfielder)\b/i;
    let espnHomeMissingSpine = 0;
    let espnAwayMissingSpine = 0;
    for (const injTeam of json.injuries || []) {
      const tid = String(injTeam.team?.id || '');
      let count = 0;
      for (const item of injTeam.injuries || []) {
        const st = String(item.status || '').toLowerCase();
        const pos = String(item.athlete?.position?.displayName || item.athlete?.position?.abbreviation || '');
        if ((st.includes('out') || st.includes('suspend')) && (SPINE_POS_RE.test(pos) || count < 2)) {
          count += 1;
        }
      }
      if (tid === String(homeTeamId)) espnHomeMissingSpine = count;
      else if (tid === String(awayTeamId)) espnAwayMissingSpine = count;
    }

    // 1b. Live Sportsbook Odds from ESPN Pickcenter / Odds (DraftKings, ESPN Bet, etc.)
    const pickOdds = (json.pickcenter && json.pickcenter[0]) || (json.odds && json.odds[0]) || null;
    const summaryOdds = pickOdds
      ? {
          home: parseAmericanToDecimal(pickOdds.homeTeamOdds?.moneyLine),
          draw: parseAmericanToDecimal(pickOdds.drawOdds?.moneyLine),
          away: parseAmericanToDecimal(pickOdds.awayTeamOdds?.moneyLine),
          overUnderLine: Number(pickOdds.overUnder) || null,
          overOdds: parseAmericanToDecimal(pickOdds.overOdds),
          providerName: pickOdds.provider?.name || 'ESPN Pickcenter',
        }
      : null;

    // 2. Assigned Referee (matched against curated Referee Strictness Registry for E7)
    const official = json.gameInfo?.officials?.[0];
    const referee = official?.displayName ? lookupRefereeProfile(official.displayName) : null;
    const venueCity = json.gameInfo?.venue?.address?.city || '';

    // 2b. Live Boxscore Pressure & Red-Card Stats (Shots, SoT, Corners, Possession, Yellow/Red Cards)
    const parseStatNum = (statsArr = [], names = []) => {
      for (const n of names) {
        const found = statsArr.find((s) => String(s.name || '').toLowerCase() === n.toLowerCase());
        if (found && found.displayValue != null) {
          const val = parseFloat(String(found.displayValue).replace(/[^0-9.]/g, ''));
          if (!Number.isNaN(val)) return val;
        }
      }
      return 0;
    };
    const liveBoxscore = {
      hasLiveStats: false,
      homeShots: 0, awayShots: 0,
      homeSot: 0, awaySot: 0,
      homeCorners: 0, awayCorners: 0,
      homePossession: 50, awayPossession: 50,
      homeYellowCards: 0, awayYellowCards: 0,
      homeRedCards: 0, awayRedCards: 0,
    };
    for (const tBox of json.boxscore?.teams || []) {
      const tid = String(tBox.team?.id || '');
      const st = tBox.statistics || [];
      if (!st.length) continue;
      liveBoxscore.hasLiveStats = true;
      const shots = parseStatNum(st, ['totalShots', 'shots']);
      const sot = parseStatNum(st, ['shotsOnTarget']);
      const corners = parseStatNum(st, ['wonCorners', 'corners']);
      const poss = parseStatNum(st, ['possessionPct', 'possession']) || 50;
      const yc = parseStatNum(st, ['yellowCards']);
      const rc = parseStatNum(st, ['redCards']);
      if (tid === String(homeTeamId)) {
        liveBoxscore.homeShots = shots;
        liveBoxscore.homeSot = sot;
        liveBoxscore.homeCorners = corners;
        liveBoxscore.homePossession = poss;
        liveBoxscore.homeYellowCards = yc;
        liveBoxscore.homeRedCards = rc;
      } else if (tid === String(awayTeamId)) {
        liveBoxscore.awayShots = shots;
        liveBoxscore.awaySot = sot;
        liveBoxscore.awayCorners = corners;
        liveBoxscore.awayPossession = poss;
        liveBoxscore.awayYellowCards = yc;
        liveBoxscore.awayRedCards = rc;
      }
    }

    // 2c. Head-to-Head (H2H) History from headToHeadGames / seasonseries
    let h2h = { games: 0, homeWins: 0, draws: 0, awayWins: 0, avgGoals: null, bogeyForHome: false, bogeyForAway: false };
    const h2hEvents = [];
    for (const block of json.headToHeadGames || []) {
      for (const ev of block.events || []) h2hEvents.push(ev);
    }
    for (const block of json.seasonseries || []) {
      for (const ev of block.events || []) h2hEvents.push(ev);
    }
    const seenH2h = new Set();
    let totalH2hGoals = 0;
    for (const ev of h2hEvents) {
      const id = ev.id || ev.gameDate;
      if (!id || seenH2h.has(id)) continue;
      const hScore = Number(ev.homeTeamScore);
      const aScore = Number(ev.awayTeamScore);
      if (Number.isNaN(hScore) || Number.isNaN(aScore)) continue;
      seenH2h.add(id);
      h2h.games += 1;
      totalH2hGoals += hScore + aScore;
      const evHomeId = String(ev.homeTeamId || '');
      if (hScore === aScore) {
        h2h.draws += 1;
      } else {
        const winnerId = hScore > aScore ? evHomeId : String(ev.awayTeamId || '');
        if (winnerId === String(homeTeamId)) h2h.homeWins += 1;
        else if (winnerId === String(awayTeamId)) h2h.awayWins += 1;
      }
    }
    if (h2h.games > 0) {
      h2h.avgGoals = round(totalH2hGoals / h2h.games, 2);
      h2h.bogeyForHome = h2h.games >= 3 && h2h.homeWins === 0 && h2h.awayWins >= 2;
      h2h.bogeyForAway = h2h.games >= 3 && h2h.awayWins === 0 && h2h.homeWins >= 2;
    }

    // 3. Official Half-Time Score from keyEvents scoring plays (minute <= 45)
    let htHomeScore = null;
    let htAwayScore = null;
    const comp = json.header?.competitions?.[0];
    const state = comp?.status?.type?.state;
    const period = Number(comp?.status?.period || 0);
    if (state === 'post' || (state === 'in' && period >= 2)) {
      let hHt = 0;
      let aHt = 0;
      const keyEvents = json.keyEvents || [];
      for (const ev of keyEvents) {
        if (!ev.scoringPlay) continue;
        const clockStr = String(ev.clock?.displayValue || '');
        const min = parseInt(clockStr.replace(/[^0-9]/g, ''), 10) || 0;
        const evPeriod = Number(ev.period?.number || 1);
        if (evPeriod === 1 || (evPeriod === 0 && min <= 45)) {
          const teamId = String(ev.team?.id || '');
          const isOwnGoal = /own goal/i.test(ev.type?.text || ev.text || '');
          if (teamId === String(homeTeamId)) {
            if (isOwnGoal) aHt += 1;
            else hHt += 1;
          } else if (teamId === String(awayTeamId)) {
            if (isOwnGoal) hHt += 1;
            else aHt += 1;
          }
        }
      }
      htHomeScore = hHt;
      htAwayScore = aHt;
    }

    // 4. Exact Rest Hours & Last-5 Form from lastFiveGames or boxscore.form
    const kickoffMs = Date.parse(kickoffIso) || Date.now();
    let homeRestHours = null;
    let awayRestHours = null;
    let homeFormWinPct = null;
    let awayFormWinPct = null;

    const formSources = json.boxscore?.form || json.lastFiveGames || [];
    for (const fEntry of formSources) {
      const tid = String(fEntry.team?.id || '');
      const events = fEntry.events || [];
      const pastEvents = events
        .filter((e) => e.gameDate && Date.parse(e.gameDate) < kickoffMs - 3600 * 1000)
        .sort((a, b) => Date.parse(b.gameDate) - Date.parse(a.gameDate));

      if (pastEvents.length > 0) {
        const lastMs = Date.parse(pastEvents[0].gameDate);
        const restHrs = Math.max(24, Math.min(240, Math.round((kickoffMs - lastMs) / 3600000)));
        const wins = pastEvents.slice(0, 5).filter((e) => e.gameResult === 'W').length;
        const winPct = round((wins / Math.min(5, pastEvents.length)) * 100, 1);

        if (tid === String(homeTeamId)) {
          homeRestHours = restHrs;
          homeFormWinPct = winPct;
        } else if (tid === String(awayTeamId)) {
          awayRestHours = restHrs;
          awayFormWinPct = winPct;
        }
      }
    }

    const data = {
      xiConfirmed,
      espnHomeMissingSpine,
      espnAwayMissingSpine,
      summaryOdds,
      referee,
      venueCity,
      liveBoxscore,
      h2h,
      htHomeScore,
      htAwayScore,
      homeRestHours,
      awayRestHours,
      homeFormWinPct,
      awayFormWinPct,
    };
    summaryCache.set(key, { ts: Date.now(), data });
    return data;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchEspnBoard(slug, dateYmd = '') {
  const qs = dateYmd ? `?dates=${dateYmd}` : '';
  const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/scoreboard${qs}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'THE-HIGHEST-Live/1.0' },
    });
    if (!res.ok) return [];
    const json = await res.json();
    const events = json.events || [];
    const defaultLeagueName = json.leagues?.[0]?.name || slug;
    const leagueNameBySlug = new Map((json.leagues || []).map((l) => [String(l.slug || '').toLowerCase(), l.name]));
    const parsed = [];

    for (const ev of events) {
      const comp = ev.competitions?.[0];
      if (!comp) continue;
      const homeComp = comp.competitors?.find((c) => c.homeAway === 'home');
      const awayComp = comp.competitors?.find((c) => c.homeAway === 'away');
      if (!homeComp || !awayComp) continue;

      const homeTeam = homeComp.team?.displayName || homeComp.team?.name;
      const awayTeam = awayComp.team?.displayName || awayComp.team?.name;
      const linkSlug = extractSlugFromLinks(ev.links || []);
      const resolvedSlug = (linkSlug || (slug === 'all' ? '' : slug) || '').toLowerCase();
      const leagueName = leagueNameBySlug.get(resolvedSlug) || ev.league?.name || defaultLeagueName;

      // Layer 1 & 2 Permanent Exclusion Guard
      if (
        isExcludedCompetition({
          slug: resolvedSlug,
          uid: ev.uid,
          leagueName,
          homeTeam,
          awayTeam,
          links: ev.links,
        })
      ) {
        continue;
      }

      const typeName = String(ev.status?.type?.name || '').toUpperCase();
      if (/POSTPONED|CANCELED|CANCELLED|ABANDONED|SUSPENDED|DELAYED/.test(typeName)) {
        continue;
      }

      const state = ev.status?.type?.state;
      const completed = Boolean(ev.status?.type?.completed);
      const kickoffIso = ev.date || new Date().toISOString();
      const dateIso = kickoffIso.slice(0, 10);
      const kickoffMs = Date.parse(kickoffIso);
      const nowMs = Date.now();
      const minsToKo = Number.isNaN(kickoffMs) ? 120 : Math.round((kickoffMs - nowMs) / 60000);

      const canBeEnded = !Number.isNaN(kickoffMs) && kickoffMs <= nowMs - 60 * 60 * 1000;
      const isFt = state === 'post' && completed && canBeEnded && /FULL_TIME|FINAL/.test(typeName);
      const isLive = state === 'in' && (Number.isNaN(kickoffMs) || kickoffMs <= nowMs + 15 * 60 * 1000);
      const status = isFt ? 'FT' : isLive ? 'LIVE' : 'SCHEDULED';

      const oddObj = comp.odds?.[0] || {};
      const homeMl = parseAmericanToDecimal(oddObj.homeTeamOdds?.moneyLine);
      const awayMl = parseAmericanToDecimal(oddObj.awayTeamOdds?.moneyLine);
      const drawMl = parseAmericanToDecimal(oddObj.drawOdds?.moneyLine);
      const hasRealOdds = Boolean(homeMl && awayMl && drawMl);

      const clock = status === 'LIVE' ? (ev.status?.displayClock || ev.status?.type?.shortDetail || '') : '';
      const minute = status === 'LIVE' ? (parseInt(String(clock).replace(/[^0-9]/g, ''), 10) || 0) : 0;

      parsed.push({
        id: `espn_${ev.id}`,
        espnEventId: ev.id,
        homeTeamId: homeComp.team?.id,
        awayTeamId: awayComp.team?.id,
        uid: ev.uid,
        links: ev.links || [],
        leagueSlug: resolvedSlug,
        leagueName,
        dateIso,
        kickoffIso,
        kickoffLabel: kickoffIso.slice(11, 16) + ' UTC',
        minsToKo,
        status,
        clock,
        minute,
        homeTeam,
        awayTeam,
        homeScore: status === 'SCHEDULED' ? null : Number(homeComp.score ?? 0),
        awayScore: status === 'SCHEDULED' ? null : Number(awayComp.score ?? 0),
        venueName: comp.venue?.fullName || null,
        odds: {
          home: homeMl || null,
          draw: drawMl || null,
          away: awayMl || null,
          hasRealOdds,
          source: hasRealOdds ? (oddObj.provider?.name || 'ESPN Bet') : 'No Real Odds (Blocked from Bet Now)',
        },
        providers: ['ESPN'],
        telemetryOrigin: 'LIVE_ESPN',
      });
    }
    return parsed;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function deduplicateRawFixtures(rawList = []) {
  const unique = [];
  for (const item of rawList) {
    const existing = unique.find((u) => isSameFixturePair(u, item));
    if (!existing) {
      unique.push(item);
    } else {
      existing.providers = Array.from(new Set([...(existing.providers || []), ...(item.providers || [])]));
      if (item.status === 'LIVE' || item.status === 'FT') {
        existing.status = item.status;
        existing.homeScore = item.homeScore;
        existing.awayScore = item.awayScore;
        existing.clock = item.clock;
        existing.minute = item.minute;
      }
    }
  }
  return unique;
}

export async function runLiveSync(options = {}) {
  if (syncInFlight && !options.force) return syncInFlight;

  syncInFlight = (async () => {
    pruneSignalCaches();
    await hydrateOddsRingBuffer();

    const todayIso = getTodayIsoUtc();
    const todayYmd = formatYmd();
    const evMode = options.evMode || 'TIERED';

    const slugsToPoll = [
      'all',
      'eng.1', 'esp.1', 'ita.1', 'ger.1', 'fra.1', 'por.1', 'ned.1', 'tur.1', 'gre.1',
      'sco.1', 'bel.1', 'sui.2', 'aut.2', 'nor.1', 'nor.2', 'jpn.1', 'eng.4', 'sau.1', 'qat.1', 'isr.1',
      'uefa.champions', 'uefa.europa', 'uefa.europa.conf', 'conmebol.libertadores', 'conmebol.sudamericana',
      'afc.champions', 'caf.champions', 'den.2', 'arg.1', 'arg.2',
      'caf.confed', 'caf.nations', 'afc.cup',
      'irn.1', 'mar.1', 'rsa.1', 'egy.1', 'alg.1', 'gha.1', 'eth.1', 'sen.1', 'mli.1', 'ken.1',
    ];

    const [footballComData, standingsData, oddsApiData, apiFootballData, espnResults] = await Promise.all([
      fetchFootballComPrimarySlate(),
      getAllSystemStandings(),
      fetchTheOddsApiForSlugs(slugsToPoll),
      fetchApiFootballDaily(todayIso),
      Promise.allSettled(slugsToPoll.map((slug) => fetchEspnBoard(slug, todayYmd))),
    ]);

    let espnFixtures = [];
    for (const r of espnResults) {
      if (r.status === 'fulfilled' && Array.isArray(r.value)) {
        espnFixtures.push(...r.value);
      }
    }
    espnFixtures = espnFixtures.filter((f) => f.status === 'LIVE' || f.dateIso === todayIso);

    const ALLOWED_CUP_NAME_RE = /coppa italia|copa del rey|fa cup|efl cup|carabao|coupe de france|taca de portugal|king'?s? cup|super cup|premier league|serie a|la liga|bundesliga|ligue 1|primeira liga|eredivisie|super lig|saudi pro/i;
    espnFixtures = espnFixtures.filter((f) => {
      const league = findSystemLeagueBySlug(f.leagueSlug, f.leagueName);
      if (league) {
        if (league.teamOnlyFilter) {
          return isTargetRegistryClub(f.homeTeam) || isTargetRegistryClub(f.awayTeam);
        }
        return true;
      }
      if (
        ALLOWED_CUP_NAME_RE.test(`${f.leagueSlug} ${f.leagueName}`) &&
        (isTargetRegistryClub(f.homeTeam) || isTargetRegistryClub(f.awayTeam))
      ) {
        f.leagueObj = SYSTEM_LEAGUES[0];
        return true;
      }
      return false;
    });
    espnFixtures = deduplicateRawFixtures(espnFixtures);

    // PRIMARY MERGE: Football.com fixtures & exact bookmaker odds FIRST!
    // ESPN matches attach espnEventId (for /summary XI/Ref/Boxscore/Rest) + Official FT scores for finished games.
    let rawFixtures = [];
    const fcFixtures = footballComData?.fixtures || [];
    for (const fc of fcFixtures) {
      const espnMatch = espnFixtures.find((e) => isSameFixturePair(fc, e));
      if (espnMatch) {
        fc.espnEventId = espnMatch.espnEventId;
        fc.homeTeamId = espnMatch.homeTeamId;
        fc.awayTeamId = espnMatch.awayTeamId;
        fc.venueName = espnMatch.venueName || fc.venueName;
        fc.providers = Array.from(new Set(['Football.com', ...(espnMatch.providers || [])]));
        // Official FT cross-check if ESPN already finalized
        if (espnMatch.status === 'FT') {
          fc.status = 'FT';
          fc.homeScore = espnMatch.homeScore;
          fc.awayScore = espnMatch.awayScore;
        }
      }
      rawFixtures.push(fc);
    }

    // Append ESPN FT matches (for official ledger settlement) or any active system fixture not on current FC page
    for (const espn of espnFixtures) {
      if (!rawFixtures.some((r) => isSameFixturePair(r, espn))) {
        rawFixtures.push(espn);
      }
    }

    // Never invent fake matches: retain last real slate only on transient network glitch
    if (rawFixtures.length > 0) {
      lastRealRawFixtures = rawFixtures;
    } else if (lastRealRawFixtures.length > 0 && lastRealRawFixtures[0]?.dateIso === todayIso) {
      rawFixtures = lastRealRawFixtures;
    }

    const telemetryMode = footballComData?.online ? 'FOOTBALL_COM_PRIMARY' : 'LIVE_ESPN';

    const ledgerBefore = summarizeLedger(await readLedgerAsync());
    const autoBankroll = ledgerBefore.autoBankroll;
    let summariesHydrated = 0;

    const enriched = await Promise.all(
      rawFixtures.map(async (raw, idx) => {
        const homeProfile = findTeamProfile(raw.homeTeam);
        const awayProfile = findTeamProfile(raw.awayTeam);
        const homeStanding = lookupTeamStanding(raw.homeTeam, standingsData.tables);
        const awayStanding = lookupTeamStanding(raw.awayTeam, standingsData.tables);

        // Per-match ESPN /summary hydration (XI, Referee, HT Score, Exact Rest Hours, Last-5 Form)
        const summary =
          raw.espnEventId && idx < 20
            ? await fetchEspnMatchSummary(
                raw.leagueSlug,
                raw.espnEventId,
                raw.kickoffIso,
                raw.homeTeamId,
                raw.awayTeamId
              )
            : null;
        if (summary) summariesHydrated += 1;

        const homeStats = {
          ...(raw.homeStats || homeStanding || {
            ppg: 1.45, gfPerGame: 1.32, gaPerGame: 1.15, rank: 7,
            winPct: 48, homeWinPct: 58, awayWinPct: 36, form10WinPct: 48, o25Pct: 50, trajectory: 'NEUTRAL',
          }),
          ...(summary?.homeFormWinPct != null ? { form10WinPct: summary.homeFormWinPct } : {}),
        };
        const awayStats = {
          ...(raw.awayStats || awayStanding || {
            ppg: 1.25, gfPerGame: 1.12, gaPerGame: 1.28, rank: 11,
            winPct: 38, homeWinPct: 46, awayWinPct: 30, form10WinPct: 38, o25Pct: 48, trajectory: 'NEUTRAL',
          }),
          ...(summary?.awayFormWinPct != null ? { form10WinPct: summary.awayFormWinPct } : {}),
        };

        const resolvedHomeCoords = homeProfile?.venue || lookupCityOrClubCoords(raw.homeTeam, summary?.venueCity || raw.venueName || '');
        const resolvedAwayCoords = awayProfile?.venue || lookupCityOrClubCoords(raw.awayTeam, '');

        const weather =
          idx < 16 && resolvedHomeCoords
            ? await fetchLiveWeather(resolvedHomeCoords.lat, resolvedHomeCoords.lon, resolvedHomeCoords.elev)
            : { tempC: 17, precipMm: 0, windKmh: 11, elevationM: resolvedHomeCoords?.elev || 120, severe: false, summary: 'Clear · 17°C', source: 'atlas-fallback' };

        let news = { homeTurmoil: false, awayTurmoil: false, homeSpineAlert: false, awaySpineAlert: false, homeNewManager: false, awayNewManager: false, headlines: [] };
        if (idx < 8) {
          const [hNews, aNews] = await Promise.all([
            scanClubNewsRss(raw.homeTeam),
            scanClubNewsRss(raw.awayTeam),
          ]);
          news = {
            homeTurmoil: hNews.turmoil,
            awayTurmoil: aNews.turmoil,
            homeSpineAlert: hNews.spineAlert,
            awaySpineAlert: aNews.spineAlert,
            homeNewManager: hNews.newManager,
            awayNewManager: aNews.newManager,
            headlines: [...hNews.headlines.slice(0, 2), ...aNews.headlines.slice(0, 1)],
          };
        }

        // Football.com Live Odds ALWAYS take #1 Priority — ZERO fake/calibrated odds allowed!
        let calibratedOdds = { ...raw.odds };
        const isFootballComOdds = calibratedOdds.hasRealOdds && String(calibratedOdds.source || '').includes('Football.com');
        const sharpOverlay = matchSharpOddsOverlay(raw.homeTeam, raw.awayTeam, oddsApiData.events);
        if (sharpOverlay && sharpOverlay.home && sharpOverlay.draw && sharpOverlay.away) {
          calibratedOdds = {
            ...calibratedOdds,
            home: isFootballComOdds ? calibratedOdds.home : sharpOverlay.home,
            draw: isFootballComOdds ? calibratedOdds.draw : sharpOverlay.draw,
            away: isFootballComOdds ? calibratedOdds.away : sharpOverlay.away,
            over15: isFootballComOdds ? calibratedOdds.over15 : (sharpOverlay.over15 || calibratedOdds.over15),
            over25: isFootballComOdds ? calibratedOdds.over25 : (sharpOverlay.over25 || calibratedOdds.over25),
            pinnacle1X: sharpOverlay.pinnacle1X,
            pinnacleX2: sharpOverlay.pinnacleX2,
            hasRealOdds: true,
            source: isFootballComOdds ? 'Football.com Live (+Pinnacle Ref)' : sharpOverlay.source,
          };
          raw.providers = Array.from(new Set([...(raw.providers || []), sharpOverlay.providerTag]));
        } else if (!isFootballComOdds && summary?.summaryOdds?.home && summary?.summaryOdds?.draw && summary?.summaryOdds?.away) {
          calibratedOdds = {
            ...calibratedOdds,
            home: summary.summaryOdds.home,
            draw: summary.summaryOdds.draw,
            away: summary.summaryOdds.away,
            overUnderLine: summary.summaryOdds.overUnderLine || null,
            overOdds: summary.summaryOdds.overOdds || null,
            hasRealOdds: true,
            source: `${summary.summaryOdds.providerName} (ESPN Pickcenter Live)`,
          };
          raw.providers = Array.from(new Set([...(raw.providers || []), summary.summaryOdds.providerName]));
        }

        const key = canonicalFixtureKey(raw.dateIso, raw.homeTeam, raw.awayTeam);
        const steam = recordOddsTick(key, calibratedOdds);

        const homeMissingSpine = Math.max(
          countApiFootballInjuries(raw.homeTeam, apiFootballData.injuries),
          summary?.espnHomeMissingSpine || 0
        );
        const awayMissingSpine = Math.max(
          countApiFootballInjuries(raw.awayTeam, apiFootballData.injuries),
          summary?.espnAwayMissingSpine || 0
        );

        return buildAnalyzedSystemMatch(
          {
            ...raw,
            odds: calibratedOdds,
            homeStats,
            awayStats,
            hasRealStandings: Boolean(homeStanding && awayStanding),
            weather,
            news,
            steam,
            venueLat: resolvedHomeCoords?.lat ?? null,
            venueLon: resolvedHomeCoords?.lon ?? null,
            elevationM: resolvedHomeCoords?.elev ?? 120,
            awayLat: resolvedAwayCoords?.lat ?? null,
            awayLon: resolvedAwayCoords?.lon ?? null,
            liveBoxscore: summary?.liveBoxscore || null,
            h2h: summary?.h2h || null,
            xiConfirmed: summary?.xiConfirmed ?? raw.xiConfirmed ?? false,
            referee: summary?.referee ?? raw.referee ?? null,
            htHomeScore: summary?.htHomeScore ?? raw.htHomeScore ?? null,
            htAwayScore: summary?.htAwayScore ?? raw.htAwayScore ?? null,
            homeRestHours: summary?.homeRestHours ?? raw.homeRestHours ?? 112,
            awayRestHours: summary?.awayRestHours ?? raw.awayRestHours ?? 112,
            homeMissingSpine,
            awayMissingSpine,
          },
          { evMode, autoBankroll }
        );
      })
    );

    await persistOddsRingBuffer();

    const allMatches = enriched
      .filter(Boolean)
      .sort((a, b) => {
        if (a.status === 'LIVE' && b.status !== 'LIVE') return -1;
        if (b.status === 'LIVE' && a.status !== 'LIVE') return 1;
        return b.coreTip.evPct - a.coreTip.evPct;
      });

    // Active UI Slate ONLY (SCHEDULED + LIVE) — finished (FT) games are moved automatically into Win / Loss History!
    const activeMatches = allMatches.filter((m) => m.status !== 'FT');
    const finishedCount = allMatches.length - activeMatches.length;

    const intelTiered = buildFullMissionIntelligence(activeMatches, { evMode: 'TIERED', autoBankroll });
    const intelStrict5 = buildFullMissionIntelligence(activeMatches, { evMode: 'STRICT_5', autoBankroll });

    // Sync ALL matches (including FT) into Win / Loss History so finished games grade & archive automatically!
    const ledgerSummary = await syncLedgerWithSnapshot(allMatches, intelTiered.betNow);

    const storeInfo = getStoreBackendInfo();
    const cacheMetrics = getSignalCacheMetrics();
    const feedHealth = {
      footballComPrimary: {
        status: footballComData?.online ? 'ONLINE' : 'RECONNECTING',
        detail: `${fcFixtures.length} system fixtures (${footballComData?.totalBoardUpcoming || 0} board · ${footballComData?.region || 'GH'} Live Odds)`,
      },
      espnScoreboards: {
        status: espnFixtures.length > 0 ? 'ONLINE' : 'READY',
        detail: `${espnFixtures.length} ESPN cross-checked (${finishedCount} FT moved to Win/Loss)`,
      },
      espnSummaryHydration: {
        status: summariesHydrated > 0 ? 'ONLINE' : 'READY',
        detail: `${summariesHydrated} fixtures hydrated (XI / Ref / Boxscore / HT / Rest)`,
      },
      standingsWaterfall: {
        status: standingsData.loadedCount > 0 ? 'ONLINE' : 'DEGRADED',
        detail: `${standingsData.totalClubs || 0} CLUBS · ${standingsData.loadedCount}/${standingsData.totalCount} tables (T1:${standingsData.tierBreakdown?.tier1Espn || 0} · T2:${standingsData.tierBreakdown?.tier2SoccerStats || 0} · T3:${standingsData.tierBreakdown?.tier3TheSportsDb || 0})`,
      },
      openMeteoWeather: {
        status: 'ONLINE',
        detail: `${cacheMetrics.weatherCached} venues cached (30m TTL)`,
      },
      googleNewsRss: {
        status: 'ONLINE',
        detail: `${cacheMetrics.newsCached} clubs scanned (30m TTL)`,
      },
      oddsVelocityBuffer: {
        status: 'ONLINE',
        detail: `${cacheMetrics.ringTrackedMatches} Football.com matches tracked (48-tick durable)`,
      },
      theOddsApiPinnacle: {
        status: 'ONLINE',
        detail: oddsApiData.active
          ? `Pinnacle Sharp · ${oddsApiData.status}`
          : 'Football.com Exact Markets (1X2 · DC · O/U · 2H>1H · 2H O0.5)',
      },
      apiFootball: {
        status: 'ONLINE',
        detail: apiFootballData.active
          ? `Pro Feed · ${apiFootballData.status}`
          : 'Autonomous Live · ESPN Rosters & Spine Injuries',
      },
      persistenceStore: {
        status: storeInfo.durable ? 'ONLINE' : 'EPHEMERAL',
        detail: storeInfo.label,
      },
    };

    const snapshot = {
      system: 'THE HIGHEST',
      generatedAt: new Date().toISOString(),
      todayIso,
      telemetryMode,
      proHooks: getProHooksStatus(),
      feedHealth,
      leagueCount: SYSTEM_LEAGUES.length,
      amgCoreLeagueCount: SYSTEM_LEAGUES.filter((l) => l.isAmgCore).length,
      totalMatches: activeMatches.length,
      finishedArchivedCount: finishedCount,
      liveCount: activeMatches.filter((m) => m.status === 'LIVE').length,
      autoBankroll: ledgerSummary.autoBankroll,
      matches: activeMatches,
      intelligence: {
        TIERED: intelTiered,
        STRICT_5: intelStrict5,
      },
      standings: {
        loadedCount: standingsData.loadedCount,
        totalCount: standingsData.totalCount,
        totalClubs: standingsData.totalClubs || 0,
        tierBreakdown: standingsData.tierBreakdown,
        strongPpgMatrix: standingsData.strongPpgMatrix,
        tables: standingsData.tables,
      },
      ledger: ledgerSummary,
    };

    lastSnapshot = snapshot;
    lastSyncTs = Date.now();
    return snapshot;
  })();

  try {
    return await syncInFlight;
  } finally {
    syncInFlight = null;
  }
}

export async function getLatestSnapshot(maxAgeMs = 25000) {
  if (lastSnapshot && Date.now() - lastSyncTs < maxAgeMs) {
    return lastSnapshot;
  }
  return runLiveSync();
}
