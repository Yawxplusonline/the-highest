/**
 * THE HIGHEST — Real-Time Autonomous Notification Engine
 * Fires Native Desktop Push + Clickable In-App Toast + Web Audio Chime + Bell Log + Tab Title Flash for:
 *  - 4/4 SMART CASH Steam Trigger
 *  - New SUPREME LOCK / DAILY_LOCK play
 *  - Match Kickoff (SCHEDULED -> LIVE)
 *  - Live Goal / Score Change
 *  - Odds move >= 0.08
 *  - Official FT Settlement
 *  - 00:00 Midnight Rollover
 */

const DEFAULT_TITLE = 'THE HIGHEST — Autonomous 21E × 5E Tips Mission Machine';
let titleFlashTimer = null;

export function playAlertChime(type = 'default') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (type === 'smartcash') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(880, now + 0.09);
      osc.frequency.setValueAtTime(1100, now + 0.18);
    } else if (type === 'goal') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(783.99, now + 0.12);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.setValueAtTime(740, now + 0.1);
    }

    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
    osc.start(now);
    osc.stop(now + 0.34);
  } catch {
    // Autoplay policy may block until user interaction
  }
}

export function flashDocumentTitle(headline) {
  if (typeof document === 'undefined') return;
  if (titleFlashTimer) clearInterval(titleFlashTimer);
  let toggle = true;
  let ticks = 0;
  titleFlashTimer = setInterval(() => {
    document.title = toggle ? `⚡ ${headline}` : DEFAULT_TITLE;
    toggle = !toggle;
    ticks += 1;
    if (ticks >= 10 || !document.hidden) {
      clearInterval(titleFlashTimer);
      document.title = DEFAULT_TITLE;
    }
  }, 1100);
}

export function dispatchDesktopNotification(title, body) {
  try {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  } catch {
    // ignore
  }
}

export function detectSnapshotEvents(prevSnap, nextSnap, evMode = 'TIERED') {
  const events = [];
  if (!nextSnap || (nextSnap.telemetryMode !== 'FOOTBALL_COM_PRIMARY' && nextSnap.telemetryMode !== 'LIVE_ESPN')) {
    return events;
  }

  const isRealMatchId = (id) => Boolean(id) && !String(id).startsWith('sys_');
  const nowIso = new Date().toISOString();
  const makeEvent = (icon, kind, title, body, matchId = null) => ({
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ts: nowIso,
    icon,
    kind,
    title,
    body,
    matchId,
  });

  const nextIntel = nextSnap.intelligence?.[evMode] || nextSnap.intelligence?.TIERED;
  const realMatches = (nextSnap.matches || []).filter((m) => isRealMatchId(m.id));

  if (!prevSnap) {
    const scList = (nextIntel?.smartCashAlerts || []).filter((x) => isRealMatchId(x.matchId));
    const betList = (nextIntel?.betNow || []).filter((x) => isRealMatchId(x.matchId));
    const liveList = realMatches.filter((m) => m.status === 'LIVE');

    if (scList.length > 0) {
      events.push(
        makeEvent(
          '⚡',
          'smartcash',
          `SMART CASH 4/4 (${scList.length})`,
          `${scList[0].homeTeam} vs ${scList[0].awayTeam} hit 4/4 syndicate steam.`,
          scList[0].matchId
        )
      );
    }
    if (betList.length > 0) {
      events.push(
        makeEvent(
          '🔒',
          'lock',
          `${betList.length} GREEN-LIGHT PLAYS ACTIVE`,
          `Top EV: ${betList[0].homeTeam} vs ${betList[0].awayTeam} (${betList[0].market} @ ${betList[0].odd})`,
          betList[0].matchId
        )
      );
    }
    if (liveList.length > 0) {
      const m = liveList[0];
      events.push(
        makeEvent(
          '🔴',
          'kickoff',
          `LIVE NOW: ${m.homeTeam} ${m.homeScore}-${m.awayScore} ${m.awayTeam}`,
          `${m.leagueShort} · ${m.clock || `${m.minute}'`} · ${m.coreTip.market} @ ${m.coreTip.pickOdd}`,
          m.id
        )
      );
    } else if (events.length === 0 && realMatches.length > 0) {
      const top = realMatches[0];
      events.push(
        makeEvent(
          '📡',
          'slate',
          `FOOTBALL.COM LIVE SLATE (${realMatches.length} REAL GAMES)`,
          `Top Radar: ${top.homeTeam} vs ${top.awayTeam} (${top.leagueShort} · ${top.kickoffLabel})`,
          top.id
        )
      );
    }
    return events;
  }

  // 1. Midnight 00:00 UTC Rollover
  if (prevSnap.todayIso && nextSnap.todayIso && prevSnap.todayIso !== nextSnap.todayIso) {
    events.push(
      makeEvent('📅', 'rollover', '00:00 UTC MATCHDAY ROLLOVER', `New real slate loaded for ${nextSnap.todayIso}.`)
    );
  }

  const prevIntel = prevSnap.intelligence?.[evMode] || prevSnap.intelligence?.TIERED;
  const prevScIds = new Set((prevIntel?.smartCashAlerts || []).map((x) => x.matchId));
  for (const sc of (nextIntel?.smartCashAlerts || []).filter((x) => isRealMatchId(x.matchId))) {
    if (!prevScIds.has(sc.matchId)) {
      events.push(
        makeEvent(
          '⚡',
          'smartcash',
          `4/4 SMART CASH: ${sc.homeTeam} vs ${sc.awayTeam}`,
          `${sc.market} @ ${sc.pickOdd} (EV +${sc.evPct}%, plunge ${sc.velocity20mPct}%)`,
          sc.matchId
        )
      );
    }
  }

  const prevMap = new Map((prevSnap.matches || []).filter((m) => isRealMatchId(m.id)).map((m) => [m.id, m]));
  for (const m of realMatches) {
    const old = prevMap.get(m.id);
    if (!old) {
      if (m.tier === 'SUPREME LOCK' || m.amg?.shieldTier === 'DAILY_LOCK') {
        events.push(
          makeEvent(
            '🔒',
            'lock',
            `NEW DAILY LOCK: ${m.homeTeam} vs ${m.awayTeam}`,
            `${m.coreTip.market} @ ${m.coreTip.pickOdd} · EV +${m.coreTip.evPct}%`,
            m.id
          )
        );
      } else {
        events.push(
          makeEvent(
            '🆕',
            'slate',
            `NEW REAL FIXTURE: ${m.homeTeam} vs ${m.awayTeam}`,
            `${m.leagueShort} · ${m.kickoffLabel} · ${m.coreTip.market} @ ${m.coreTip.pickOdd}`,
            m.id
          )
        );
      }
      continue;
    }

    if (old.status === 'SCHEDULED' && m.status === 'LIVE') {
      events.push(
        makeEvent('🔴', 'kickoff', `KICKOFF: ${m.homeTeam} vs ${m.awayTeam}`, `${m.leagueName} is now LIVE.`, m.id)
      );
    }

    if (
      m.status === 'LIVE' &&
      old.homeScore != null &&
      m.homeScore != null &&
      (old.homeScore !== m.homeScore || old.awayScore !== m.awayScore)
    ) {
      events.push(
        makeEvent(
          '⚽',
          'goal',
          `GOAL! ${m.homeTeam} ${m.homeScore}-${m.awayScore} ${m.awayTeam}`,
          `${m.clock || `${m.minute}'`} · ${m.leagueShort}`,
          m.id
        )
      );
    }

    if (old.status !== 'FT' && m.status === 'FT') {
      events.push(
        makeEvent(
          '🏁',
          'ft',
          `FULL TIME: ${m.homeTeam} ${m.homeScore}-${m.awayScore} ${m.awayTeam}`,
          `Official FT score logged for autonomous ledger grading.`,
          m.id
        )
      );
    }

    const oddDiff = Math.abs((m.coreTip?.pickOdd || 0) - (old.coreTip?.pickOdd || 0));
    if (oddDiff >= 0.08) {
      events.push(
        makeEvent(
          '📉',
          'odds',
          `LINE MOVE: ${m.homeTeam} vs ${m.awayTeam}`,
          `${m.coreTip.market} moved ${old.coreTip.pickOdd} → ${m.coreTip.pickOdd}`,
          m.id
        )
      );
    }
  }

  // Detect newly settled WON / LOST games moved into Win / Loss History
  const prevSettledKeys = new Set(
    (prevSnap.ledger?.entries || [])
      .filter((e) => e.status === 'WON' || e.status === 'LOST')
      .map((e) => e.key)
  );
  for (const e of nextSnap.ledger?.entries || []) {
    if ((e.status === 'WON' || e.status === 'LOST') && !prevSettledKeys.has(e.key)) {
      events.push(
        makeEvent(
          e.status === 'WON' ? '✅' : '❌',
          'ft',
          `${e.status}: ${e.homeTeam} ${e.finalScore || ''} ${e.awayTeam}`,
          `${e.market} (${e.unitProfit > 0 ? '+' : ''}${e.unitProfit}u) moved to Win / Loss History (${e.dateIso}).`
        )
      );
    }
  }

  return events.slice(0, 5);
}
