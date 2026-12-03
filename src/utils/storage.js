/**
 * THE HIGHEST — Client Storage Sync with Layer 4 Permanent Exclusion Guard
 * Automatically purges DFB-Pokal and excluded competitions from cached browser state.
 */

import { isExcludedCompetition } from '../../shared/constants.js';

const SNAPSHOT_KEY = 'the_highest_snapshot_v2';
const EV_MODE_KEY = 'the_highest_ev_mode_v1';
const NOTIF_LOG_KEY = 'the_highest_notif_log_v2';

function sanitizeSnapshot(snap) {
  if (!snap || typeof snap !== 'object') return null;
  if (Array.isArray(snap.matches)) {
    snap.matches = snap.matches.filter(
      (m) =>
        !String(m.id || '').startsWith('sys_') &&
        !isExcludedCompetition({
          slug: m.leagueSlug,
          leagueName: m.leagueName,
          homeTeam: m.homeTeam,
          awayTeam: m.awayTeam,
        })
    );
  }
  return snap;
}

export function loadCachedSnapshot() {
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    return sanitizeSnapshot(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveCachedSnapshot(snap) {
  try {
    const clean = sanitizeSnapshot(snap);
    if (clean) localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(clean));
  } catch {
    // ignore quota errors
  }
}

export function loadEvMode() {
  try {
    const val = localStorage.getItem(EV_MODE_KEY);
    return val === 'STRICT_5' ? 'STRICT_5' : 'TIERED';
  } catch {
    return 'TIERED';
  }
}

export function saveEvMode(mode) {
  try {
    localStorage.setItem(EV_MODE_KEY, mode === 'STRICT_5' ? 'STRICT_5' : 'TIERED');
  } catch {
    // ignore
  }
}

export function loadNotificationLog() {
  try {
    // Purge legacy v1 cache that may have stored pre-fix standby alerts
    localStorage.removeItem('the_highest_notif_log_v1');
    localStorage.removeItem('the_highest_snapshot_v1');
    const raw = localStorage.getItem(NOTIF_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return (Array.isArray(parsed) ? parsed : [])
      .filter((n) => !String(n?.matchId || '').startsWith('sys_'))
      .slice(0, 40);
  } catch {
    return [];
  }
}

export function saveNotificationLog(items) {
  try {
    localStorage.setItem(NOTIF_LOG_KEY, JSON.stringify((items || []).slice(0, 40)));
  } catch {
    // ignore
  }
}
