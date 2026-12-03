import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  Crown,
  Bell,
  Activity,
  ShieldCheck,
  Zap,
  Layers,
  Radar,
  Globe2,
  BookOpenCheck,
  Radio,
  X,
  Server,
  Volume2,
  VolumeX,
  Clock,
  CheckCircle2,
  CloudSun,
  Newspaper,
  Cpu,
  Trophy,
} from 'lucide-react';
import { subscribeTelemetry } from './utils/transport.js';
import {
  loadCachedSnapshot,
  saveCachedSnapshot,
  loadEvMode,
  saveEvMode,
  loadNotificationLog,
  saveNotificationLog,
} from './utils/storage.js';
import {
  detectSnapshotEvents,
  playAlertChime,
  flashDocumentTitle,
  dispatchDesktopNotification,
} from './utils/notifications.js';
import BetNowSection from './components/BetNowSection.jsx';
import SmartCashSection from './components/SmartCashSection.jsx';
import GreenLightSniperPanel from './components/GreenLightSniperPanel.jsx';
import MatchCard from './components/MatchCard.jsx';
import StrategyTerminals from './components/StrategyTerminals.jsx';
import AmgScannersSection from './components/AmgScannersSection.jsx';
import ScoutingMatrixSection from './components/ScoutingMatrixSection.jsx';
import HistoryLedgerSection from './components/HistoryLedgerSection.jsx';
import AuditModal from './components/AuditModal.jsx';
import FeedHealthDrawer from './components/FeedHealthDrawer.jsx';

function formatRolloverCountdown() {
  const now = new Date();
  const nextUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((nextUtc - now.getTime()) / 1000));
  const hh = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const mm = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const ss = String(diffSec % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export default function App() {
  const [snapshot, setSnapshot] = useState(() => loadCachedSnapshot());
  const [transportStatus, setTransportStatus] = useState('CONNECTING');
  const [lastHeartbeat, setLastHeartbeat] = useState(null);
  const [evMode, setEvMode] = useState(() => loadEvMode());
  const [activeTab, setActiveTab] = useState('mission');
  const [leagueFilter, setLeagueFilter] = useState('ALL');
  const [inspectedMatchId, setInspectedMatchId] = useState(null);
  const [notifications, setNotifications] = useState(() => loadNotificationLog());
  const [unreadCount, setUnreadCount] = useState(0);
  const [bellOpen, setBellOpen] = useState(false);
  const [healthOpen, setHealthOpen] = useState(false);
  const [soundArmed, setSoundArmed] = useState(true);
  const [rolloverCountdown, setRolloverCountdown] = useState(() => formatRolloverCountdown());
  const [activeToasts, setActiveToasts] = useState([]);

  const prevSnapRef = useRef(null);
  const evModeRef = useRef(evMode);
  evModeRef.current = evMode;
  const soundArmedRef = useRef(soundArmed);
  soundArmedRef.current = soundArmed;

  useEffect(() => {
    const t = setInterval(() => setRolloverCountdown(formatRolloverCountdown()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeTelemetry({
      onStatus: setTransportStatus,
      onHeartbeat: setLastHeartbeat,
      onSnapshot: (nextSnap) => {
        saveCachedSnapshot(nextSnap);
        setSnapshot(nextSnap);

        const newEvents = detectSnapshotEvents(prevSnapRef.current, nextSnap, evModeRef.current);
        prevSnapRef.current = nextSnap;

        if (newEvents.length > 0) {
          setNotifications((prev) => {
            const merged = [...newEvents, ...prev].slice(0, 40);
            saveNotificationLog(merged);
            return merged;
          });
          setUnreadCount((c) => c + newEvents.length);
          setActiveToasts((prev) => [...newEvents, ...prev].slice(0, 3));

          const top = newEvents[0];
          if (soundArmedRef.current) playAlertChime(top.kind);
          flashDocumentTitle(top.title);
          dispatchDesktopNotification(top.title, top.body);

          setTimeout(() => {
            setActiveToasts((prev) => prev.filter((t) => !newEvents.some((n) => n.id === t.id)));
          }, 7000);
        }
      },
    });
    return unsubscribe;
  }, []);

  const handleChangeEvMode = (mode) => {
    setEvMode(mode);
    saveEvMode(mode);
  };

  const intel = snapshot?.intelligence?.[evMode] || snapshot?.intelligence?.TIERED || {};
  const matches = snapshot?.matches || [];
  const betNowCount = intel.betNow?.length || 0;
  const smartCashCount = intel.smartCashAlerts?.length || 0;
  const feedValues = Object.values(snapshot?.feedHealth || {});
  const onlineFeeds = feedValues.filter((f) => f.status === 'ONLINE' || f.status === 'READY').length;
  const totalFeeds = Math.max(1, feedValues.length || 10);
  const totalStandingsClubs = snapshot?.standings?.totalClubs || 0;
  const fcOnline = snapshot?.feedHealth?.footballComPrimary?.status === 'ONLINE';
  const espnOnline = snapshot?.feedHealth?.espnScoreboards?.status === 'ONLINE' || snapshot?.feedHealth?.espnScoreboards?.status === 'READY';
  const openMeteoOnline = snapshot?.feedHealth?.openMeteoWeather?.status === 'ONLINE';
  const googleRssOnline = snapshot?.feedHealth?.googleNewsRss?.status === 'ONLINE';

  const tabs = useMemo(
    () => [
      { id: 'mission', label: 'Mission Control', icon: Zap, badge: betNowCount > 0 ? `${betNowCount}` : null },
      { id: 'feed', label: 'Core 21E × 5E Feed', icon: Layers, badge: `${matches.length}` },
      { id: 'terminals', label: '4 Strategy Terminals', icon: Activity, badge: null },
      { id: 'scanners', label: 'AMG Scanners', icon: Radar, badge: null },
      { id: 'scouting', label: '87-Club Matrix', icon: Globe2, badge: null },
      {
        id: 'ledger',
        label: 'Win / Loss History',
        icon: BookOpenCheck,
        badge:
          snapshot?.ledger?.settledCount > 0
            ? `${snapshot.ledger.wonCount}W-${snapshot.ledger.lostCount}L`
            : snapshot?.ledger?.totalLogged
              ? `${snapshot.ledger.totalLogged}`
              : null,
      },
    ],
    [betNowCount, matches.length, snapshot?.ledger?.settledCount, snapshot?.ledger?.wonCount, snapshot?.ledger?.lostCount, snapshot?.ledger?.totalLogged]
  );

  const inspectedMatch = useMemo(
    () => matches.find((m) => m.id === inspectedMatchId) || null,
    [matches, inspectedMatchId]
  );

  const uniqueLeagues = useMemo(() => {
    const map = new Map();
    for (const m of matches) {
      if (!map.has(m.leagueId)) {
        map.set(m.leagueId, { id: m.leagueId, label: `${m.leagueFlag} ${m.leagueShort}` });
      }
    }
    return Array.from(map.values());
  }, [matches]);

  const filteredFeedMatches = useMemo(() => {
    if (leagueFilter === 'ALL') return matches;
    if (leagueFilter === 'AMG_CORE') return matches.filter((m) => m.isAmgCore);
    return matches.filter((m) => m.leagueId === leagueFilter);
  }, [matches, leagueFilter]);

  return (
    <div className="min-h-screen text-slate-100">
      {/* Top Executive Header (100% Autonomous — Zero Inputs) */}
      <header className="th-header sticky top-0 z-40">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
          {/* Row 1: Brand Identity + Compact Telemetry Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3.5">
              <div className="th-brand-crest flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                <Crown className="h-5 w-5 text-slate-950" strokeWidth={2.4} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-xl font-bold tracking-tight text-white">
                    THE HIGHEST
                  </h1>
                  <span className="rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
                    21E × 5E UNIFIED
                  </span>
                  <span className="hidden md:inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-900/90 px-2.5 py-0.5 font-mono text-[11px] font-medium text-slate-300">
                    <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" /> 100% AUTONOMOUS · ZERO INPUTS
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-400">
                    <Radio className="h-3.5 w-3.5 animate-pulse" /> {transportStatus}
                  </span>
                  <span className="text-slate-600">•</span>
                  <span className="text-slate-300">{snapshot?.todayIso || 'Syncing...'}</span>
                  <span className="text-slate-600">•</span>
                  <span className="text-cyan-300 font-semibold">00:00 UTC in {rolloverCountdown}</span>
                  {lastHeartbeat && (
                    <>
                      <span className="hidden sm:inline text-slate-600">•</span>
                      <span className="hidden sm:inline text-slate-400">
                        HB {new Date(lastHeartbeat).toLocaleTimeString()}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Action Cluster */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setHealthOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 font-mono text-xs font-bold text-cyan-200 hover:bg-cyan-500/20 hover:border-cyan-400/50 transition cursor-pointer"
                title="Inspect Live Feed Health & Persistence Telemetry"
              >
                <Server className="h-3.5 w-3.5 text-cyan-300" />
                <span>Feeds</span>
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-300">
                  {onlineFeeds}/{totalFeeds}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !soundArmed;
                  setSoundArmed(next);
                  if (next) playAlertChime('default');
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                  soundArmed
                    ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/20'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
                title={soundArmed ? 'Alert Audio Armed (click to mute)' : 'Alert Audio Muted (click to arm)'}
              >
                {soundArmed ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                <span className="hidden sm:inline">{soundArmed ? 'Audio On' : 'Muted'}</span>
              </button>

              {/* Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setBellOpen((o) => !o);
                    setUnreadCount(0);
                  }}
                  className="relative rounded-xl border border-slate-700/80 bg-slate-900/90 p-2.5 text-slate-200 hover:border-slate-600 hover:text-white transition cursor-pointer"
                  title="Live Notification Engine Log"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 font-mono text-[10px] font-black text-slate-950">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {bellOpen && (
                  <div className="th-glass-panel absolute right-0 mt-2.5 w-84 p-3.5 shadow-2xl">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                      <span className="font-display text-xs font-bold tracking-wide text-white">LIVE ALERT LOG</span>
                      <button
                        type="button"
                        onClick={() => setBellOpen(false)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-2.5 max-h-72 space-y-2 overflow-y-auto pr-1">
                      {notifications.length === 0 ? (
                        <p className="py-5 text-center text-xs text-slate-400">No alerts fired yet.</p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (n.matchId) setInspectedMatchId(n.matchId);
                              setBellOpen(false);
                            }}
                            className="w-full rounded-xl border border-slate-800 bg-slate-900/80 p-2.5 text-left hover:border-cyan-500/40 transition"
                          >
                            <div className="flex items-center justify-between text-xs font-bold text-white">
                              <span>{n.icon} {n.title}</span>
                              <span className="font-mono text-[10px] text-slate-400">
                                {new Date(n.ts).toLocaleTimeString()}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-300">{n.body}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Row 2: Full-Visibility Wrap-Friendly Navigation Dock (ZERO horizontal cutoff) */}
          <nav className="flex flex-wrap items-center gap-2 border-t border-slate-800/80 py-2.5">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`th-nav-btn ${isActive ? 'th-nav-btn-active' : ''}`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                        isActive
                          ? 'bg-emerald-400/20 text-emerald-200'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Row 3: Live Football.com Primary + 5-Signal Telemetry Status Strip */}
        <div className="th-telemetry-bar">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-2 px-4 py-2 sm:px-6">
            <button
              type="button"
              onClick={() => setHealthOpen(true)}
              className="th-telemetry-pill border-emerald-400/50 bg-emerald-500/15 text-emerald-200 cursor-pointer"
            >
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              <span>FOOTBALL.COM: {fcOnline ? 'PRIMARY LIVE' : 'SYNCING'}</span>
            </button>

            <button
              type="button"
              onClick={() => setHealthOpen(true)}
              className="th-telemetry-pill border-emerald-400/30 text-emerald-300 cursor-pointer"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span>ESPN LIVE: {espnOnline ? 'ONLINE' : 'SYNCING'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('scanners')}
              className="th-telemetry-pill border-cyan-400/35 text-cyan-200 cursor-pointer"
              title="Open Live Club Standings & PPG Power Matrix"
            >
              <Trophy className="h-3.5 w-3.5 text-cyan-300" />
              <span>STANDINGS: {totalStandingsClubs > 0 ? `${totalStandingsClubs} CLUBS` : 'SYNCING'}</span>
            </button>

            <button
              type="button"
              onClick={() => setHealthOpen(true)}
              className="th-telemetry-pill border-sky-400/35 text-sky-200 cursor-pointer"
            >
              <CloudSun className="h-3.5 w-3.5 text-sky-300" />
              <span>OPEN-METEO {openMeteoOnline ? 'LIVE' : 'SYNCING'}</span>
            </button>

            <button
              type="button"
              onClick={() => setHealthOpen(true)}
              className="th-telemetry-pill border-amber-400/35 text-amber-200 cursor-pointer"
            >
              <Newspaper className="h-3.5 w-3.5 text-amber-300" />
              <span>GOOGLE RSS {googleRssOnline ? 'LIVE' : 'SYNCING'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('mission')}
              className="th-telemetry-pill border-violet-400/35 text-violet-200 cursor-pointer"
            >
              <Cpu className="h-3.5 w-3.5 text-violet-300" />
              <span>DIXON-COLES · EV · KELLY</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto max-w-[1440px] space-y-7 px-4 py-6 sm:px-6">
        {!snapshot ? (
          <div className="th-glass-panel p-14 text-center">
            <Crown className="mx-auto h-11 w-11 animate-pulse text-emerald-400" />
            <h2 className="mt-4 font-display text-xl font-bold text-white">
              Initializing THE HIGHEST Telemetry...
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Syncing 21-Engine Syndicate Audit × AMG 5-Engine Consensus, Shin De-Vigging, Dixon-Coles 8×8, and Live Feeds.
            </p>
          </div>
        ) : (
          <div key={activeTab} className="th-animate-in space-y-7">
            {/* Executive 3-Card Telemetry KPI Ribbon (Always crystal clear at top of Mission Control) */}
            {activeTab === 'mission' && (
              <section className="grid gap-4 sm:grid-cols-3">
                <div className="th-kpi-card">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Bet Now · 6-Gate Pass
                    </span>
                    <span className="rounded-lg bg-emerald-500/15 p-2 text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-2 font-mono text-2xl font-extrabold text-emerald-300">
                    {betNowCount} <span className="text-sm font-semibold text-slate-400">Green-Light</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-300">
                    Mode: <strong className="text-white">{evMode === 'STRICT_5' ? 'Strict +5% EV' : 'Tiered EV (+2%+)'}</strong>
                  </div>
                </div>

                <div className="th-kpi-card">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Smart Cash 4/4 Steam
                    </span>
                    <span className="rounded-lg bg-amber-500/15 p-2 text-amber-300">
                      <Zap className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-2 font-mono text-2xl font-extrabold text-amber-300">
                    {smartCashCount} <span className="text-sm font-semibold text-slate-400">Triggers</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-300">
                    48-Tick Velocity Ring Active (30s)
                  </div>
                </div>

                <div className="th-kpi-card">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Active System Slate
                    </span>
                    <span className="rounded-lg bg-cyan-500/15 p-2 text-cyan-300">
                      <Clock className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-2 font-mono text-2xl font-extrabold text-cyan-300">
                    {matches.length} <span className="text-sm font-semibold text-slate-400">Fixtures</span>
                  </div>
                  <div className="mt-1 font-mono text-xs text-slate-300">
                    {onlineFeeds}/{totalFeeds} Feeds Online · {snapshot.standings?.loadedCount || 0} Tables
                  </div>
                </div>
              </section>
            )}

            {activeTab === 'mission' && (
              <div className="space-y-7">
                <BetNowSection
                  betNow={intel.betNow || []}
                  evMode={evMode}
                  onChangeEvMode={handleChangeEvMode}
                  onInspectMatch={setInspectedMatchId}
                />
                <GreenLightSniperPanel
                  spotlightMatch={intel.spotlightMatch}
                  sniperWatchlist={intel.sniperWatchlist || []}
                  onInspectMatch={setInspectedMatchId}
                />
                <SmartCashSection
                  smartCashBoard={intel.smartCashBoard || []}
                  smartCashAlerts={intel.smartCashAlerts || []}
                  onInspectMatch={setInspectedMatchId}
                />
              </div>
            )}

            {activeTab === 'feed' && (
              <section className="space-y-5">
                <div className="th-glass-panel th-panel-cyan flex flex-wrap items-center justify-between gap-3 p-5">
                  <div>
                    <h2 className="font-display text-lg font-bold text-white">
                      CORE 1X / X2 / DENMARK O1.5 FEED ({filteredFeedMatches.length} SYSTEM FIXTURES)
                    </h2>
                    <p className="mt-1 text-xs text-slate-300">
                      17 Active System Leagues · DFB-Pokal &amp; non-system cups permanently purged at 5 layers.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setLeagueFilter('ALL')}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold border transition cursor-pointer ${
                        leagueFilter === 'ALL'
                          ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50'
                          : 'bg-slate-900/90 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      All ({matches.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setLeagueFilter('AMG_CORE')}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold border transition cursor-pointer ${
                        leagueFilter === 'AMG_CORE'
                          ? 'bg-indigo-500/25 text-indigo-200 border-indigo-400/50'
                          : 'bg-slate-900/90 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      AMG Core 10
                    </button>
                    {uniqueLeagues.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setLeagueFilter(l.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold border transition cursor-pointer ${
                          leagueFilter === l.id
                            ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50'
                            : 'bg-slate-900/90 text-slate-300 border-slate-700 hover:border-slate-500'
                        }`}
                      >
                        {l.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {filteredFeedMatches.map((m) => (
                    <MatchCard key={m.id} match={m} onInspect={(match) => setInspectedMatchId(match.id)} />
                  ))}
                </div>
              </section>
            )}

            {activeTab === 'terminals' && (
              <StrategyTerminals
                slowStartPlays={intel.slowStartPlays || []}
                stepDownPlays={intel.stepDownPlays || []}
                secondHalfPlays={intel.secondHalfPlays || []}
                onInspectMatch={setInspectedMatchId}
              />
            )}

            {activeTab === 'scanners' && (
              <AmgScannersSection
                amgScanners={intel.amgScanners || {}}
                steamForensics={intel.steamForensics || []}
                trapRadar={intel.trapRadar || []}
                standings={snapshot.standings || {}}
                onInspectMatch={setInspectedMatchId}
              />
            )}

            {activeTab === 'scouting' && <ScoutingMatrixSection />}

            {activeTab === 'ledger' && <HistoryLedgerSection ledger={snapshot.ledger || {}} />}
          </div>
        )}
      </main>

      {/* Clickable Live Toast Stack */}
      {activeToasts.length > 0 && (
        <div className="fixed bottom-5 right-5 z-50 flex w-84 flex-col gap-2.5">
          {activeToasts.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                if (t.matchId) setInspectedMatchId(t.matchId);
                setActiveToasts((prev) => prev.filter((x) => x.id !== t.id));
              }}
              className="th-glass-panel border-amber-400/45 p-3.5 text-left hover:border-emerald-400/60 transition"
            >
              <div className="font-display text-xs font-bold text-amber-300">
                {t.icon} {t.title}
              </div>
              <div className="mt-1 text-xs text-slate-200">{t.body}</div>
            </button>
          ))}
        </div>
      )}

      {/* Deep 21E x 5E Syndicate Audit Modal */}
      <AuditModal match={inspectedMatch} onClose={() => setInspectedMatchId(null)} />

      {/* Live Feed Health & Persistence Diagnostics Drawer */}
      <FeedHealthDrawer
        open={healthOpen}
        onClose={() => setHealthOpen(false)}
        feedHealth={snapshot?.feedHealth || {}}
      />
    </div>
  );
}
