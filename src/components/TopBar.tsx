import React, { useRef } from 'react';
import { Box, ChevronDown, Globe2, Loader2, Moon, Sparkles, Sun, Ticket, X } from 'lucide-react';
import { BakedModelStatus } from '../engine/StadiumSceneController';
import { LightingMode, MatchInfo, StadiumProfile } from '../types/stadium';

interface TopBarProps {
  stadium: StadiumProfile;
  stadiumCount: number;
  onOpenStadiumSelector: () => void;
  matches: MatchInfo[];
  activeMatch: MatchInfo;
  onSelectMatch: (match: MatchInfo) => void;
  lightingMode: LightingMode;
  onToggleLighting: () => void;
  bloomEnabled: boolean;
  onToggleBloom: () => void;
  bakedStatus: BakedModelStatus;
  onUploadBakedGlb: (file: File) => void;
  onClearBakedGlb: () => void;
  cartCount: number;
  onOpenCart: () => void;
  onResetOverview: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  stadium,
  stadiumCount,
  onOpenStadiumSelector,
  matches,
  activeMatch,
  onSelectMatch,
  lightingMode,
  onToggleLighting,
  bloomEnabled,
  onToggleBloom,
  bakedStatus,
  onUploadBakedGlb,
  onClearBakedGlb,
  cartCount,
  onOpenCart,
  onResetOverview,
}) => {
  const isDay = lightingMode === 'day';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between gap-4 px-5 py-4 sm:px-7 sm:py-5">
      {/* Left Brand + Active Stadium Selector */}
      <div className="pointer-events-auto flex flex-wrap items-center gap-2.5">
        <button
          onClick={onResetOverview}
          title="Reset to 3D Stadium Overview"
          className={`flex items-center gap-2 rounded-full border px-3 py-1.5 backdrop-blur-md transition ${
            isDay
              ? 'border-slate-900/15 bg-slate-900/75 text-white hover:bg-slate-900/90'
              : 'border-white/15 bg-black/55 text-white hover:border-white/30 hover:bg-black/75'
          }`}
        >
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-amber-400 text-[11px] font-extrabold text-slate-950">
            U
          </span>
          <span className="font-mono-tech text-xs font-bold tracking-wider uppercase">
            UNISEATS
          </span>
        </button>

        {/* Stadium Switcher Button */}
        <button
          onClick={onOpenStadiumSelector}
          className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 backdrop-blur-md transition ${
            isDay
              ? 'border-slate-900/15 bg-slate-900/75 text-white hover:bg-slate-900/90'
              : 'border-white/15 bg-black/55 text-white hover:border-amber-400/50 hover:bg-black/80'
          }`}
        >
          <Globe2 className="h-3.5 w-3.5 text-amber-400" />
          <span className="text-xs font-bold tracking-wide uppercase">
            {stadium.name}
          </span>
          <span className="hidden text-[11px] text-slate-300 sm:inline">
            · {stadium.city}
          </span>
          <span className="rounded-full bg-white/10 px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold text-amber-300">
            {stadiumCount}
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
        </button>

        {/* Match Switcher */}
        <div className="relative">
          <select
            aria-label="Select match fixture"
            value={activeMatch.id}
            onChange={(e) => {
              const found = matches.find((m) => m.id === e.target.value);
              if (found) onSelectMatch(found);
            }}
            className={`appearance-none rounded-full border py-1.5 pr-8 pl-3.5 text-xs font-medium backdrop-blur-md transition focus:outline-none ${
              isDay
                ? 'border-slate-900/15 bg-slate-900/75 text-white hover:bg-slate-900/90'
                : 'border-white/15 bg-black/55 text-slate-200 hover:border-white/30'
            }`}
          >
            {matches.map((m) => (
              <option key={m.id} value={m.id} className="bg-slate-900 text-white">
                {m.homeShort} vs {m.awayShort} · {m.format}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        </div>
      </div>

      {/* Right Match Meta + Controls */}
      <div className="pointer-events-auto flex items-center gap-2.5">
        <div
          className={`hidden flex-col items-end rounded-xl border px-3.5 py-2 text-right backdrop-blur-md lg:flex ${
            isDay
              ? 'border-slate-900/15 bg-slate-900/75 text-white'
              : 'border-white/10 bg-black/50 text-white'
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-bold tracking-wide">
            <span
              className="inline-block h-2.5 w-1 rounded-full"
              style={{ backgroundColor: activeMatch.homeColor }}
            />
            <span>{activeMatch.homeTeam}</span>
            <span className="font-normal text-slate-400">v</span>
            <span>{activeMatch.awayTeam}</span>
            <span
              className="inline-block h-2.5 w-1 rounded-full"
              style={{ backgroundColor: activeMatch.awayColor }}
            />
          </div>
          <span className="mt-0.5 text-[11px] text-slate-300">
            {activeMatch.dateLabel}
          </span>
        </div>

        {/* Hidden file input for loading local Blender-baked .glb stadium models */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".glb,.gltf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUploadBakedGlb(file);
            e.target.value = '';
          }}
        />

        {bakedStatus.loading ? (
          <div className="flex items-center gap-1.5 rounded-full border border-teal-400/50 bg-black/70 px-3 py-2 text-xs font-semibold text-teal-300 backdrop-blur-md">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>{bakedStatus.progress}%</span>
          </div>
        ) : bakedStatus.active ? (
          <div className="flex items-center gap-1.5 rounded-full border border-emerald-400/50 bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-emerald-300 backdrop-blur-md">
            <Box className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Baked 3D</span>
            <button
              onClick={onClearBakedGlb}
              title="Revert to procedural stadium"
              className="rounded-full p-0.5 hover:bg-white/15"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : (
          <button
            onClick={() => fileInputRef.current?.click()}
            title="Load a Blender-baked Draco .glb stadium model"
            className={`flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold backdrop-blur-md transition ${
              isDay
                ? 'border-slate-900/15 bg-slate-900/75 text-slate-200 hover:bg-slate-900/90'
                : 'border-white/15 bg-black/55 text-slate-200 hover:border-teal-400/50 hover:text-teal-300'
            }`}
          >
            <Box className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">.glb</span>
          </button>
        )}

        {/* Optional Bloom FX Toggle (off by default for 60 FPS) */}
        <button
          onClick={onToggleBloom}
          title={bloomEnabled ? 'Disable Bloom Post-Processing (Faster FPS)' : 'Enable Bloom Glow FX'}
          className={`flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold backdrop-blur-md transition ${
            bloomEnabled
              ? 'border-amber-400/50 bg-amber-400/20 text-amber-300'
              : isDay
                ? 'border-slate-900/15 bg-slate-900/75 text-slate-300 hover:bg-slate-900/90'
                : 'border-white/15 bg-black/55 text-slate-300 hover:border-white/30 hover:text-white'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">FX</span>
        </button>

        {/* Day / Night Lighting Toggle */}
        <button
          onClick={onToggleLighting}
          title={isDay ? 'Switch to Night Match Lights' : 'Switch to Afternoon Sun'}
          className={`flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold backdrop-blur-md transition ${
            isDay
              ? 'border-slate-900/15 bg-slate-900/75 text-amber-300 hover:bg-slate-900/90'
              : 'border-white/15 bg-black/55 text-slate-200 hover:border-white/30 hover:text-white'
          }`}
        >
          {isDay ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{isDay ? 'Day' : 'Night'}</span>
        </button>

        {/* Cart Button */}
        <button
          onClick={onOpenCart}
          className={`relative flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-bold backdrop-blur-md transition ${
            cartCount > 0
              ? 'border-amber-400/60 bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20 hover:bg-amber-300'
              : isDay
                ? 'border-slate-900/15 bg-slate-900/75 text-white hover:bg-slate-900/90'
                : 'border-white/15 bg-black/55 text-white hover:border-white/30'
          }`}
        >
          <Ticket className="h-3.5 w-3.5" />
          <span>{cartCount > 0 ? `${cartCount} Ticket${cartCount > 1 ? 's' : ''}` : 'Passes'}</span>
        </button>
      </div>
    </header>
  );
};
