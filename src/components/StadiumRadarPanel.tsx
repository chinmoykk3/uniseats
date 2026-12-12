import React, { useMemo, useState } from 'react';
import { BarChart3, ChevronDown, ChevronUp, Compass, MapPin } from 'lucide-react';
import { formatINR } from '../data/stadiumData';
import { SectionConfig, StadiumProfile, TierType } from '../types/stadium';

interface StadiumRadarPanelProps {
  stadium: StadiumProfile;
  sections: SectionConfig[];
  activeSection: SectionConfig | null;
  hoveredSection: SectionConfig | null;
  onSelectSection: (section: SectionConfig) => void;
  onHoverSection: (section: SectionConfig | null) => void;
}

function describeAnnularSector(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startAngle: number,
  endAngle: number,
): string {
  const x1 = cx + Math.sin(startAngle) * rOuter;
  const y1 = cy + Math.cos(startAngle) * rOuter;
  const x2 = cx + Math.sin(endAngle) * rOuter;
  const y2 = cy + Math.cos(endAngle) * rOuter;

  const x3 = cx + Math.sin(endAngle) * rInner;
  const y3 = cy + Math.cos(endAngle) * rInner;
  const x4 = cx + Math.sin(startAngle) * rInner;
  const y4 = cy + Math.cos(startAngle) * rInner;

  const largeArc = Math.abs(endAngle - startAngle) > Math.PI ? 1 : 0;
  // Clockwise vs counter-clockwise in screen space with sin(θ), cos(θ):
  // Increasing θ moves South -> East -> North -> West (counter-clockwise on screen -> sweep = 0)
  return [
    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 0 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 1 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export const StadiumRadarPanel: React.FC<StadiumRadarPanelProps> = ({
  stadium,
  sections,
  activeSection,
  hoveredSection,
  onSelectSection,
  onHoverSection,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [tab, setTab] = useState<'radar' | 'compare'>('radar');
  const [tierFilter, setTierFilter] = useState<'All' | TierType>('All');

  const sortedSections = useMemo(() => {
    const filtered =
      tierFilter === 'All' ? sections : sections.filter((s) => s.tier === tierFilter);
    return [...filtered].sort((a, b) => a.basePriceINR - b.basePriceINR);
  }, [sections, tierFilter]);

  const cx = 110;
  const cy = 110;

  return (
    <aside className="pointer-events-auto fixed top-20 right-5 z-20 hidden w-64 overflow-hidden rounded-2xl border border-white/15 bg-[#090d16]/85 text-white shadow-2xl backdrop-blur-md md:block sm:right-7">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Compass className="h-3.5 w-3.5 text-amber-400" />
          <span className="font-mono-tech text-[11px] font-bold tracking-wider text-slate-200 uppercase">
            Bowl Radar
          </span>
        </div>

        <div className="flex items-center gap-1">
          {!isCollapsed && (
            <div className="flex rounded-lg border border-white/10 bg-black/40 p-0.5 text-[10px]">
              <button
                onClick={() => setTab('radar')}
                className={`rounded-md px-2 py-0.5 font-semibold transition ${
                  tab === 'radar' ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                Map
              </button>
              <button
                onClick={() => setTab('compare')}
                className={`flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold transition ${
                  tab === 'compare' ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                <BarChart3 className="h-2.5 w-2.5" />
                Compare
              </button>
            </div>
          )}
          <button
            onClick={() => setIsCollapsed((v) => !v)}
            className="rounded-md p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
            title={isCollapsed ? 'Expand radar' : 'Collapse radar'}
          >
            {isCollapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {!isCollapsed && tab === 'radar' && (
        <div className="p-3">
          <svg viewBox="0 0 220 220" className="mx-auto h-48 w-48 select-none">
            {/* Outfield & Pitch */}
            <circle cx={cx} cy={cy} r={42} fill="#1f4d24" stroke="rgba(255,255,255,0.22)" strokeWidth={1} />
            <circle cx={cx} cy={cy} r={20} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth={0.8} strokeDasharray="3 2" />
            <rect x={cx - 3.5} y={cy - 13} width={7} height={26} rx={1} fill="#d7c494" />

            {/* Compass Labels */}
            <text x={cx} y={11} textAnchor="middle" fill="#64748b" fontSize="8" fontWeight="700">
              NORTH
            </text>
            <text x={cx} y={216} textAnchor="middle" fill="#64748b" fontSize="8" fontWeight="700">
              PAVILION
            </text>

            {/* Interactive Stand Wedges */}
            {sections.map((sec) => {
              const isSelected = activeSection?.id === sec.id;
              const isHovered = hoveredSection?.id === sec.id;
              const rIn = sec.tier === 'Lower' ? 47 : sec.tier === 'Upper' ? 68 : 89;
              const rOut = sec.tier === 'Lower' ? 65 : sec.tier === 'Upper' ? 86 : 99;
              const path = describeAnnularSector(cx, cy, rIn, rOut, sec.startAngle, sec.endAngle);

              let fill = stadium.seatColorOverview;
              if (sec.tier === 'Pavilion') fill = '#0284c7';
              if (isHovered) fill = '#fde047';
              if (isSelected) fill = '#f59e0b';

              return (
                <path
                  key={sec.id}
                  d={path}
                  fill={fill}
                  fillOpacity={isSelected || isHovered ? 0.95 : 0.72}
                  stroke={isSelected ? '#ffffff' : 'rgba(15,23,42,0.9)'}
                  strokeWidth={isSelected ? 1.5 : 0.9}
                  className="cursor-pointer transition-opacity duration-150 hover:opacity-100"
                  onMouseEnter={() => onHoverSection(sec)}
                  onMouseLeave={() => onHoverSection(null)}
                  onClick={() => onSelectSection(sec)}
                >
                  <title>{`${sec.code} · ${sec.standName} (${formatINR(sec.basePriceINR)})`}</title>
                </path>
              );
            })}
          </svg>

          {/* Active / Hovered Mini Summary */}
          <div className="mt-1 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-[11px]">
            {hoveredSection || activeSection ? (
              (() => {
                const target = hoveredSection ?? activeSection!;
                return (
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-bold text-white">
                        {target.code} · {target.standName}
                      </div>
                      <div className="truncate text-[10px] text-slate-400">
                        {target.tier} · Gate {target.gateNumber} · {target.availableCount} left
                      </div>
                    </div>
                    <span className="font-mono-tech shrink-0 font-bold text-amber-300">
                      {formatINR(target.basePriceINR)}
                    </span>
                  </div>
                );
              })()
            ) : (
              <div className="text-center text-[10px] text-slate-400">
                Tap any ring wedge to fly to that stand
              </div>
            )}
          </div>
        </div>
      )}

      {!isCollapsed && tab === 'compare' && (
        <div className="flex flex-col p-3">
          {/* Tier Filter Pills */}
          <div className="mb-2.5 flex gap-1">
            {(['All', 'Lower', 'Upper', 'Pavilion'] as const).map((tier) => (
              <button
                key={tier}
                onClick={() => setTierFilter(tier)}
                className={`flex-1 rounded-md py-1 text-[10px] font-semibold transition ${
                  tierFilter === tier
                    ? 'bg-white text-slate-950'
                    : 'bg-white/5 text-slate-400 hover:text-white'
                }`}
              >
                {tier}
              </button>
            ))}
          </div>

          {/* Stand Comparison List */}
          <div className="flex max-h-60 flex-col gap-1.5 overflow-y-auto pr-1">
            {sortedSections.map((sec) => {
              const isCurrent = activeSection?.id === sec.id;
              return (
                <button
                  key={sec.id}
                  onClick={() => onSelectSection(sec)}
                  onMouseEnter={() => onHoverSection(sec)}
                  onMouseLeave={() => onHoverSection(null)}
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-2 text-left transition ${
                    isCurrent
                      ? 'border-amber-400 bg-amber-400/15'
                      : 'border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.07]'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-tech text-[11px] font-bold text-teal-300">
                        {sec.code}
                      </span>
                      <span className="truncate text-[11px] font-semibold text-white">
                        {sec.standName}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-400">
                      <span>{sec.sightline}</span>
                      <span>·</span>
                      <span className="flex items-center gap-0.5">
                        <MapPin className="h-2.5 w-2.5" />G{sec.gateNumber}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono-tech text-[11px] font-bold text-amber-300">
                      {formatINR(sec.basePriceINR)}
                    </div>
                    <div className="text-[9px] text-slate-400">{sec.availableCount} free</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
};
