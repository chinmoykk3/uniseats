import {
  SeatRecord,
  SectionConfig,
  StadiumProfile,
  TierType,
} from '../types/stadium';
import { INDIAN_STADIUMS } from './indianStadiums';
import { isLetterPixel } from './pixelFont';

export { INDIAN_STADIUMS };

function seededRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function polarToOval(
  radius: number,
  angle: number,
  y: number,
  ovalScaleX = 0.94,
  ovalScaleZ = 1.04,
): [number, number, number] {
  const x = Math.sin(angle) * radius * ovalScaleX;
  const z = Math.cos(angle) * radius * ovalScaleZ;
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
  profile: StadiumProfile;
  sections: SectionConfig[];
  seats: SeatRecord[];
  sectionSeatRanges: Map<string, { start: number; count: number }>;
}

export function generateStadiumData(
  profile: StadiumProfile = INDIAN_STADIUMS[0],
): GeneratedStadiumData {
  const sections: SectionConfig[] = [];
  const seats: SeatRecord[] = [];
  const sectionSeatRanges = new Map<string, { start: number; count: number }>();

  const s = profile.bowlScale;
  const sectors = profile.stands;
  const sectorSpan = (Math.PI * 2) / sectors.length;
  const aisleGap = 0.034;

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

      const rowPriceMultiplier =
        cfg.tier === 'Lower' && r < 4 ? 0.9 : 1 + (1 - rowT) * 0.15;
      const rowPrice =
        Math.round((cfg.basePriceINR * rowPriceMultiplier) / 50) * 50;

      let sightlineNote: string | undefined;
      if (cfg.tier === 'Lower' && r < 4) {
        sightlineNote = 'Front row — boundary railing in lower peripheral view';
      } else if (cfg.tier === 'Lower' && r >= Math.floor(cfg.rows * 0.65)) {
        sightlineNote = 'Elevated lower tier — clear view over perimeter boards';
      } else if (cfg.tier === 'Pavilion') {
        sightlineNote = 'Includes climate-controlled lounge & hospitality access';
      }

      for (let c = 0; c < cfg.cols; c++) {
        const colT = cfg.cols > 1 ? c / (cfg.cols - 1) : 0.5;
        const angle = cfg.startAngle + colT * (cfg.endAngle - cfg.startAngle);
        const [x, posY, z] = polarToOval(
          radius,
          angle,
          y,
          profile.ovalScaleX,
          profile.ovalScaleZ,
        );

        const rotationY = Math.atan2(-x, -z);
        const eyePos: [number, number, number] = [x, posY + 1.25, z];
        const lookAt: [number, number, number] = [0, 1.0, 0];

        const seed =
          startIdx +
          r * 97 +
          c * 31 +
          cfg.gateNumber * 17 +
          profile.capacity;
        const cluster = Math.sin(c * 0.45 + r * 0.7 + cfg.gateNumber) * 0.16;
        const isOccupied = seededRandom(seed) < occupancyBias + cluster;

        if (!isOccupied) availableCount++;

        const isLetterAccent = isLetterPixel(
          cfg.lettering,
          r,
          c,
          cfg.rows,
          cfg.cols,
        );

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
  const lowerInnerR = 87 * s;
  const lowerOuterR = (profile.hasUpperTier ? 114 : 124) * s;
  const lowerBaseY = 3.2;
  const lowerTopY = (profile.hasUpperTier ? 19.6 : 25.0) * s;
  const lowerRows = profile.hasUpperTier ? 18 : 22;
  const lowerCols = Math.round(42 * s);

  sectors.forEach((sector, i) => {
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
        innerRadius: lowerInnerR,
        outerRadius: lowerOuterR,
        baseElevation: lowerBaseY,
        topElevation: lowerTopY,
        rows: lowerRows,
        cols: lowerCols,
        basePriceINR: sector.lowerPrice,
        gateNumber: sector.gateNumber,
        lettering: !profile.hasUpperTier ? sector.upperLettering : undefined,
      },
      0.64,
    );
  });

  // 2. Upper Tier Sections (201 - 212) when stadium has a second tier
  if (profile.hasUpperTier) {
    const upperInnerR = 118 * s;
    const upperOuterR = 150 * s;
    const upperBaseY = 24.8 * s;
    const upperTopY = 47.2 * s;
    const upperRows = 22;
    const upperCols = Math.round(52 * s);

    sectors.forEach((sector, i) => {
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
          innerRadius: upperInnerR,
          outerRadius: upperOuterR,
          baseElevation: upperBaseY,
          topElevation: upperTopY,
          rows: upperRows,
          cols: upperCols,
          basePriceINR: sector.upperPrice,
          gateNumber: sector.gateNumber,
          lettering: sector.upperLettering,
        },
        0.56,
      );
    });
  }

  // 3. Main Pavilion Corporate VIP Boxes (VIP-1, VIP-2) on South Pavilion End
  if (profile.hasPavilionTier) {
    const pavInnerR = (profile.hasUpperTier ? 122 : 106) * s;
    const pavOuterR = (profile.hasUpperTier ? 138 : 122) * s;
    const pavBaseY = (profile.hasUpperTier ? 50.0 : 28.0) * s;
    const pavTopY = (profile.hasUpperTier ? 55.0 : 34.0) * s;

    const pavilionBoxes = [
      {
        id: 'pavilion-west',
        code: 'VIP-1',
        name: 'Main Pavilion · Corporate Box West',
        standName: profile.hasUpperTier ? 'Main Pavilion (3rd Tier)' : 'Heritage Pavilion Box',
        startAngle: 0.04,
        endAngle: sectorSpan - aisleGap,
        gateNumber: 1,
      },
      {
        id: 'pavilion-east',
        code: 'VIP-2',
        name: 'Main Pavilion · Corporate Box East',
        standName: profile.hasUpperTier ? 'Main Pavilion (3rd Tier)' : 'Heritage Pavilion Box',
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
          innerRadius: pavInnerR,
          outerRadius: pavOuterR,
          baseElevation: pavBaseY,
          topElevation: pavTopY,
          rows: 5,
          cols: Math.round(28 * s),
          basePriceINR: Math.round((sectors[0].lowerPrice * 2.8) / 500) * 500,
          gateNumber: box.gateNumber,
        },
        0.48,
      );
    });
  }

  return { profile, sections, seats, sectionSeatRanges };
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}
