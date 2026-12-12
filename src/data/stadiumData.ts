import { MatchInfo, SeatRecord, SectionConfig, SightlineType, TierType } from '../types/stadium';
import { isLetterPixel } from './pixelFont';

export const OVAL_SCALE_X = 0.94;
export const OVAL_SCALE_Z = 1.04;

export const MATCHES: MatchInfo[] = [
  {
    id: 'ind-aus-2027',
    title: 'Border-Gavaskar ODI Series · 3rd ODI',
    homeTeam: 'India',
    homeShort: 'IND',
    homeColor: '#2563eb',
    awayTeam: 'Australia',
    awayShort: 'AUS',
    awayColor: '#eab308',
    venue: 'Narendra Modi Stadium',
    city: 'Ahmedabad',
    dateLabel: 'Saturday 13 March 2027 · 19:00 IST · Day-Night',
    format: 'ODI · 50 Overs',
    ledBannerText:
      'NARENDRA MODI STADIUM • AHMEDABAD • INDIA v AUSTRALIA • 132,000 CAPACITY • WORLD’S LARGEST CRICKET STADIUM • ',
  },
  {
    id: 'gt-mi-ipl',
    title: 'T20 Premier League · Qualifier 1',
    homeTeam: 'Gujarat Titans',
    homeShort: 'GT',
    homeColor: '#0ea5e9',
    awayTeam: 'Mumbai Indians',
    awayShort: 'MI',
    awayColor: '#3b82f6',
    venue: 'Narendra Modi Stadium',
    city: 'Ahmedabad',
    dateLabel: 'Friday 21 May 2027 · 19:30 IST · Night Match',
    format: 'T20 · 20 Overs',
    ledBannerText:
      'UNISEATS LIVE • NARENDRA MODI STADIUM • GUJARAT TITANS v MUMBAI INDIANS • MOTERA NIGHTS • ',
  },
];

interface StandMeta {
  code: string;
  standName: string;
  blockLabel: string;
  sightline: SightlineType;
  lowerPrice: number;
  upperPrice: number;
  gateNumber: number;
  upperLettering?: string;
}

// 12 radial sectors (30° each) around the circular/oval bowl.
// Angle 0 = +Z (South / Main Pavilion End), Angle PI = -Z (North / Reliance End)
const STAND_SECTORS: StandMeta[] = [
  {
    code: 'A',
    standName: 'Pavilion End · South West',
    blockLabel: 'Block A',
    sightline: 'Straight Down the Pitch',
    lowerPrice: 4500,
    upperPrice: 2200,
    gateNumber: 1,
  },
  {
    code: 'B',
    standName: 'Adani Pavilion Stand',
    blockLabel: 'Block B',
    sightline: 'Mid-Wicket / Cover',
    lowerPrice: 3800,
    upperPrice: 1900,
    gateNumber: 1,
  },
  {
    code: 'C',
    standName: 'Sunil Gavaskar Stand',
    blockLabel: 'Block C',
    sightline: 'Square of the Wicket',
    lowerPrice: 3200,
    upperPrice: 1600,
    gateNumber: 2,
  },
  {
    code: 'D',
    standName: 'West Square Stand',
    blockLabel: 'Block D',
    sightline: 'Square of the Wicket',
    lowerPrice: 3000,
    upperPrice: 1500,
    gateNumber: 2,
    upperLettering: 'INDIA',
  },
  {
    code: 'E',
    standName: 'Kapil Dev Stand',
    blockLabel: 'Block E',
    sightline: 'Fine Leg / Third Man',
    lowerPrice: 2800,
    upperPrice: 1400,
    gateNumber: 3,
  },
  {
    code: 'F',
    standName: 'North West Bay',
    blockLabel: 'Block F',
    sightline: 'Straight Down the Pitch',
    lowerPrice: 3500,
    upperPrice: 1700,
    gateNumber: 3,
  },
  {
    code: 'G',
    standName: 'Reliance End · North',
    blockLabel: 'Block G',
    sightline: 'Straight Down the Pitch',
    lowerPrice: 3600,
    upperPrice: 1800,
    gateNumber: 4,
    upperLettering: 'MOTERA',
  },
  {
    code: 'H',
    standName: 'Sachin Tendulkar Stand',
    blockLabel: 'Block H',
    sightline: 'Fine Leg / Third Man',
    lowerPrice: 3200,
    upperPrice: 1600,
    gateNumber: 4,
  },
  {
    code: 'J',
    standName: 'East Square Stand',
    blockLabel: 'Block J',
    sightline: 'Square of the Wicket',
    lowerPrice: 3000,
    upperPrice: 1500,
    gateNumber: 5,
    upperLettering: 'GUJARAT',
  },
  {
    code: 'K',
    standName: 'Virender Sehwag Stand',
    blockLabel: 'Block K',
    sightline: 'Square of the Wicket',
    lowerPrice: 3200,
    upperPrice: 1600,
    gateNumber: 5,
  },
  {
    code: 'L',
    standName: 'South East Premium',
    blockLabel: 'Block L',
    sightline: 'Mid-Wicket / Cover',
    lowerPrice: 4000,
    upperPrice: 2000,
    gateNumber: 6,
  },
  {
    code: 'M',
    standName: 'Pavilion End · South East',
    blockLabel: 'Block M',
    sightline: 'Straight Down the Pitch',
    lowerPrice: 4500,
    upperPrice: 2200,
    gateNumber: 6,
  },
];

// Deterministic pseudo-random helper so seat occupancy stays realistic & stable
function seededRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function polarToOval(
  radius: number,
  angle: number,
  y: number,
): [number, number, number] {
  const x = Math.sin(angle) * radius * OVAL_SCALE_X;
  const z = Math.cos(angle) * radius * OVAL_SCALE_Z;
  return [x, y, z];
}

function getRowLabel(rowIndex: number, tier: TierType): string {
  const prefix = tier === 'Pavilion' ? 'VIP-' : '';
  if (rowIndex < 26) {
    return `${prefix}${String.fromCharCode(65 + rowIndex)}`;
  }
  return `${prefix}A${String.fromCharCode(65 + (rowIndex - 26))}`;
}

export interface GeneratedStadiumData {
  sections: SectionConfig[];
  seats: SeatRecord[];
  sectionSeatRanges: Map<string, { start: number; count: number }>;
}

export function generateStadiumData(): GeneratedStadiumData {
  const sections: SectionConfig[] = [];
  const seats: SeatRecord[] = [];
  const sectionSeatRanges = new Map<string, { start: number; count: number }>();

  const sectorSpan = (Math.PI * 2) / STAND_SECTORS.length;
  const aisleGap = 0.035; // radians gap between radial blocks

  const buildSection = (
    cfg: Omit<SectionConfig, 'availableCount' | 'totalCount'>,
    occupancyBias: number,
  ) => {
    const startIdx = seats.length;
    let availableCount = 0;
    const totalCount = cfg.rows * cfg.cols;

    for (let r = 0; r < cfg.rows; r++) {
      const rowT = cfg.rows > 1 ? r / (cfg.rows - 1) : 0.5;
      const radius = cfg.innerRadius + rowT * (cfg.outerRadius - cfg.innerRadius);
      const y = cfg.baseElevation + rowT * (cfg.topElevation - cfg.baseElevation);

      // Price scales slightly higher in mid-to-front rows with clear sightlines
      const rowPriceMultiplier = cfg.tier === 'Lower' && r < 4 ? 0.9 : 1 + (1 - rowT) * 0.15;
      const rowPrice = Math.round((cfg.basePriceINR * rowPriceMultiplier) / 50) * 50;

      let sightlineNote: string | undefined;
      if (cfg.tier === 'Lower' && r < 4) {
        sightlineNote = 'Front row — boundary railing in lower peripheral view';
      } else if (cfg.tier === 'Lower' && r >= 12) {
        sightlineNote = 'Elevated lower tier — clear over perimeter boards';
      } else if (cfg.tier === 'Pavilion') {
        sightlineNote = 'Includes climate-controlled lounge & hospitality access';
      }

      for (let c = 0; c < cfg.cols; c++) {
        const colT = cfg.cols > 1 ? c / (cfg.cols - 1) : 0.5;
        const angle = cfg.startAngle + colT * (cfg.endAngle - cfg.startAngle);
        const [x, posY, z] = polarToOval(radius, angle, y);

        // Seat faces toward the central pitch (0, y, 0)
        const rotationY = Math.atan2(-x, -z);

        // Eye-level camera target when previewing this seat
        const eyePos: [number, number, number] = [x, posY + 1.25, z];
        const lookAt: [number, number, number] = [0, 1.0, 0];

        const seed = startIdx + r * 97 + c * 31 + cfg.gateNumber * 17;
        // Cluster booked seats slightly in realistic groups of friends/families
        const cluster = Math.sin(c * 0.45 + r * 0.7 + cfg.gateNumber) * 0.16;
        const isOccupied = seededRandom(seed) < occupancyBias + cluster;

        if (!isOccupied) availableCount++;

        const isLetterAccent = isLetterPixel(cfg.lettering, r, c, cfg.rows, cfg.cols);

        seats.push({
          globalIndex: seats.length,
          sectionId: cfg.id,
          sectionCode: cfg.code,
          row: r + 1,
          rowLabel: getRowLabel(r, cfg.tier),
          seatNumber: c + 1,
          priceINR: rowPrice,
          status: isOccupied ? 'occupied' : 'available',
          position: eyePos,
          lookAt,
          rotationY,
          isLetterAccent,
          sightlineNote,
        });
      }
    }

    sections.push({
      ...cfg,
      availableCount,
      totalCount,
    });
    sectionSeatRanges.set(cfg.id, { start: startIdx, count: totalCount });
  };

  // 1. Lower Tier Sections (101 - 112)
  STAND_SECTORS.forEach((sector, i) => {
    const center = i * sectorSpan;
    const startAngle = center - sectorSpan / 2 + aisleGap;
    const endAngle = center + sectorSpan / 2 - aisleGap;
    const code = String(101 + i);

    buildSection(
      {
        id: `lower-${sector.code.toLowerCase()}`,
        code,
        name: `${sector.standName} · Lower`,
        standName: sector.standName,
        tier: 'Lower',
        blockLabel: `${sector.blockLabel} · Lower Bay`,
        sightline: sector.sightline,
        startAngle,
        endAngle,
        innerRadius: 87,
        outerRadius: 114,
        baseElevation: 3.4,
        topElevation: 19.6,
        rows: 18,
        cols: 42,
        basePriceINR: sector.lowerPrice,
        gateNumber: sector.gateNumber,
      },
      0.66, // ~34% seats available
    );
  });

  // 2. Upper Tier Sections (201 - 212)
  STAND_SECTORS.forEach((sector, i) => {
    const center = i * sectorSpan;
    const startAngle = center - sectorSpan / 2 + aisleGap;
    const endAngle = center + sectorSpan / 2 - aisleGap;
    const code = String(201 + i);

    buildSection(
      {
        id: `upper-${sector.code.toLowerCase()}`,
        code,
        name: `${sector.standName} · Upper`,
        standName: sector.standName,
        tier: 'Upper',
        blockLabel: `${sector.blockLabel} · Upper Tier`,
        sightline: sector.sightline,
        startAngle,
        endAngle,
        innerRadius: 118,
        outerRadius: 150,
        baseElevation: 24.8,
        topElevation: 47.2,
        rows: 22,
        cols: 52,
        basePriceINR: sector.upperPrice,
        gateNumber: sector.gateNumber,
        lettering: sector.upperLettering,
      },
      0.58, // ~42% seats available
    );
  });

  // 3. Main Pavilion Corporate VIP Boxes (301 - 302) on South End
  const pavilionBoxes = [
    {
      id: 'pavilion-west',
      code: 'VIP-1',
      name: 'Main Pavilion · Corporate Box West',
      standName: 'Main Pavilion (3rd Tier)',
      startAngle: 0.04,
      endAngle: sectorSpan - aisleGap,
      gateNumber: 1,
    },
    {
      id: 'pavilion-east',
      code: 'VIP-2',
      name: 'Main Pavilion · Corporate Box East',
      standName: 'Main Pavilion (3rd Tier)',
      startAngle: -sectorSpan + aisleGap,
      endAngle: -0.04,
      gateNumber: 6,
    },
  ];

  pavilionBoxes.forEach((box) => {
    buildSection(
      {
        id: box.id,
        code: box.code,
        name: box.name,
        standName: box.standName,
        tier: 'Pavilion',
        blockLabel: 'Corporate Hospitality Suite',
        sightline: 'Executive Pavilion View',
        startAngle: box.startAngle,
        endAngle: box.endAngle,
        innerRadius: 122,
        outerRadius: 138,
        baseElevation: 50.0,
        topElevation: 55.0,
        rows: 5,
        cols: 28,
        basePriceINR: 12500,
        gateNumber: box.gateNumber,
      },
      0.5,
    );
  });

  return { sections, seats, sectionSeatRanges };
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}
