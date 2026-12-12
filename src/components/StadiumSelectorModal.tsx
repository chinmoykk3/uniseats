import React, { useMemo, useState } from 'react';
import { Building2, MapPin, Search, Users, X } from 'lucide-react';
import { IndiaRegion, RoofStyle, StadiumProfile } from '../types/stadium';

interface StadiumSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  stadiums: StadiumProfile[];
  activeStadiumId: string;
  onSelectStadium: (stadium: StadiumProfile) => void;
}

const REGIONS: ('All' | IndiaRegion)[] = [
  'All',
  'North',
  'West',
  'South',
  'East',
  'Central',
  'North-East',
];

const ROOF_LABELS: Record<RoofStyle, string> = {
  'led-ring': 'Continuous LED Ring',
  'scalloped-petals': 'Scalloped Petal Roof',
  'cantilever-canopy': 'Cantilever Wing Canopy',
  'cantilever-towers': 'Canopy + Floodlight Towers',
  'solar-canopy': 'Solar Canopy + Towers',
  'open-air-towers': 'Open-Air + 4 Towers',
  'asymmetric-towers': 'Multi-Tier + Towers',
  'mountain-pavilion': 'Heritage Pavilion + Towers',
};

export const StadiumSelectorModal: React.FC<StadiumSelectorModalProps> = ({
  isOpen,
  onClose,
  stadiums,
  activeStadiumId,
  onSelectStadium,
}) => {
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState<'All' | IndiaRegion>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stadiums.filter((s) => {
      if (region !== 'All' && s.region !== region) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.shortName.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.state.toLowerCase().includes(q) ||
        s.homeTeams.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [query, region, stadiums]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#090d16] text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <div className="font-mono-tech text-[11px] font-bold tracking-widest text-amber-400 uppercase">
              UniSeats India · {stadiums.length} Venues
            </div>
            <h2 className="mt-0.5 text-lg font-extrabold tracking-tight">
              Select an Indian Cricket Stadium
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-white/10 p-2 text-slate-400 transition hover:border-white/30 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search & Region Filter Bar */}
        <div className="flex flex-col gap-3 border-b border-white/10 bg-black/30 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search city, stadium, or team (e.g. Mumbai, CSK)..."
              className="w-full rounded-xl border border-white/15 bg-white/5 py-2 pr-3 pl-9 text-xs text-white placeholder-slate-400 focus:border-amber-400/60 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {REGIONS.map((r) => (
              <button
                key={r}
                onClick={() => setRegion(r)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                  region === r
                    ? 'bg-amber-400 text-slate-950'
                    : 'border border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {/* Grid of 24 Stadiums */}
        <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((stadium) => {
            const isActive = stadium.id === activeStadiumId;
            return (
              <button
                key={stadium.id}
                onClick={() => {
                  onSelectStadium(stadium);
                  onClose();
                }}
                className={`group flex flex-col justify-between rounded-xl border p-4 text-left transition ${
                  isActive
                    ? 'border-amber-400 bg-amber-400/10 shadow-lg shadow-amber-500/10'
                    : 'border-white/10 bg-white/[0.03] hover:border-white/30 hover:bg-white/[0.06]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: stadium.accentColor }}
                      />
                      <span className="font-mono-tech text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                        {stadium.region} · Est. {stadium.established}
                      </span>
                    </div>
                    {isActive && (
                      <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                        ACTIVE
                      </span>
                    )}
                  </div>

                  <h3 className="mt-2 text-sm font-bold text-white group-hover:text-amber-300">
                    {stadium.name}
                  </h3>

                  <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-300">
                    <MapPin className="h-3 w-3 text-teal-400" />
                    <span>
                      {stadium.city}, {stadium.state}
                    </span>
                  </div>

                  <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                    {stadium.tagline}
                  </p>
                </div>

                <div className="mt-3.5 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px] text-slate-300">
                  <span className="flex items-center gap-1 font-mono-tech font-semibold">
                    <Users className="h-3 w-3 text-slate-400" />
                    {stadium.capacity.toLocaleString('en-IN')}
                  </span>
                  <span className="flex items-center gap-1 text-[10px] text-slate-400">
                    <Building2 className="h-3 w-3" />
                    {ROOF_LABELS[stadium.roofStyle]}
                  </span>
                </div>
              </button>
            );
          })}

          {filtered.length === 0 && (
            <div className="col-span-full py-12 text-center text-sm text-slate-400">
              No stadiums matched "{query}". Try another city or team name.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
