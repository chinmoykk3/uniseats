import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomBar } from './components/BottomBar';
import { CheckoutDrawer } from './components/CheckoutDrawer';
import { SectionPinsOverlay } from './components/SectionPinsOverlay';
import { StadiumRadarPanel } from './components/StadiumRadarPanel';
import { StadiumSelectorModal } from './components/StadiumSelectorModal';
import { TopBar } from './components/TopBar';
import {
  GeneratedStadiumData,
  generateStadiumData,
  INDIAN_STADIUMS,
} from './data/stadiumData';
import {
  BakedModelStatus,
  ProjectedPin,
  StadiumSceneController,
} from './engine/StadiumSceneController';
import {
  CameraStage,
  CameraViewPreset,
  LightingMode,
  MatchInfo,
  SeatRecord,
  SectionConfig,
  SelectedSeatInfo,
  StadiumProfile,
} from './types/stadium';

export const App: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<StadiumSceneController | null>(null);

  const [activeProfile, setActiveProfile] = useState<StadiumProfile>(INDIAN_STADIUMS[0]);
  const [stadiumData, setStadiumData] = useState<GeneratedStadiumData>(() =>
    generateStadiumData(INDIAN_STADIUMS[0]),
  );
  const initialDataRef = useRef(stadiumData);
  const sectionMap = useMemo(
    () => new Map(stadiumData.sections.map((s) => [s.id, s])),
    [stadiumData.sections],
  );

  const [activeMatch, setActiveMatch] = useState<MatchInfo>(INDIAN_STADIUMS[0].matches[0]);
  const [lightingMode, setLightingMode] = useState<LightingMode>('night');
  const [bloomEnabled, setBloomEnabled] = useState(false);
  const [stage, setStage] = useState<CameraStage>('overview');
  const [viewPreset, setViewPreset] = useState<CameraViewPreset>('aerial');
  const [activeSection, setActiveSection] = useState<SectionConfig | null>(null);
  const [hoveredSection, setHoveredSection] = useState<SectionConfig | null>(null);
  const [hoveredSeat, setHoveredSeat] = useState<SeatRecord | null>(null);
  const [previewSeat, setPreviewSeat] = useState<SeatRecord | null>(null);
  const [selectedSeatIds, setSelectedSeatIds] = useState<Set<number>>(new Set());
  const [pins, setPins] = useState<ProjectedPin[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isStadiumModalOpen, setIsStadiumModalOpen] = useState(false);
  const [bakedStatus, setBakedStatus] = useState<BakedModelStatus>({
    active: false,
    loading: false,
    progress: 0,
  });

  // Refs for latest callback targets inside Three.js controller
  const sectionMapRef = useRef(sectionMap);
  sectionMapRef.current = sectionMap;

  const handleSelectSection = useCallback((section: SectionConfig) => {
    setStage('section');
    setActiveSection(section);
    setHoveredSection(null);
    setPreviewSeat(null);
    setHoveredSeat(null);
    controllerRef.current?.flyToSection(section);
  }, []);

  const handleBackToOverview = useCallback(() => {
    setStage('overview');
    setViewPreset('aerial');
    setActiveSection(null);
    setPreviewSeat(null);
    setHoveredSeat(null);
    controllerRef.current?.flyToOverview();
  }, []);

  const handleSelectViewPreset = useCallback((preset: CameraViewPreset) => {
    setStage('overview');
    setViewPreset(preset);
    setActiveSection(null);
    setPreviewSeat(null);
    setHoveredSeat(null);
    controllerRef.current?.flyToViewPreset(preset);
  }, []);

  const handleBackToSection = useCallback(() => {
    if (!activeSection) {
      handleBackToOverview();
      return;
    }
    setStage('section');
    setPreviewSeat(null);
    setHoveredSeat(null);
    controllerRef.current?.flyToSection(activeSection);
  }, [activeSection, handleBackToOverview]);

  const handleSeatClick = useCallback((seat: SeatRecord) => {
    const sec = sectionMapRef.current.get(seat.sectionId) ?? null;
    if (sec) setActiveSection(sec);
    setStage('seat');
    setPreviewSeat(seat);
    controllerRef.current?.flyToSeat(seat);
  }, []);

  const handleToggleSeatInCart = useCallback((seat: SeatRecord) => {
    setSelectedSeatIds((prev) => {
      const next = new Set(prev);
      if (next.has(seat.globalIndex)) {
        next.delete(seat.globalIndex);
      } else {
        next.add(seat.globalIndex);
      }
      controllerRef.current?.setSelectedSeats(next);
      return next;
    });
  }, []);

  const handleRemoveSeat = useCallback((globalIndex: number) => {
    setSelectedSeatIds((prev) => {
      const next = new Set(prev);
      next.delete(globalIndex);
      controllerRef.current?.setSelectedSeats(next);
      return next;
    });
  }, []);

  const handleConfirmBooking = useCallback(() => {
    setSelectedSeatIds((prev) => {
      for (const idx of prev) {
        const seat = stadiumData.seats[idx];
        if (seat && seat.status === 'available') {
          seat.status = 'occupied';
          const sec = sectionMapRef.current.get(seat.sectionId);
          if (sec && sec.availableCount > 0) sec.availableCount -= 1;
        }
      }
      const cleared = new Set<number>();
      controllerRef.current?.setSelectedSeats(cleared);
      return cleared;
    });
  }, [stadiumData.seats]);

  const handleToggleLighting = useCallback(() => {
    setLightingMode((prev) => {
      const next = prev === 'night' ? 'day' : 'night';
      controllerRef.current?.setLightingMode(next);
      return next;
    });
  }, []);

  const handleToggleBloom = useCallback(() => {
    setBloomEnabled((prev) => {
      const next = !prev;
      controllerRef.current?.setBloomEnabled(next);
      return next;
    });
  }, []);

  const handleSelectMatch = useCallback((match: MatchInfo) => {
    setActiveMatch(match);
    controllerRef.current?.updateMatch(match);
  }, []);

  const handleSelectStadium = useCallback((nextProfile: StadiumProfile) => {
    const nextData = generateStadiumData(nextProfile);
    const firstMatch = nextProfile.matches[0];
    setActiveProfile(nextProfile);
    setStadiumData(nextData);
    setActiveMatch(firstMatch);
    setStage('overview');
    setViewPreset('aerial');
    setActiveSection(null);
    setHoveredSection(null);
    setHoveredSeat(null);
    setPreviewSeat(null);
    setSelectedSeatIds(new Set());
    controllerRef.current?.loadStadium(
      nextProfile,
      nextData.sections,
      nextData.seats,
      nextData.sectionSeatRanges,
      firstMatch,
    );
  }, []);

  // Initialize Three.js Scene Controller once
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const initialData = initialDataRef.current;
    const controller = new StadiumSceneController(
      el,
      initialData.profile,
      initialData.sections,
      initialData.seats,
      initialData.sectionSeatRanges,
      initialData.profile.matches[0],
      {
        onSectionHover: (sec) => setHoveredSection(sec),
        onSectionSelect: (sec) => handleSelectSection(sec),
        onSeatHover: (seat) => setHoveredSeat(seat),
        onSeatClick: (seat) => handleSeatClick(seat),
        onPinsUpdate: (nextPins) => setPins(nextPins),
        onBakedModelStatus: (status) => setBakedStatus(status),
      },
    );
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, [handleSeatClick, handleSelectSection]);

  // Escape key navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isStadiumModalOpen) {
        setIsStadiumModalOpen(false);
      } else if (isCartOpen) {
        setIsCartOpen(false);
      } else if (stage === 'seat') {
        handleBackToSection();
      } else if (stage === 'section') {
        handleBackToOverview();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBackToOverview, handleBackToSection, isCartOpen, isStadiumModalOpen, stage]);

  const selectedSeatsList: SelectedSeatInfo[] = useMemo(() => {
    const list: SelectedSeatInfo[] = [];
    for (const idx of selectedSeatIds) {
      const seat = stadiumData.seats[idx];
      if (!seat) continue;
      const section = sectionMap.get(seat.sectionId);
      if (!section) continue;
      list.push({
        globalIndex: idx,
        section,
        row: seat.row,
        rowLabel: seat.rowLabel,
        seatNumber: seat.seatNumber,
        priceINR: seat.priceINR,
        sightlineNote: seat.sightlineNote,
      });
    }
    return list;
  }, [sectionMap, selectedSeatIds, stadiumData.seats]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#05070b]">
      {/* WebGL 3D Canvas Host */}
      <div ref={containerRef} className="h-full w-full" />

      {/* Projected 3D Section Pins (Aerial Overview mode) */}
      {stage === 'overview' && viewPreset === 'aerial' && (
        <SectionPinsOverlay
          pins={pins}
          sections={stadiumData.sections}
          hoveredSection={hoveredSection}
          onSelectSection={handleSelectSection}
          onHoverSection={setHoveredSection}
        />
      )}

      {/* Top HUD */}
      <TopBar
        stadium={activeProfile}
        stadiumCount={INDIAN_STADIUMS.length}
        onOpenStadiumSelector={() => setIsStadiumModalOpen(true)}
        matches={activeProfile.matches}
        activeMatch={activeMatch}
        onSelectMatch={handleSelectMatch}
        lightingMode={lightingMode}
        onToggleLighting={handleToggleLighting}
        bloomEnabled={bloomEnabled}
        onToggleBloom={handleToggleBloom}
        bakedStatus={bakedStatus}
        onUploadBakedGlb={(file) => void controllerRef.current?.loadBakedModelFromFile(file)}
        onClearBakedGlb={() => controllerRef.current?.clearBakedModel(true)}
        cartCount={selectedSeatIds.size}
        onOpenCart={() => setIsCartOpen(true)}
        onResetOverview={handleBackToOverview}
      />

      {/* 2D Interactive Stadium Radar & Stand Comparison Panel */}
      <StadiumRadarPanel
        stadium={activeProfile}
        sections={stadiumData.sections}
        activeSection={activeSection}
        hoveredSection={hoveredSection}
        onSelectSection={handleSelectSection}
        onHoverSection={setHoveredSection}
      />

      {/* Bottom HUD */}
      <BottomBar
        stadium={activeProfile}
        stage={stage}
        viewPreset={viewPreset}
        onSelectViewPreset={handleSelectViewPreset}
        activeSection={activeSection}
        hoveredSection={hoveredSection}
        hoveredSeat={hoveredSeat}
        previewSeat={previewSeat}
        selectedSeatIds={selectedSeatIds}
        sections={stadiumData.sections}
        onBackToOverview={handleBackToOverview}
        onBackToSection={handleBackToSection}
        onSelectSection={handleSelectSection}
        onToggleSeatInCart={handleToggleSeatInCart}
        onOpenCart={() => setIsCartOpen(true)}
      />

      {/* Match Pass Checkout Drawer */}
      <CheckoutDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        match={activeMatch}
        selectedSeats={selectedSeatsList}
        onRemoveSeat={handleRemoveSeat}
        onConfirmBooking={handleConfirmBooking}
      />

      {/* All 24 Indian Stadiums Selector Modal */}
      <StadiumSelectorModal
        isOpen={isStadiumModalOpen}
        onClose={() => setIsStadiumModalOpen(false)}
        stadiums={INDIAN_STADIUMS}
        activeStadiumId={activeProfile.id}
        onSelectStadium={handleSelectStadium}
      />
    </div>
  );
};

export default App;
