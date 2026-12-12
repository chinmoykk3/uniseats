export type TierType = 'Lower' | 'Upper' | 'Pavilion';

export type LightingMode = 'night' | 'day';

export type CameraStage = 'overview' | 'section' | 'seat';

export type CameraViewPreset = 'aerial' | 'broadcast' | 'pitchside';

export type RoofStyle =
  | 'led-ring'
  | 'scalloped-petals'
  | 'cantilever-canopy'
  | 'cantilever-towers'
  | 'solar-canopy'
  | 'open-air-towers'
  | 'asymmetric-towers'
  | 'mountain-pavilion';

export type SurroundingEnvironment = 'city' | 'coastal' | 'mountains';

export type IndiaRegion = 'North' | 'West' | 'South' | 'East' | 'Central' | 'North-East';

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

export interface StadiumStandTemplate {
  code: string;
  standName: string;
  blockLabel: string;
  sightline: SightlineType;
  lowerPrice: number;
  upperPrice: number;
  gateNumber: number;
  upperLettering?: string;
}

export interface StadiumProfile {
  id: string;
  name: string;
  shortName: string;
  city: string;
  state: string;
  region: IndiaRegion;
  capacity: number;
  established: number;
  homeTeams: string[];
  tagline: string;
  roofStyle: RoofStyle;
  environment: SurroundingEnvironment;
  bowlScale: number;
  ovalScaleX: number;
  ovalScaleZ: number;
  hasUpperTier: boolean;
  hasPavilionTier: boolean;
  columnStyle: 'y-columns' | 'angled-fins' | 'heritage-piers';
  seatColorOverview: string;
  seatColorActive: string;
  seatColorLetter: string;
  accentColor: string;
  bakedModelUrl?: string;
  stands: StadiumStandTemplate[];
  matches: MatchInfo[];
}

export interface SectionConfig {
  id: string;
  code: string;
  name: string;
  standName: string;
  tier: TierType;
  blockLabel: string;
  sightline: SightlineType;
  startAngle: number;
  endAngle: number;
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
