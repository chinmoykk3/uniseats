export type TierType = 'Lower' | 'Upper' | 'Pavilion';

export type LightingMode = 'night' | 'day';

export type CameraStage = 'overview' | 'section' | 'seat';

export type SightlineType =
  | 'Straight Down the Pitch'
  | 'Mid-Wicket / Cover'
  | 'Square of the Wicket'
  | 'Fine Leg / Third Man'
  | 'Executive Pavilion View';

export interface MatchInfo {
  id: string;
  title: string;
  homeTeam: string;
  homeShort: string;
  homeColor: string;
  awayTeam: string;
  awayShort: string;
  awayColor: string;
  venue: string;
  city: string;
  dateLabel: string;
  format: string;
  ledBannerText: string;
}

export interface SectionConfig {
  id: string;
  code: string;
  name: string;
  standName: string;
  tier: TierType;
  blockLabel: string;
  sightline: SightlineType;
  startAngle: number; // radians
  endAngle: number;   // radians
  innerRadius: number;
  outerRadius: number;
  baseElevation: number;
  topElevation: number;
  rows: number;
  cols: number;
  basePriceINR: number;
  availableCount: number;
  totalCount: number;
  gateNumber: number;
  /** Optional 2D pixel art mask/letters rendered in seat colors */
  lettering?: string;
}

export interface SeatRecord {
  globalIndex: number;
  sectionId: string;
  sectionCode: string;
  row: number;
  rowLabel: string;
  seatNumber: number;
  priceINR: number;
  status: 'available' | 'occupied' | 'selected';
  position: [number, number, number];
  lookAt: [number, number, number];
  rotationY: number;
  isLetterAccent: boolean;
  sightlineNote?: string;
}

export interface SelectedSeatInfo {
  globalIndex: number;
  section: SectionConfig;
  row: number;
  rowLabel: string;
  seatNumber: number;
  priceINR: number;
  sightlineNote?: string;
}
