/**
 * THE HIGHEST — Autonomous Official-FT Ledger, CLV Snapshotting, 00:00 GMT Rollover
 * & Auto-Compounding Quarter-Kelly Bankroll Persistence
 *
 * Uses durable dual-mode persistence via server/store.js (Upstash Redis / Vercel KV on cloud,
 * data/ledger.json locally).
 */

import {
  HISTORY_START_ISO,
  isExcludedCompetition,
  canonicalFixtureKey,
  getTodayIsoUtc,
} from '../shared/constants.js';
import {
  computeAutoBankroll,
  computeBrierScore,
  computeClvPct,
  round,
} from '../shared/quant.js';
import { storeGetJson, storeSetJson, storeGetJsonSync } from './store.js';

function sanitizeLedger(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      version: 1,
      startDate: HISTORY_START_ISO,
      lastRolloverUtc: getTodayIsoUtc(),
      entries: [],
    };
  }
  const entries = (raw.entries || []).filter(
    (e) =>
      !String(e.matchId || '').startsWith('sys_') &&
      !isExcludedCompetition({
        slug: e.leagueSlug,
        leagueName: e.leagueName,
        homeTeam: e.homeTeam,
        awayTeam: e.awayTeam,
      })
  );
  return {
    version: 1,
    startDate: HISTORY_START_ISO,
    lastRolloverUtc: raw.lastRolloverUtc || getTodayIsoUtc(),
    entries,
  };
}

export function readLedger() {
  return sanitizeLedger(storeGetJsonSync('ledger', null));
}

export async function readLedgerAsync() {
  const raw = await storeGetJson('ledger', null);
  return sanitizeLedger(raw);
}

export async function writeLedgerAsync(ledger) {
  await storeSetJson('ledger', ledger);
}

/**
 * Pure official-FT grading engine. Never fabricates scores.
 */
export function gradeTipByOfficialScore(entry, homeScore, awayScore, htHome = null, htAway = null) {
  if (homeScore == null || awayScore == null) return null;
  const h = Number(homeScore);
  const a = Number(awayScore);
  if (Number.isNaN(h) || Number.isNaN(a)) return null;

  const market = String(entry.market || '').toLowerCase();
  let won = false;

  if (market === '1x' || market.includes('home +0.5')) {
    won = h >= a;
  } else if (market === 'x2' || market.includes('away +0.5')) {
    won = a >= h;
  } else if (market.includes('over 1.5')) {
    won = h + a >= 2;
  } else if (market.includes('over 0.5')) {
    if (market.includes('2h') && htHome != null && htAway != null) {
      won = (h - Number(htHome)) + (a - Number(htAway)) >= 1;
    } else if (!market.includes('2h')) {
      won = h + a >= 1;
    } else {
      return null; // Wait for verified HT score before grading 2H O0.5
    }
  } else if (market.includes('2h > 1h') || market.includes('2nd half highest')) {
    if (htHome == null || htAway == null) return null;
    const g1 = Number(htHome) + Number(htAway);
    const g2 = (h + a) - g1;
    won = g2 > g1;
  } else {
    return null;
  }

  const odd = Number(entry.tipOdd || entry.openOdd || 1.2);
  const stakeDollars = Number(entry.stakeDollars || 15);
  const stakeUnits = Number(entry.stakeUnits || 1.5);
  const unitProfit = won ? round(stakeUnits * (odd - 1), 2) : round(-stakeUnits, 2);
  const kellyProfitDollars = won ? round(stakeDollars * (odd - 1), 2) : round(-stakeDollars, 2);

  return {
    status: won ? 'WON' : 'LOST',
    finalScore: `${h}-${a}`,
    htScore: htHome != null && htAway != null ? `${htHome}-${htAway}` : null,
    unitProfit,
    kellyProfitDollars,
    settledAt: new Date().toISOString(),
  };
}

/**
 * Synchronize live analyzed matches & Bet Now Green-Light plays into the durable honest ledger.
 */
export async function syncLedgerWithSnapshot(matches = [], betNowPlays = []) {
  const ledger = await readLedgerAsync();
  const todayUtc = getTodayIsoUtc();
  ledger.lastRolloverUtc = todayUtc;

  const byKey = new Map();
  for (const e of ledger.entries) {
    byKey.set(e.key, e);
  }

  for (const play of betNowPlays) {
    if (String(play.matchId || '').startsWith('sys_')) continue;
    if (
      isExcludedCompetition({
        leagueName: play.leagueName,
        homeTeam: play.homeTeam,
        awayTeam: play.awayTeam,
      })
    ) {
      continue;
    }

    const key = `${canonicalFixtureKey(todayUtc, play.homeTeam, play.awayTeam)}::${play.strategy}`;
    const existing = byKey.get(key);
    if (!existing) {
      const newEntry = {
        key,
        dateIso: todayUtc,
        matchId: play.matchId,
        homeTeam: play.homeTeam,
        awayTeam: play.awayTeam,
        leagueName: play.leagueName,
        leagueShort: play.leagueShort,
        leagueFlag: play.leagueFlag,
        strategy: play.strategy,
        market: play.market,
        openOdd: play.odd,
        tipOdd: play.odd,
        closingOdd: play.odd,
        clvPct: 0,
        fairOdd: play.fairOdd,
        modelProb: play.modelProb,
        evPct: play.evPct,
        stakeUnits: play.stakeUnits,
        stakeDollars: play.stakeDollars,
        amgShieldTier: play.amgShieldTier,
        tier: play.tier,
        status: 'AWAITING_FT',
        finalScore: null,
        htScore: null,
        unitProfit: 0,
        kellyProfitDollars: 0,
        createdAt: new Date().toISOString(),
        closingLineAt: new Date().toISOString(),
        settledAt: null,
      };
      ledger.entries.unshift(newEntry);
      byKey.set(key, newEntry);
    } else if (existing.status === 'AWAITING_FT') {
      existing.closingOdd = play.odd;
      existing.clvPct = computeClvPct(existing.tipOdd, existing.closingOdd);
      existing.closingLineAt = new Date().toISOString();
    }
  }

  const matchMap = new Map();
  for (const m of matches) {
    matchMap.set(m.canonicalKey, m);
    matchMap.set(m.id, m);
  }

  for (const entry of ledger.entries) {
    if (entry.status !== 'AWAITING_FT') continue;
    const matchKey = canonicalFixtureKey(entry.dateIso, entry.homeTeam, entry.awayTeam);
    const liveMatch = matchMap.get(entry.matchId) || matchMap.get(matchKey);
    if (!liveMatch) continue;

    if (liveMatch.status === 'SCHEDULED') {
      const curOdd =
        entry.market === 'Over 1.5 Goals'
          ? liveMatch.odds.over15
          : entry.market === '1X'
            ? liveMatch.odds.dc1X
            : entry.market === 'X2'
              ? liveMatch.odds.dcX2
              : entry.closingOdd;
      if (curOdd > 1) {
        entry.closingOdd = curOdd;
        entry.clvPct = computeClvPct(entry.tipOdd, entry.closingOdd);
        entry.closingLineAt = new Date().toISOString();
      }
    }

    if (liveMatch.status === 'FT' && liveMatch.homeScore != null && liveMatch.awayScore != null) {
      const graded = gradeTipByOfficialScore(
        entry,
        liveMatch.homeScore,
        liveMatch.awayScore,
        liveMatch.htHomeScore,
        liveMatch.htAwayScore
      );
      if (graded) {
        Object.assign(entry, graded);
      }
    }
  }

  // 3. Move ANY finished (FT) system match into Day-by-Day Win / Loss History so finished games
  // leave the active UI and appear automatically under their date with official FT score & WON/LOST result.
  for (const m of matches) {
    if (m.status !== 'FT' || m.homeScore == null || m.awayScore == null) continue;
    if (String(m.id || '').startsWith('sys_')) continue;
    if (
      isExcludedCompetition({
        slug: m.leagueSlug,
        leagueName: m.leagueName,
        homeTeam: m.homeTeam,
        awayTeam: m.awayTeam,
      })
    ) {
      continue;
    }

    const matchDate = String(m.dateIso || todayUtc).slice(0, 10);
    const baseFixKey = canonicalFixtureKey(matchDate, m.homeTeam, m.awayTeam);
    // Skip if already represented in ledger for this fixture
    const alreadyLogged = ledger.entries.some(
      (e) => canonicalFixtureKey(e.dateIso, e.homeTeam, e.awayTeam) === baseFixKey
    );
    if (alreadyLogged) continue;

    const coreEntry = {
      key: `${baseFixKey}::CORE_21E`,
      dateIso: matchDate,
      matchId: m.id,
      homeTeam: m.homeTeam,
      awayTeam: m.awayTeam,
      leagueName: m.leagueName,
      leagueShort: m.leagueShort,
      leagueFlag: m.leagueFlag,
      strategy: 'CORE_21E',
      market: m.coreTip.market,
      openOdd: m.coreTip.pickOdd,
      tipOdd: m.coreTip.pickOdd,
      closingOdd: m.coreTip.pickOdd,
      clvPct: 0,
      fairOdd: m.coreTip.fairOdd,
      modelProb: m.coreTip.modelProb,
      evPct: m.coreTip.evPct,
      stakeUnits: Math.max(1.0, Number(m.coreTip.stakeUnits || 1.0)),
      stakeDollars: Math.max(10, Number(m.coreTip.stakeDollars || 10)),
      amgShieldTier: m.amg?.shieldTier || 'SLATE_ARCHIVE',
      tier: m.tier,
      status: 'AWAITING_FT',
      finalScore: null,
      htScore: null,
      unitProfit: 0,
      kellyProfitDollars: 0,
      createdAt: new Date().toISOString(),
      closingLineAt: new Date().toISOString(),
      settledAt: null,
    };

    const graded = gradeTipByOfficialScore(
      coreEntry,
      m.homeScore,
      m.awayScore,
      m.htHomeScore,
      m.htAwayScore
    );
    if (graded) {
      Object.assign(coreEntry, graded);
      ledger.entries.unshift(coreEntry);
      byKey.set(coreEntry.key, coreEntry);
    }
  }

  ledger.entries = ledger.entries.slice(0, 400);
  await writeLedgerAsync(ledger);
  return summarizeLedger(ledger);
}

function buildAttribution(entries = [], keyFn, labelFn) {
  const groups = new Map();
  for (const e of entries) {
    const k = keyFn(e);
    if (!k) continue;
    if (!groups.has(k)) {
      groups.set(k, { key: k, label: labelFn(e), total: 0, settled: [], won: 0, lost: 0, awaiting: 0, netUnits: 0, clvSum: 0 });
    }
    const g = groups.get(k);
    g.total += 1;
    g.clvSum += Number(e.clvPct || 0);
    if (e.status === 'WON') {
      g.won += 1;
      g.netUnits += Number(e.unitProfit || 0);
      g.settled.push(e);
    } else if (e.status === 'LOST') {
      g.lost += 1;
      g.netUnits += Number(e.unitProfit || 0);
      g.settled.push(e);
    } else {
      g.awaiting += 1;
    }
  }

  return Array.from(groups.values())
    .map((g) => {
      const settledCount = g.won + g.lost;
      const winRatePct = settledCount ? round((g.won / settledCount) * 100, 1) : null;
      const brierScore = computeBrierScore(g.settled);
      const avgClvPct = g.total ? round(g.clvSum / g.total, 2) : 0;
      let throttleStatus = 'NEUTRAL';
      if (settledCount >= 8 && winRatePct < 60) throttleStatus = 'COLD_THROTTLED';
      else if (settledCount >= 5 && winRatePct >= 75) throttleStatus = 'SHARP';
      return {
        key: g.key,
        label: g.label,
        total: g.total,
        won: g.won,
        lost: g.lost,
        awaiting: g.awaiting,
        winRatePct,
        netUnits: round(g.netUnits, 2),
        avgClvPct,
        brierScore,
        throttleStatus,
      };
    })
    .sort((a, b) => b.total - a.total || b.netUnits - a.netUnits);
}

export function summarizeLedger(ledger = readLedger()) {
  const entries = ledger.entries || [];
  const settled = entries.filter((e) => e.status === 'WON' || e.status === 'LOST');
  const won = settled.filter((e) => e.status === 'WON');
  const lost = settled.filter((e) => e.status === 'LOST');
  const awaiting = entries.filter((e) => e.status === 'AWAITING_FT');

  const winRatePct = settled.length ? round((won.length / settled.length) * 100, 1) : null;
  const netUnits = round(settled.reduce((s, e) => s + Number(e.unitProfit || 0), 0), 2);
  const netDollars = round(settled.reduce((s, e) => s + Number(e.kellyProfitDollars || 0), 0), 2);
  const avgClvPct = entries.length
    ? round(entries.reduce((s, e) => s + Number(e.clvPct || 0), 0) / entries.length, 2)
    : 0;
  const autoBankroll = computeAutoBankroll(settled);
  const brierScore = computeBrierScore(settled);

  const byStrategy = buildAttribution(entries, (e) => e.strategy, (e) => String(e.strategy || 'CORE').replace(/_/g, ' '));
  const byLeague = buildAttribution(entries, (e) => e.leagueShort || e.leagueName, (e) => `${e.leagueFlag || ''} ${e.leagueShort || e.leagueName}`.trim());

  // Day-by-Day Win / Loss Grouping by exact calendar date (YYYY-MM-DD, newest day first)
  const dayMap = new Map();
  for (const e of entries) {
    const d = String(e.dateIso || getTodayIsoUtc()).slice(0, 10);
    if (!dayMap.has(d)) dayMap.set(d, []);
    dayMap.get(d).push(e);
  }
  const dailyHistory = Array.from(dayMap.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([dateIso, dayEntries]) => {
      const daySettled = dayEntries.filter((e) => e.status === 'WON' || e.status === 'LOST');
      const dayWon = daySettled.filter((e) => e.status === 'WON').length;
      const dayLost = daySettled.filter((e) => e.status === 'LOST').length;
      const dayAwaiting = dayEntries.filter((e) => e.status === 'AWAITING_FT').length;
      const dayWinRatePct = daySettled.length ? round((dayWon / daySettled.length) * 100, 1) : null;
      const dayNetUnits = round(daySettled.reduce((s, e) => s + Number(e.unitProfit || 0), 0), 2);
      const dayAvgClvPct = dayEntries.length
        ? round(dayEntries.reduce((s, e) => s + Number(e.clvPct || 0), 0) / dayEntries.length, 2)
        : 0;
      return {
        dateIso,
        totalGames: dayEntries.length,
        wonCount: dayWon,
        lostCount: dayLost,
        awaitingCount: dayAwaiting,
        winRatePct: dayWinRatePct,
        netUnits: dayNetUnits,
        avgClvPct: dayAvgClvPct,
        entries: dayEntries,
      };
    });

  return {
    startDate: ledger.startDate,
    lastRolloverUtc: ledger.lastRolloverUtc,
    autoBankroll,
    startingBankroll: 1000,
    totalLogged: entries.length,
    settledCount: settled.length,
    wonCount: won.length,
    lostCount: lost.length,
    awaitingFtCount: awaiting.length,
    winRatePct,
    netUnits,
    netDollars,
    avgClvPct,
    brierScore,
    dailyHistory,
    attribution: {
      byStrategy,
      byLeague,
    },
    entries,
  };
}
