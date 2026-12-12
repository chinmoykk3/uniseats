import React from 'react';
import { formatINR } from '../data/stadiumData';
import { ProjectedPin } from '../engine/StadiumSceneController';
import { SectionConfig } from '../types/stadium';

interface SectionPinsOverlayProps {
  pins: ProjectedPin[];
  sections: SectionConfig[];
  hoveredSection: SectionConfig | null;
  onSelectSection: (section: SectionConfig) => void;
  onHoverSection: (section: SectionConfig | null) => void;
}

export const SectionPinsOverlay: React.FC<SectionPinsOverlayProps> = ({
  pins,
  sections,
  hoveredSection,
  onSelectSection,
  onHoverSection,
}) => {
  if (pins.length === 0) return null;

  const sectionMap = new Map(sections.map((s) => [s.id, s]));

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {pins.map((pin) => {
        if (!pin.visible) return null;
        const sec = sectionMap.get(pin.sectionId);
        if (!sec) return null;

        const isHovered = hoveredSection?.id === sec.id;
        const isVip = sec.tier === 'Pavilion';

        return (
          <button
            key={sec.id}
            onClick={() => onSelectSection(sec)}
            onMouseEnter={() => onHoverSection(sec)}
            onMouseLeave={() => onHoverSection(null)}
            style={{
              transform: `translate3d(${pin.x}px, ${pin.y}px, 0) translate(-50%, -50%)`,
            }}
            className={`pointer-events-auto absolute top-0 left-0 flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 transition-colors duration-150 ${
              isHovered
                ? 'z-20 scale-110 border-amber-400 bg-slate-950/95 text-amber-300 shadow-lg shadow-amber-500/20'
                : isVip
                  ? 'border-sky-400/45 bg-slate-950/75 text-sky-300 backdrop-blur-sm hover:border-sky-300'
                  : 'border-white/20 bg-slate-950/70 text-white/90 backdrop-blur-sm hover:border-teal-400/70'
            }`}
          >
            <span className="font-mono-tech text-[10px] font-bold tracking-tight">
              {sec.code}
            </span>
            {isHovered && (
              <span className="hidden text-[10px] font-medium text-slate-200 sm:inline">
                · {formatINR(sec.basePriceINR)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
