import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomBar } from './components/BottomBar';
import { CheckoutDrawer } from './components/CheckoutDrawer';
import { SectionPinsOverlay } from './components/SectionPinsOverlay';
import { TopBar } from './components/TopBar';
import { generateStadiumData, MATCHES } from './data/stadiumData';
import { ProjectedPin, StadiumSceneController } from './engine/StadiumSceneController';
import {
  CameraStage,
  LightingMode,
  MatchInfo,
  SeatRecord,
  SectionConfig,
  SelectedSeatInfo,
} from './types/stadium';

export const App: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<StadiumSceneController | null>(null);

  const stadiumData = useMemo(() => generateStadiumData(), []);
  const sectionMap = useMemo(
    () => new Map(stadiumData.sections.map((s) => [s.id, s])),
    [stadiumData.sections],
  );

  const [activeMatch, setActiveMatch] = useState<MatchInfo>(MATCHES[0]);
  const [lightingMode, setLightingMode] = useState<LightingMode>('night');
  const [stage, setStage] = useState<CameraStage>('overview');
  const [activeSection, setActiveSection] = useState<SectionConfig | null>(null);
  const [hoveredSection, setHoveredSection] = useState<SectionConfig | null>(null);
  const [hoveredSeat, setHoveredSeat] = useState<SeatRecord | null>(null);
  const [previewSeat, setPreviewSeat] = useState<SeatRecord | null>(null);
  const [selectedSeatIds, setSelectedSeatIds] = useState<Set<number>>(new Set());
  const [pins, setPins] = useState<ProjectedPin[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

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
    setActiveSection(null);
    setPreviewSeat(null);
    setHoveredSeat(null);
    controllerRef.current?.flyToOverview();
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

  const handleSeatClick = useCallback(
    (seat: SeatRecord) => {
      const sec = sectionMap.get(seat.sectionId) ?? null;
      if (sec) setActiveSection(sec);
      setStage('seat');
      setPreviewSeat(seat);
      controllerRef.current?.flyToSeat(seat);
    },
    [sectionMap],
  );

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
          const sec = sectionMap.get(seat.sectionId);
          if (sec && sec.availableCount > 0) sec.availableCount -= 1;
        }
      }
      const cleared = new Set<number>();
      controllerRef.current?.setSelectedSeats(cleared);
      return cleared;
    });
  }, [sectionMap, stadiumData.seats]);

  const handleToggleLighting = useCallback(() => {
    setLightingMode((prev) => {
      const next = prev === 'night' ? 'day' : 'night';
      controllerRef.current?.setLightingMode(next);
      return next;
    });
  }, []);

  const handleSelectMatch = useCallback((match: MatchInfo) => {
    setActiveMatch(match);
    controllerRef.current?.updateMatch(match);
  }, []);

  // Initialize Three.js Scene Controller once
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const controller = new StadiumSceneController(
      el,
      stadiumData.sections,
      stadiumData.seats,
      stadiumData.sectionSeatRanges,
      MATCHES[0],
      {
        onSectionHover: (sec) => setHoveredSection(sec),
        onSectionSelect: (sec) => handleSelectSection(sec),
        onSeatHover: (seat) => setHoveredSeat(seat),
        onSeatClick: (seat) => handleSeatClick(seat),
        onPinsUpdate: (nextPins) => setPins(nextPins),
      },
    );
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, [handleSeatClick, handleSelectSection, stadiumData]);

  // Escape key navigation back through camera stages
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isCartOpen) {
        setIsCartOpen(false);
      } else if (stage === 'seat') {
        handleBackToSection();
      } else if (stage === 'section') {
        handleBackToOverview();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBackToOverview, handleBackToSection, isCartOpen, stage]);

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

      {/* Projected 3D Section Pins (Overview mode) */}
      {stage === 'overview' && (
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
        matches={MATCHES}
        activeMatch={activeMatch}
        onSelectMatch={handleSelectMatch}
        lightingMode={lightingMode}
        onToggleLighting={handleToggleLighting}
        cartCount={selectedSeatIds.size}
        onOpenCart={() => setIsCartOpen(true)}
        onResetOverview={handleBackToOverview}
      />

      {/* Bottom HUD */}
      <BottomBar
        stage={stage}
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
    </div>
  );
};

export default App;
