import React from 'react';
import { ArrowLeft, Camera, Check, Eye, MapPin, Plus, ShoppingBag, Sparkles } from 'lucide-react';
import { formatINR } from '../data/stadiumData';
import {
  CameraStage,
  CameraViewPreset,
  SeatRecord,
  SectionConfig,
  StadiumProfile,
} from '../types/stadium';

interface BottomBarProps {
  stadium: StadiumProfile;
  stage: CameraStage;
  viewPreset: CameraViewPreset;
  onSelectViewPreset: (preset: CameraViewPreset) => void;
  activeSection: SectionConfig | null;
  hoveredSection: SectionConfig | null;
  hoveredSeat: SeatRecord | null;
  previewSeat: SeatRecord | null;
  selectedSeatIds: Set<number>;
  sections: SectionConfig[];
  onBackToOverview: () => void;
  onBackToSection: () => void;
  onSelectSection: (section: SectionConfig) => void;
  onToggleSeatInCart: (seat: SeatRecord) => void;
  onOpenCart: () => void;
}

export const BottomBar: React.FC<BottomBarProps> = ({
  stadium,
  stage,
  viewPreset,
  onSelectViewPreset,
  activeSection,
  hoveredSection,
  hoveredSeat,
  previewSeat,
  selectedSeatIds,
  sections,
  onBackToOverview,
  onBackToSection,
  onSelectSection,
  onToggleSeatInCart,
  onOpenCart,
}) => {
  // Pick up to 3 standout stands dynamically for any Indian stadium
  const letterStand = sections.find((s) => Boolean(s.lettering));
  const straightLower = sections.find(
    (s) => s.tier === 'Lower' && s.sightline === 'Straight Down the Pitch',
  );
  const vipStand = sections.find((s) => s.tier === 'Pavilion');

  const quickStands = [letterStand, straightLower, vipStand].filter(
    (s, idx, arr): s is SectionConfig =>
      Boolean(s) && arr.findIndex((x) => x?.id === s?.id) === idx,
  );

  if (stage === 'overview') {
    const inspectTarget = hoveredSection;
    return (
      <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col gap-3 px-5 pb-5 sm:flex-row sm:items-end sm:justify-between sm:px-7 sm:pb-6">
        <div className="pointer-events-auto flex flex-col gap-2">
          {inspectTarget ? (
            <div className="rounded-xl border border-white/15 bg-black/75 px-4 py-3 backdrop-blur-md">
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono-tech text-2xl font-extrabold text-teal-300">
                  {inspectTarget.code}
                </span>
                <div>
                  <div className="text-xs font-bold tracking-wide text-white uppercase">
                    {inspectTarget.standName}
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {inspectTarget.tier} Tier · {inspectTarget.availableCount} seats from{' '}
                    <span className="font-semibold text-amber-300">
                      {formatINR(inspectTarget.basePriceINR)}
                    </span>{' '}
                    · {inspectTarget.sightline}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-white/10 bg-black/60 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur-md">
                {stadium.capacity.toLocaleString('en-IN')} cap · Click any stand or pin to zoom
              </span>
              {quickStands.map((sec) => (
                <button
                  key={sec.id}
                  onClick={() => onSelectSection(sec)}
                  className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/65 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md transition hover:border-teal-400/60 hover:text-teal-300"
                >
                  <Sparkles className="h-3 w-3 text-amber-400" />
                  <span>
                    {sec.code} · {sec.lettering ?? sec.standName.split('·')[0].trim()}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          {/* Realistic Camera View Presets */}
          <div className="flex items-center gap-1 rounded-full border border-white/15 bg-black/70 p-1 backdrop-blur-md">
            <Camera className="ml-2 h-3.5 w-3.5 text-amber-400" />
            {(
              [
                ['aerial', 'Aerial'],
                ['broadcast', 'TV Broadcast'],
                ['pitchside', 'Pitch Level'],
              ] as const
            ).map(([preset, label]) => (
              <button
                key={preset}
                onClick={() => onSelectViewPreset(preset)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  viewPreset === preset
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="hidden items-center gap-4 rounded-xl border border-white/10 bg-black/60 px-4 py-2.5 text-[11px] text-slate-300 backdrop-blur-md lg:flex">
            <span className="flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: stadium.seatColorActive }}
              />
              Available
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" />
              Pavilion VIP
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
              Selected
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-slate-700" />
              Occupied
            </span>
          </div>
        </div>
      </footer>
    );
  }

  if (stage === 'section' && activeSection) {
    return (
      <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col gap-3 px-5 pb-5 sm:flex-row sm:items-end sm:justify-between sm:px-7 sm:pb-6">
        <div className="pointer-events-auto flex flex-col items-start gap-2.5">
          <button
            onClick={onBackToOverview}
            className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/70 px-3 py-1.5 text-xs font-semibold text-slate-200 backdrop-blur-md transition hover:border-white/35 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>All sections</span>
          </button>

          <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-black/75 px-4 py-3 backdrop-blur-md">
            <span className="font-mono-tech text-3xl font-extrabold tracking-tight text-white">
              {activeSection.code}
            </span>
            <div className="h-8 w-px bg-white/15" />
            <div>
              <div className="text-xs font-bold tracking-wider text-white uppercase">
                {activeSection.standName} · {activeSection.tier} Tier
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
                <span>
                  {activeSection.availableCount} seats from{' '}
                  <strong className="text-amber-300">
                    {formatINR(activeSection.basePriceINR)}
                  </strong>
                </span>
                <span>·</span>
                <span className="flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-teal-400" />
                  Gate {activeSection.gateNumber}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-3">
          {hoveredSeat ? (
            <div className="flex items-center gap-3 rounded-xl border border-amber-400/40 bg-black/80 px-4 py-2.5 backdrop-blur-md">
              <Eye className="h-4 w-4 text-amber-300" />
              <div className="text-xs">
                <div className="font-bold text-white">
                  Row {hoveredSeat.rowLabel} · Seat {hoveredSeat.seatNumber}
                </div>
                <div className="text-[11px] text-slate-300">
                  {hoveredSeat.status === 'occupied'
                    ? 'Already booked'
                    : `${formatINR(hoveredSeat.priceINR)} — Click to preview seat view`}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-full border border-white/15 bg-black/65 px-4 py-2 text-xs text-slate-200 backdrop-blur-md">
              Click any lit seat to preview pitch sightline
            </div>
          )}

          {selectedSeatIds.size > 0 && (
            <button
              onClick={onOpenCart}
              className="flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:bg-amber-300"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>Checkout ({selectedSeatIds.size})</span>
            </button>
          )}
        </div>
      </footer>
    );
  }

  if (stage === 'seat' && activeSection && previewSeat) {
    const isInCart = selectedSeatIds.has(previewSeat.globalIndex);
    return (
      <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col gap-3 px-5 pb-5 sm:flex-row sm:items-end sm:justify-between sm:px-7 sm:pb-6">
        <div className="pointer-events-auto flex flex-col items-start gap-2.5">
          <div className="flex items-center gap-2">
            <button
              onClick={onBackToSection}
              className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/75 px-3 py-1.5 text-xs font-semibold text-slate-200 backdrop-blur-md transition hover:border-white/35 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Section {activeSection.code}</span>
            </button>
            <button
              onClick={onBackToOverview}
              className="rounded-full border border-white/15 bg-black/65 px-3 py-1.5 text-xs font-medium text-slate-300 backdrop-blur-md transition hover:border-white/35 hover:text-white"
            >
              All sections
            </button>
          </div>

          <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-black/75 px-4 py-3 backdrop-blur-md">
            <span className="font-mono-tech text-3xl font-extrabold tracking-tight text-white">
              {activeSection.code}
            </span>
            <div className="h-8 w-px bg-white/15" />
            <div>
              <div className="font-mono-tech text-xs font-bold tracking-wider text-amber-300 uppercase">
                ROW {previewSeat.rowLabel} · SEAT {previewSeat.seatNumber}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-300">
                {activeSection.standName} · {activeSection.sightline}
              </div>
              {previewSeat.sightlineNote && (
                <div className="mt-0.5 text-[10px] text-teal-300">
                  {previewSeat.sightlineNote}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-3">
          <div className="hidden rounded-xl border border-white/10 bg-black/65 px-3.5 py-2 text-[11px] text-slate-300 backdrop-blur-md sm:block">
            View from Row {previewSeat.rowLabel}, Seat {previewSeat.seatNumber} · Drag to look around
          </div>

          <button
            onClick={() => onToggleSeatInCart(previewSeat)}
            className={`flex items-center gap-2.5 rounded-xl px-5 py-3 text-xs font-extrabold tracking-wide uppercase shadow-xl transition ${
              isInCart
                ? 'border border-emerald-400/50 bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                : 'bg-amber-400 text-slate-950 shadow-amber-500/25 hover:bg-amber-300'
            }`}
          >
            {isInCart ? (
              <>
                <Check className="h-4 w-4" />
                <span>Added · {formatINR(previewSeat.priceINR)}</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                <span>Buy This Seat · {formatINR(previewSeat.priceINR)}</span>
              </>
            )}
          </button>

          {selectedSeatIds.size > 0 && (
            <button
              onClick={onOpenCart}
              className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white/20"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Pass ({selectedSeatIds.size})</span>
            </button>
          )}
        </div>
      </footer>
    );
  }

  return null;
};
