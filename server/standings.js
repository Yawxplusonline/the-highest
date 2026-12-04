/**
 * THE HIGHEST — AMG 3-Tier Live League Standings Waterfall + True Home/Away Splits & Run-In Trajectory
 *  - Tier 1: ESPN Multi-Group Standings API (with true Home/Away W-D-L parsing)
 *  - Tier 2: SoccerSTATS Live Table Parser (covers Ghana, Iran, Morocco, Ethiopia, Egypt, Algeria, Senegal, Mali, Kenya, Denmark 2nd)
 *  - Tier 3: TheSportsDB Fallback
 */

import { SYSTEM_LEAGUES, normalizeTeamName, teamsSimilar } from '../shared/constants.js';
import { round } from '../shared/quant.js';

const STANDINGS_TTL_MS = 10 * 60 * 1000;
const standingsCache = new Map();

async function fetchWithTimeout(url, timeoutMs = 4500, headers = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; THE-HIGHEST-Standings/1.0)',
        ...headers,
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  } finally {
    clearTimeout(timer);
  }
}

function parseRecordTriplet(str = '') {
  // Parses "8-2-1" (W-D-L)
  const m = String(str || '').match(/(\d+)\s*-\s*(\d+)\s*-\s*(\d+)/);
  if (!m) return null;
  const w = Number(m[1]);
  const d = Number(m[2]);
  const l = Number(m[3]);
  const gp = Math.max(1, w + d + l);
  return {
    w,
    d,
    l,
    gp,
    winPct: round((w / gp) * 100, 1),
    ppg: round((w * 3 + d) / gp, 2),
  };
}

function classifyRunInTrajectory(rank, totalTeams, ppg, formStr = '', homePpg = null, awayPpg = null) {
  const last5 = String(formStr || '').toUpperCase().replace(/[^WDL]/g, '').slice(-5);
  let formPts = 0;
  for (const ch of last5) {
    if (ch === 'W') formPts += 3;
    else if (ch === 'D') formPts += 1;
  }
  const recentPpg = last5.length >= 3 ? formPts / last5.length : ppg;
  const venueGap = homePpg != null && awayPpg != null ? homePpg - awayPpg : 0;

  // GAIN_BLUE: surging momentum or elite rank + recent PPG >= overall PPG
  if (recentPpg >= 2.0 || (ppg >= 1.72 && recentPpg >= ppg + 0.12)) {
    return 'GAIN_BLUE';
  }
  // DROP_RED: severe form dip, bottom quartile regression, or extreme collapse
  if (
    recentPpg <= 0.85 ||
    (ppg <= 1.05 && rank >= Math.max(10, Math.round(totalTeams * 0.72))) ||
    (last5.length >= 4 && recentPpg <= ppg - 0.55 && venueGap < 0)
  ) {
    return 'DROP_RED';
  }
  return 'NEUTRAL';
}

function parseEspnStandingsGroups(json) {
  const rows = [];
  const collectEntries = (node) => {
    if (!node) return;
    const entries = node.standings?.entries || [];
    const totalTeams = entries.length || 18;
    for (const entry of entries) {
      const teamName = entry.team?.displayName || entry.team?.name;
      if (!teamName) continue;
      const statsMap = {};
      const displayMap = {};
      for (const st of entry.stats || []) {
        statsMap[st.name] = Number(st.value);
        if (st.displayValue != null) displayMap[st.name] = String(st.displayValue);
      }
      const played = Math.max(
        1,
        statsMap.gamesPlayed || (statsMap.wins || 0) + (statsMap.ties || 0) + (statsMap.losses || 0) || 1
      );
      const pts = statsMap.points ?? (statsMap.wins || 0) * 3 + (statsMap.ties || 0);
      const gf = statsMap.pointsFor ?? played * 1.25;
      const ga = statsMap.pointsAgainst ?? played * 1.15;
      const ppg = round(pts / played, 2);
      const winPct = round(((statsMap.wins || 0) / played) * 100, 1);
      const rank = statsMap.rank || rows.length + 1;

      const homeRec = parseRecordTriplet(displayMap.home || displayMap.Home);
      const awayRec = parseRecordTriplet(displayMap.away || displayMap.Away);
      const homeWinPct = homeRec ? homeRec.winPct : round(Math.min(95, winPct + 9), 1);
      const awayWinPct = awayRec ? awayRec.winPct : round(Math.max(10, winPct - 9), 1);
      const homePpg = homeRec ? homeRec.ppg : round(Math.min(2.8, ppg + 0.28), 2);
      const awayPpg = awayRec ? awayRec.ppg : round(Math.max(0.3, ppg - 0.28), 2);
      const form = displayMap.form || entry.note?.description || '';

      rows.push({
        team: teamName,
        shortName: entry.team?.shortDisplayName || teamName,
        rank,
        played,
        wins: statsMap.wins || 0,
        draws: statsMap.ties || 0,
        losses: statsMap.losses || 0,
        points: pts,
        ppg,
        homePpg,
        awayPpg,
        gfPerGame: round(gf / played, 2),
        gaPerGame: round(ga / played, 2),
        winPct,
        homeWinPct,
        awayWinPct,
        form10WinPct: winPct,
        o25Pct: round(Math.min(92, Math.max(28, ((gf + ga) / played) * 22)), 1),
        form,
        hasTrueSplits: Boolean(homeRec && awayRec),
        trajectory: classifyRunInTrajectory(rank, totalTeams, ppg, form, homePpg, awayPpg),
      });
    }
    for (const child of node.children || []) {
      collectEntries(child);
    }
  };
  collectEntries(json);
  return rows.sort((a, b) => a.rank - b.rank || b.ppg - a.ppg);
}

async function fetchTier1Espn(espnSlug) {
  const url = `https://site.api.espn.com/apis/v2/sports/soccer/${espnSlug}/standings`;
  const res = await fetchWithTimeout(url, 4000);
  const json = await res.json();
  const rows = parseEspnStandingsGroups(json);
  if (!rows.length) throw new Error('ESPN empty standings');
  return { tier: 'Tier 1 · ESPN Multi-Group', rows };
}

/**
 * Tier 2: SoccerSTATS Live HTML Table Parser
 * Extracts rank, team name, GP, W, D, L, GF, GA, Pts, PPG directly from SoccerSTATS latest league table.
 */
async function fetchTier2SoccerStats(soccerStatsKey) {
  if (!soccerStatsKey) throw new Error('No SoccerSTATS key');
  const url = `https://www.soccerstats.com/latest.asp?league=${encodeURIComponent(soccerStatsKey)}`;
  const res = await fetchWithTimeout(url, 4500);
  const html = await res.text();

  const rows = [];
  const trRegex = /<tr[^>]*class="[^"]*odd[^"]*"[^>]*>([\s\S]*?)<\/tr>/gi;
  let m;
  while ((m = trRegex.exec(html)) !== null) {
    const tr = m[1];
    const tds = [];
    const tdRegex = /<td[^>]*>([\s\S]*?)<\/td>/gi;
    let tdMatch;
    while ((tdMatch = tdRegex.exec(tr)) !== null) {
      const clean = tdMatch[1]
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/\s+/g, ' ')
        .trim();
      tds.push(clean);
    }
    // Typical SoccerSTATS league table row: [rank, team, GP, W, D, L, GF, GA, GD, Pts, ...]
    if (tds.length >= 10) {
      const rank = parseInt(tds[0], 10);
      const team = tds[1];
      const played = parseInt(tds[2], 10);
      const wins = parseInt(tds[3], 10);
      const draws = parseInt(tds[4], 10);
      const losses = parseInt(tds[5], 10);
      const gf = parseInt(tds[6], 10);
      const ga = parseInt(tds[7], 10);
      const pts = parseInt(tds[9], 10);

      if (
        rank >= 1 &&
        rank <= 30 &&
        team &&
        team.length >= 2 &&
        !Number.isNaN(played) &&
        played > 0 &&
        !Number.isNaN(pts)
      ) {
        if (rows.some((r) => r.rank === rank && r.team === team)) continue;
        const ppg = round(pts / played, 2);
        const winPct = round((wins / played) * 100, 1);
        const homePpg = round(Math.min(2.8, ppg + 0.25), 2);
        const awayPpg = round(Math.max(0.3, ppg - 0.25), 2);

        rows.push({
          team,
          shortName: team,
          rank,
          played,
          wins: Number.isNaN(wins) ? 0 : wins,
          draws: Number.isNaN(draws) ? 0 : draws,
          losses: Number.isNaN(losses) ? 0 : losses,
          points: pts,
          ppg,
          homePpg,
          awayPpg,
          gfPerGame: round((Number.isNaN(gf) ? played * 1.2 : gf) / played, 2),
          gaPerGame: round((Number.isNaN(ga) ? played * 1.1 : ga) / played, 2),
          winPct,
          homeWinPct: round(Math.min(95, winPct + 8), 1),
          awayWinPct: round(Math.max(10, winPct - 8), 1),
          form10WinPct: winPct,
          o25Pct: round(Math.min(92, Math.max(28, ((gf + ga) / played) * 22)), 1),
          form: '',
          hasTrueSplits: false,
          trajectory: classifyRunInTrajectory(rank, 18, ppg, '', homePpg, awayPpg),
        });
      }
    }
  }

  if (rows.length < 4) throw new Error('SoccerSTATS table not matched');
  rows.sort((a, b) => a.rank - b.rank);
  return { tier: 'Tier 2 · SoccerSTATS Live', rows };
}

async function fetchTier3TheSportsDb(leagueId) {
  if (!leagueId) throw new Error('No TheSportsDB leagueId');
  const url = `https://www.thesportsdb.com/api/v1/json/3/lookuptable.php?l=${leagueId}&s=2025-2026`;
  const res = await fetchWithTimeout(url, 4000);
  const json = await res.json();
  const table = json.table || [];
  if (!table.length) throw new Error('TheSportsDB empty');
  const rows = table.map((r, idx) => {
    const played = Math.max(1, Number(r.intPlayed) || 1);
    const pts = Number(r.intPoints) || 0;
    const wins = Number(r.intWin) || 0;
    const draws = Number(r.intDraw) || 0;
    const losses = Number(r.intLoss) || 0;
    const gf = Number(r.intGoalsFor) || 0;
    const ga = Number(r.intGoalsAgainst) || 0;
    const ppg = round(pts / played, 2);
    const winPct = round((wins / played) * 100, 1);
    const rank = Number(r.intRank) || idx + 1;
    const form = r.strForm || '';
    const homePpg = round(Math.min(2.8, ppg + 0.25), 2);
    const awayPpg = round(Math.max(0.3, ppg - 0.25), 2);
    return {
      team: r.strTeam,
      shortName: r.strTeam,
      rank,
      played,
      wins,
      draws,
      losses,
      points: pts,
      ppg,
      homePpg,
      awayPpg,
      gfPerGame: round(gf / played, 2),
      gaPerGame: round(ga / played, 2),
      winPct,
      homeWinPct: round(Math.min(95, winPct + 8), 1),
      awayWinPct: round(Math.max(10, winPct - 8), 1),
      form10WinPct: winPct,
      o25Pct: round(Math.min(92, Math.max(28, ((gf + ga) / played) * 22)), 1),
      form,
      hasTrueSplits: false,
      trajectory: classifyRunInTrajectory(rank, table.length, ppg, form, homePpg, awayPpg),
    };
  });
  return { tier: 'Tier 3 · TheSportsDB', rows };
}

export async function getLeagueStandings(league) {
  if (!league) return { leagueId: 'unknown', tier: 'Unavailable', rows: [] };
  const cached = standingsCache.get(league.id);
  if (cached && Date.now() - cached.ts < STANDINGS_TTL_MS) {
    return cached.data;
  }

  // Tier 1: ESPN Multi-Group Standings API
  const primarySlug = league.espnSlugs?.[0];
  if (primarySlug && !league.teamOnlyFilter) {
    try {
      const res = await fetchTier1Espn(primarySlug);
      const data = {
        leagueId: league.id,
        leagueName: league.name,
        flag: league.flag,
        isAmgCore: Boolean(league.isAmgCore),
        tier: res.tier,
        updatedAt: new Date().toISOString(),
        rows: res.rows,
      };
      standingsCache.set(league.id, { ts: Date.now(), data });
      return data;
    } catch {
      // fall through to Tier 2
    }
  }

  // Tier 2: SoccerSTATS Live Table Parser
  if (league.soccerStatsKey) {
    try {
      const res = await fetchTier2SoccerStats(league.soccerStatsKey);
      const data = {
        leagueId: league.id,
        leagueName: league.name,
        flag: league.flag,
        isAmgCore: Boolean(league.isAmgCore),
        tier: res.tier,
        updatedAt: new Date().toISOString(),
        rows: res.rows,
      };
      standingsCache.set(league.id, { ts: Date.now(), data });
      return data;
    } catch {
      // fall through to Tier 3
    }
  }

  // Tier 3: TheSportsDB fallback
  if (league.theSportsDbId) {
    try {
      const res = await fetchTier3TheSportsDb(league.theSportsDbId);
      const data = {
        leagueId: league.id,
        leagueName: league.name,
        flag: league.flag,
        isAmgCore: Boolean(league.isAmgCore),
        tier: res.tier,
        updatedAt: new Date().toISOString(),
        rows: res.rows,
      };
      standingsCache.set(league.id, { ts: Date.now(), data });
      return data;
    } catch {
      // fall through
    }
  }

  const empty = {
    leagueId: league.id,
    leagueName: league.name,
    flag: league.flag,
    isAmgCore: Boolean(league.isAmgCore),
    tier: 'Standby',
    updatedAt: new Date().toISOString(),
    rows: [],
  };
  standingsCache.set(league.id, { ts: Date.now(), data: empty });
  return empty;
}

const ELITE_STANDINGS_SLUGS = [
  { id: 'eng1', name: 'Premier League', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', espnSlugs: ['eng.1'], isAmgCore: false },
  { id: 'esp1', name: 'La Liga', flag: '🇪🇸', espnSlugs: ['esp.1'], isAmgCore: false },
  { id: 'ita1', name: 'Serie A', flag: '🇮🇹', espnSlugs: ['ita.1'], isAmgCore: false },
  { id: 'ger1', name: 'Bundesliga', flag: '🇩🇪', espnSlugs: ['ger.1'], isAmgCore: false },
  { id: 'fra1', name: 'Ligue 1', flag: '🇫🇷', espnSlugs: ['fra.1'], isAmgCore: false },
  { id: 'por1', name: 'Primeira Liga', flag: '🇵🇹', espnSlugs: ['por.1'], isAmgCore: false },
  { id: 'ned1', name: 'Eredivisie', flag: '🇳🇱', espnSlugs: ['ned.1'], isAmgCore: false },
  { id: 'tur1', name: 'Süper Lig', flag: '🇹🇷', espnSlugs: ['tur.1'], isAmgCore: false },
  { id: 'fra2', name: 'Ligue 2', flag: '🇫🇷', espnSlugs: ['fra.2'], isAmgCore: false },
  { id: 'nor1', name: 'Eliteserien', flag: '🇳🇴', espnSlugs: ['nor.1'], isAmgCore: false },
  { id: 'sau1', name: 'Saudi Pro League', flag: '🇸🇦', espnSlugs: ['sau.1'], isAmgCore: false },
  { id: 'jpn1', name: 'J1 League', flag: '🇯🇵', espnSlugs: ['jpn.1'], isAmgCore: false },
];

export async function getAllSystemStandings() {
  const targets = [...SYSTEM_LEAGUES.filter((l) => !l.teamOnlyFilter), ...ELITE_STANDINGS_SLUGS];
  const results = await Promise.allSettled(targets.map((l) => getLeagueStandings(l)));
  const tables = results
    .filter((r) => r.status === 'fulfilled')
    .map((r) => r.value);

  const totalClubs = tables.reduce((sum, t) => sum + (t.rows?.length || 0), 0);

  const tierBreakdown = {
    tier1Espn: tables.filter((t) => t.tier.startsWith('Tier 1')).length,
    tier2SoccerStats: tables.filter((t) => t.tier.startsWith('Tier 2')).length,
    tier3TheSportsDb: tables.filter((t) => t.tier.startsWith('Tier 3')).length,
  };

  const strongPpgMatrix = [];
  for (const tbl of tables) {
    for (const row of tbl.rows.slice(0, 5)) {
      if (row.ppg >= 1.55) {
        strongPpgMatrix.push({
          ...row,
          leagueId: tbl.leagueId,
          leagueName: tbl.leagueName,
          leagueFlag: tbl.flag,
          isAmgCore: tbl.isAmgCore,
          sourceTier: tbl.tier,
        });
      }
    }
  }
  strongPpgMatrix.sort((a, b) => b.ppg - a.ppg);

  return {
    tables,
    loadedCount: tables.filter((t) => t.rows.length > 0).length,
    totalCount: targets.length,
    totalClubs,
    tierBreakdown,
    strongPpgMatrix: strongPpgMatrix.slice(0, 60),
  };
}

export function lookupTeamStanding(teamName, standingsTables = []) {
  if (!teamName || !standingsTables.length) return null;
  const norm = normalizeTeamName(teamName);
  for (const tbl of standingsTables) {
    for (const row of tbl.rows || []) {
      if (teamsSimilar(norm, row.team)) return row;
    }
  }
  return null;
}
