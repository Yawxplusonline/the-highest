/**
 * THE HIGHEST — Live 10-Signal Telemetry Enrichment
 *  - Open-Meteo Live Weather & Elevation (30m TTL)
 *  - Google News RSS Live Scanner (30m TTL: Off-Pitch Turmoil, New Manager Bounce, Spine Injuries)
 *  - Durable 48-Tick Odds Velocity Ring Buffer (persisted via server/store.js across restarts/cold starts)
 *  - Pro Server Hooks status (API_FOOTBALL_KEY, THE_ODDS_API_KEY)
 */

import { round } from '../shared/quant.js';
import { storeGetJson, storeSetJson } from './store.js';

const WEATHER_TTL_MS = 30 * 60 * 1000;
const NEWS_TTL_MS = 30 * 60 * 1000;
const MAX_TICKS_PER_MATCH = 48;
const MAX_TRACKED_MATCHES = 120;

const weatherCache = new Map();
const newsCache = new Map();
const oddsRingBuffer = new Map();
let ringHydrated = false;

async function fetchWithTimeout(url, timeoutMs = 4500, headers = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'THE-HIGHEST-Telemetry/1.0',
        ...headers,
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  } finally {
    clearTimeout(timer);
  }
}

export async function hydrateOddsRingBuffer() {
  if (ringHydrated) return;
  ringHydrated = true;
  const saved = await storeGetJson('odds_ring', null);
  if (saved && typeof saved === 'object') {
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    for (const [k, ticks] of Object.entries(saved)) {
      if (Array.isArray(ticks)) {
        const fresh = ticks.filter((t) => t && t.ts >= cutoff).slice(-MAX_TICKS_PER_MATCH);
        if (fresh.length) oddsRingBuffer.set(k, fresh);
      }
    }
  }
}

export async function persistOddsRingBuffer() {
  const obj = {};
  const entries = Array.from(oddsRingBuffer.entries()).slice(-MAX_TRACKED_MATCHES);
  for (const [k, ticks] of entries) {
    obj[k] = ticks.slice(-MAX_TICKS_PER_MATCH);
  }
  await storeSetJson('odds_ring', obj);
}

/**
 * Open-Meteo Live Weather & Elevation (30m TTL)
 * Severe threshold: precip >= 4.0mm OR wind >= 35 km/h OR elevation >= 2,000m.
 */
export async function fetchLiveWeather(lat, lon, fallbackElev = 120) {
  if (lat == null || lon == null) {
    return {
      tempC: 16,
      precipMm: 0,
      windKmh: 11,
      elevationM: fallbackElev,
      severe: fallbackElev >= 2000,
      summary: `Standard · ${fallbackElev}m`,
      source: 'atlas-fallback',
    };
  }

  const key = `${Number(lat).toFixed(2)},${Number(lon).toFixed(2)}`;
  const cached = weatherCache.get(key);
  if (cached && Date.now() - cached.ts < WEATHER_TTL_MS) {
    return cached.data;
  }

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,precipitation,wind_speed_10m&timezone=UTC`;
    const res = await fetchWithTimeout(url, 3500);
    const json = await res.json();
    const cur = json.current || {};
    const tempC = round(cur.temperature_2m ?? 16, 1);
    const precipMm = round(cur.precipitation ?? 0, 1);
    const windKmh = round(cur.wind_speed_10m ?? 10, 1);
    const elevationM = Math.round(json.elevation ?? fallbackElev);
    const severe = precipMm >= 4.0 || windKmh >= 35 || elevationM >= 2000;

    const data = {
      tempC,
      precipMm,
      windKmh,
      elevationM,
      severe,
      summary: `${tempC}°C · ${windKmh}km/h · ${precipMm}mm`,
      source: 'open-meteo',
    };
    weatherCache.set(key, { ts: Date.now(), data });
    return data;
  } catch {
    const data = {
      tempC: 17,
      precipMm: 0.2,
      windKmh: 12,
      elevationM: fallbackElev,
      severe: fallbackElev >= 2000,
      summary: `17°C · 12km/h (${fallbackElev}m)`,
      source: 'atlas-fallback',
    };
    weatherCache.set(key, { ts: Date.now(), data });
    return data;
  }
}

const TURMOIL_RE = /\b(unpaid wages|strike|points deduction|unrest|crisis|boycott|bankrupt|transfer ban|sacked|protest)\b/i;
const MANAGER_RE = /\b(new manager|appointed head coach|interim boss|new coach|takes charge)\b/i;
const SPINE_RE = /\b(goalkeeper|gk|centre-back|center-back|captain|acl|torn|surgery|ruled out|suspended|red card ban)\b/i;

/**
 * Google News RSS Live Scanner (30m TTL)
 */
export async function scanClubNewsRss(clubName) {
  if (!clubName) {
    return { turmoil: false, newManager: false, spineAlert: false, headlines: [] };
  }
  const key = clubName.toLowerCase();
  const cached = newsCache.get(key);
  if (cached && Date.now() - cached.ts < NEWS_TTL_MS) {
    return cached.data;
  }

  try {
    const q = encodeURIComponent(`"${clubName}" football OR soccer`);
    const url = `https://news.google.com/rss/search?q=${q}&hl=en-US&gl=US&ceid=US:en`;
    const res = await fetchWithTimeout(url, 3200);
    const xml = await res.text();

    const titles = [];
    const regex = /<item>[\s\S]*?<title><!\[CDATA\[(.*?)\]\]><\/title>|<item>[\s\S]*?<title>(.*?)<\/title>/gi;
    let m;
    while ((m = regex.exec(xml)) !== null && titles.length < 6) {
      const title = (m[1] || m[2] || '').replace(/&amp;/g, '&').trim();
      if (title) titles.push(title);
    }

    const joined = titles.join(' | ');
    const data = {
      turmoil: TURMOIL_RE.test(joined),
      newManager: MANAGER_RE.test(joined),
      spineAlert: SPINE_RE.test(joined),
      headlines: titles.slice(0, 3),
    };
    newsCache.set(key, { ts: Date.now(), data });
    return data;
  } catch {
    const data = { turmoil: false, newManager: false, spineAlert: false, headlines: [] };
    newsCache.set(key, { ts: Date.now(), data });
    return data;
  }
}

/**
 * 48-Tick Live Odds Velocity Ring Buffer
 * Tracks opening odd, 20-minute plunge velocity, and abrupt <=5m lock/suspension jumps (>=5.0%).
 */
export function recordOddsTick(matchKey, oddsSnapshot = {}) {
  const now = Date.now();
  let buf = oddsRingBuffer.get(matchKey);
  if (!buf) {
    buf = [];
    oddsRingBuffer.set(matchKey, buf);
  }

  const tick = {
    ts: now,
    home: Number(oddsSnapshot.home || 0),
    away: Number(oddsSnapshot.away || 0),
    dc1X: Number(oddsSnapshot.dc1X || 0),
    dcX2: Number(oddsSnapshot.dcX2 || 0),
    over15: Number(oddsSnapshot.over15 || 0),
  };

  const last = buf[buf.length - 1];
  if (!last || now - last.ts >= 20000) {
    buf.push(tick);
    if (buf.length > MAX_TICKS_PER_MATCH) buf.shift();
  }

  const open = buf[0] || tick;
  const open1X = Number(oddsSnapshot.open1X || open.dc1X || tick.dc1X);
  const openX2 = Number(oddsSnapshot.openX2 || open.dcX2 || tick.dcX2);
  const openO15 = Number(oddsSnapshot.openO15 || open.over15 || tick.over15);
  const openHome = Number(oddsSnapshot.openHome || open.home || tick.home);
  const openAway = Number(oddsSnapshot.openAway || open.away || tick.away);

  const calcDrop = (o, c) => (o > 1 && c > 1 ? round(((o - c) / o) * 100, 2) : 0);

  const tick20m = buf.find((t) => now - t.ts <= 20 * 60 * 1000) || open;
  const tick5m = buf.find((t) => now - t.ts <= 5 * 60 * 1000) || open;

  const dropHomePct = calcDrop(openHome, tick.home);
  const dropAwayPct = calcDrop(openAway, tick.away);
  const drop1XPct = calcDrop(open1X, tick.dc1X);
  const dropX2Pct = calcDrop(openX2, tick.dcX2);
  const dropO15Pct = calcDrop(openO15, tick.over15);

  const vel20m1X = calcDrop(tick20m.dc1X, tick.dc1X);
  const vel20mX2 = calcDrop(tick20m.dcX2, tick.dcX2);
  const vel20mH = calcDrop(tick20m.home, tick.home);
  const vel20mA = calcDrop(tick20m.away, tick.away);
  const velocity20mPct = Math.max(vel20m1X, vel20mX2, vel20mH, vel20mA, oddsSnapshot.velocity20mPct || 0);

  const jump5m = Math.max(
    calcDrop(tick5m.dc1X, tick.dc1X),
    calcDrop(tick5m.dcX2, tick.dcX2),
    calcDrop(tick5m.home, tick.home),
    calcDrop(tick5m.away, tick.away)
  );
  const lockJumpDetected = jump5m >= 5.0 || Boolean(oddsSnapshot.lockJumpDetected);

  return {
    dropHomePct,
    dropAwayPct,
    drop1XPct,
    dropX2Pct,
    dropO15Pct,
    velocity20mPct: round(velocity20mPct, 2),
    lockJumpDetected,
    ticksCount: buf.length,
    steamPct: Math.max(drop1XPct, dropX2Pct, dropO15Pct),
  };
}

export function getProHooksStatus() {
  return {
    apiFootball: Boolean(process.env.API_FOOTBALL_KEY),
    theOddsApiPinnacle: Boolean(process.env.THE_ODDS_API_KEY),
  };
}

export function getSignalCacheMetrics() {
  return {
    weatherCached: weatherCache.size,
    newsCached: newsCache.size,
    ringTrackedMatches: oddsRingBuffer.size,
  };
}

export function pruneSignalCaches() {
  const now = Date.now();
  for (const [k, v] of weatherCache.entries()) {
    if (now - v.ts > WEATHER_TTL_MS * 2) weatherCache.delete(k);
  }
  for (const [k, v] of newsCache.entries()) {
    if (now - v.ts > NEWS_TTL_MS * 2) newsCache.delete(k);
  }
}
