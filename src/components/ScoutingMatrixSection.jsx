import React, { useState, useMemo } from 'react';
import { Globe2 } from 'lucide-react';
import { TEAM_PROFILES } from '../../shared/teamProfiles.js';

const REGIONS = [
  'All Clubs',
  'Europe Elite',
  'Step-Down Goal',
  '2H > 1H Anchor',
  'Africa CAF',
  'South America CONMEBOL',
  'Asia AFC',
  'System Active Slate',
];

export default function ScoutingMatrixSection() {
  const [activeRegion, setActiveRegion] = useState('All Clubs');

  const filtered = useMemo(() => {
    if (activeRegion === 'All Clubs') return TEAM_PROFILES;
    return TEAM_PROFILES.filter((p) => p.region === activeRegion);
  }, [activeRegion]);

  return (
    <section className="th-glass-panel th-panel-indigo p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Globe2 className="h-4 w-4 text-indigo-400" />
            <h2 className="text-base font-extrabold text-white">
              MASTER DOMESTIC vs. INTERNATIONAL SCOUTING MATRIX ({TEAM_PROFILES.length} CLUBS)
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Zero-input tactical atlas integrated directly into Engines E4, E11, E12, E13 &amp; E18. System window: 1.20–1.28 (DC 1X/X2 1.21–1.26 · 2H O0.5 @ 1.28).
          </p>
        </div>

        {/* Zero-input pill filters */}
        <div className="flex flex-wrap gap-1.5">
          {REGIONS.map((region) => (
            <button
              key={region}
              type="button"
              onClick={() => setActiveRegion(region)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                activeRegion === region
                  ? 'bg-indigo-500/25 text-indigo-200 border border-indigo-400/50'
                  : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
              }`}
            >
              {region}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((club) => (
          <div key={`${club.club}_${club.country}`} className="rounded-xl border border-slate-800 bg-[#0f1726] p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="font-extrabold text-white">
                {club.club} <span className="font-mono text-[11px] text-slate-400">({club.country})</span>
              </div>
              <span className="rounded bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-300 border border-indigo-500/25">
                {club.role}
              </span>
            </div>

            <div className="mt-2 space-y-1.5 text-[11px] text-slate-300">
              <p><strong className="text-emerald-400">Dom +:</strong> {club.domesticStrength}</p>
              <p><strong className="text-rose-400">Dom -:</strong> {club.domesticWeakness}</p>
              <p><strong className="text-cyan-400">Intl +:</strong> {club.intlStrength}</p>
              <p><strong className="text-amber-400">Intl -:</strong> {club.intlWeakness}</p>
            </div>

            <div className="mt-2.5 rounded-lg bg-slate-950/80 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300 border border-slate-800">
              Action: {club.bestAction}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
