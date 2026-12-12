import * as THREE from 'three';
import { isLetterPixel } from '../data/pixelFont';
import { MatchInfo, SeatRecord, SectionConfig, SurroundingEnvironment } from '../types/stadium';

/**
 * Generates vivid floodlit broadcast cricket outfield with checkerboard mowing grid,
 * 5-strip central pitch square, and crisp pitch mats matching aerial stadium photography.
 */
export function createCricketOutfieldTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const roughSize = 512;
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = roughSize;
  roughCanvas.height = roughSize;
  const rctx = roughCanvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;
  const rcx = roughSize / 2;
  const rcy = roughSize / 2;

  // Bright floodlit emerald-lime grass base
  ctx.fillStyle = '#4e9f3d';
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, roughSize, roughSize);

  // Crisp checkerboard mowing grid (horizontal + vertical mower passes)
  const cell = size / 28;
  const rCell = roughSize / 28;
  for (let gx = 0; gx < 28; gx++) {
    for (let gy = 0; gy < 28; gy++) {
      const even = (gx + gy) % 2 === 0;
      ctx.fillStyle = even ? '#66b947' : '#52a33a';
      ctx.fillRect(gx * cell, gy * cell, cell, cell);

      rctx.fillStyle = even ? '#8a8a8a' : '#d6d6d6';
      rctx.fillRect(gx * rCell, gy * rCell, rCell, rCell);
    }
  }

  // Subtle concentric ring overlay
  ctx.save();
  ctx.globalAlpha = 0.08;
  for (let i = 14; i >= 1; i--) {
    ctx.beginPath();
    ctx.arc(cx, cy, (i / 14) * (size * 0.48), 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? '#a3e635' : '#166534';
    ctx.fill();
  }
  ctx.restore();

  // Organic grass texture grain
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  ctx.save();
  for (let i = 0; i < 9000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(210,255,150,0.05)' : 'rgba(10,35,10,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();

  // Outer boundary rope & white circle
  const boundaryR = size * 0.435;
  ctx.beginPath();
  ctx.arc(cx, cy, boundaryR, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // 30-yard fielding restriction circle
  const thirtyYardR = size * 0.175;
  const pitchHalfLen = size * 0.06;
  ctx.beginPath();
  ctx.arc(cx, cy - pitchHalfLen, thirtyYardR, Math.PI, 0);
  ctx.arc(cx, cy + pitchHalfLen, thirtyYardR, 0, Math.PI);
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // 4 Painted Sponsor / Series Outfield Mats (matching aerial cricket broadcast photo)
  const matPositions = [
    { x: cx - size * 0.24, y: cy - size * 0.08, c1: '#ea580c', c2: '#0f172a' },
    { x: cx + size * 0.24, y: cy + size * 0.08, c1: '#2563eb', c2: '#0f172a' },
    { x: cx - size * 0.14, y: cy + size * 0.24, c1: '#0ea5e9', c2: '#ffffff' },
    { x: cx + size * 0.14, y: cy - size * 0.24, c1: '#f59e0b', c2: '#0f172a' },
  ];
  for (const m of matPositions) {
    ctx.fillStyle = m.c2;
    ctx.fillRect(m.x - 24, m.y - 12, 48, 24);
    ctx.fillStyle = m.c1;
    ctx.fillRect(m.x - 24, m.y - 12, 16, 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 8px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('UNISEATS', m.x + 8, m.y);
  }

  // Central Pitch Square with 5 visible practice/match clay strips
  const squareW = size * 0.11;
  const squareH = size * 0.15;
  ctx.fillStyle = '#75b855';
  ctx.fillRect(cx - squareW / 2, cy - squareH / 2, squareW, squareH);

  for (const offset of [-0.038, -0.019, 0.019, 0.038]) {
    ctx.fillStyle = 'rgba(218, 200, 152, 0.58)';
    ctx.fillRect(
      cx + offset * size - size * 0.007,
      cy - squareH * 0.46,
      size * 0.014,
      squareH * 0.92,
    );
  }

  // Center Active 22-yard Match Pitch
  const pitchW = size * 0.022;
  const pitchH = size * 0.14;
  const grad = ctx.createLinearGradient(cx - pitchW / 2, 0, cx + pitchW / 2, 0);
  grad.addColorStop(0, '#cbb482');
  grad.addColorStop(0.5, '#e8d7ad');
  grad.addColorStop(1, '#c4ac77');
  ctx.fillStyle = grad;
  ctx.fillRect(cx - pitchW / 2, cy - pitchH / 2, pitchW, pitchH);

  rctx.fillStyle = '#f2f2f2';
  rctx.fillRect(
    rcx - (pitchW / size) * roughSize * 0.5,
    rcy - (pitchH / size) * roughSize * 0.5,
    (pitchW / size) * roughSize,
    (pitchH / size) * roughSize,
  );

  for (const dir of [-1, 1]) {
    for (const side of [-1, 1]) {
      const markGrad = ctx.createRadialGradient(
        cx + side * pitchW * 0.25,
        cy + dir * pitchH * 0.32,
        1,
        cx + side * pitchW * 0.25,
        cy + dir * pitchH * 0.32,
        pitchW * 0.4,
      );
      markGrad.addColorStop(0, 'rgba(115, 92, 56, 0.45)');
      markGrad.addColorStop(1, 'rgba(115, 92, 56, 0)');
      ctx.fillStyle = markGrad;
      ctx.fillRect(cx - pitchW / 2, cy - pitchH / 2, pitchW, pitchH);
    }
  }

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.lineWidth = 1.6;
  for (const dir of [-1, 1]) {
    const bowlingY = cy + dir * (pitchH * 0.43);
    const poppingY = cy + dir * (pitchH * 0.36);

    ctx.beginPath();
    ctx.moveTo(cx - pitchW * 0.78, bowlingY);
    ctx.lineTo(cx + pitchW * 0.78, bowlingY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - pitchW * 1.18, poppingY);
    ctx.lineTo(cx + pitchW * 1.18, poppingY);
    ctx.stroke();

    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * pitchW * 0.72, bowlingY - dir * 5);
      ctx.lineTo(cx + side * pitchW * 0.72, poppingY + dir * 6);
      ctx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 4;

  const bumpSize = 256;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = bumpSize;
  bumpCanvas.height = bumpSize;
  const bctx = bumpCanvas.getContext('2d')!;
  const imgData = bctx.createImageData(bumpSize, bumpSize);
  for (let i = 0; i < imgData.data.length; i += 4) {
    const v = 105 + Math.floor(rand() * 65);
    imgData.data[i] = v;
    imgData.data[i + 1] = v;
    imgData.data[i + 2] = v;
    imgData.data[i + 3] = 255;
  }
  bctx.putImageData(imgData, 0, 0);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(24, 24);

  return { map, roughnessMap, bumpMap };
}

/**
 * Generates realistic packed stadium seat-map textures:
 * - For Narendra Modi Stadium (`Upper`): authentic Royal Blue + Saffron-Orange & Gold Chevron mosaic!
 * - For Lower Tiers & all other venues: vivid packed crowd dots + team-colored seats + lettering!
 */
export function createSectionSeatMapTexture(
  section: SectionConfig,
  seats: SeatRecord[],
  startIdx: number,
  colors: {
    available: string;
    vip: string;
    occupied: string;
    letter: string;
  },
  isMoteraUpperChevron = false,
): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isMoteraUpperChevron ? '#172554' : '#121926';
  ctx.fillRect(0, 0, w, h);

  const cellW = w / section.cols;
  const cellH = h / section.rows;

  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let r = 0; r < section.rows; r++) {
    ctx.fillRect(0, r * cellH, w, Math.max(1, cellH * 0.2));
  }

  for (let r = 0; r < section.rows; r++) {
    const y = r * cellH + cellH * 0.24;
    const rowNorm = r / Math.max(1, section.rows - 1);
    for (let c = 0; c < section.cols; c++) {
      const seat = seats[startIdx + r * section.cols + c];
      if (!seat) continue;

      const isLetter = isLetterPixel(section.lettering, r, c, section.rows, section.cols);

      if (isLetter) {
        ctx.fillStyle = colors.letter;
      } else if (isMoteraUpperChevron) {
        // Real Motera Upper Tier chevron zigzag pattern: royal blue base + saffron & gold triangles!
        const colNorm = c / Math.max(1, section.cols - 1);
        const tri = Math.abs(colNorm - 0.5) * 2.0; // 0 in center, 1 at edges
        const band = Math.abs(rowNorm - tri);
        if (seat.status === 'occupied') {
          ctx.fillStyle = band < 0.18 ? '#f97316' : band < 0.32 ? '#facc15' : '#1e40af';
        } else {
          ctx.fillStyle = band < 0.18 ? '#fb923c' : band < 0.32 ? '#fde047' : '#2563eb';
        }
      } else if (seat.status === 'occupied') {
        // Packed real-world crowd speckle blend
        const crowdRoll = (r * 13 + c * 7) % 5;
        ctx.fillStyle =
          crowdRoll === 0
            ? '#f8fafc'
            : crowdRoll === 1
              ? colors.available
              : crowdRoll === 2
                ? '#fbbf24'
                : '#334155';
      } else if (section.tier === 'Pavilion') {
        ctx.fillStyle = colors.vip;
      } else {
        ctx.fillStyle = colors.available;
      }

      ctx.fillRect(
        c * cellW + cellW * 0.1,
        y,
        Math.max(1.5, cellW * 0.8),
        Math.max(1.5, cellH * 0.66),
      );
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createWeatheredConcreteTexture(
  baseHex = '#141c29',
  lineHex = '#1e293b',
  repeatX = 24,
  repeatY = 8,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  let seed = 707;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < 1200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = lineHex;
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    const p = (i / 4) * size;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSeatGrainBumpTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  let seed = 31415;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 115 + Math.floor(rand() * 32);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

export function createSeatDetailTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
  for (let x = 16; x < size; x += 16) {
    ctx.fillRect(x, 8, 3, size - 16);
  }
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, size - 20, size - 20);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBoundarySponsorTexture(accentColor: string): THREE.CanvasTexture {
  const w = 256;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, w, 7);
  ctx.fillRect(0, h - 7, w, 7);

  ctx.font = '800 24px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('UNISEATS  4 · 6', w / 2, h / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createScoreboardTexture(match: MatchInfo): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#09111f');
  bg.addColorStop(1, '#04070e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = match.homeColor;
  ctx.fillRect(0, 0, w, 14);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 14, w, 72);

  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'left';
  ctx.fillText(match.venue.toUpperCase(), 38, 60);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('LIVE · MATCHDAY', w - 38, 60);

  ctx.textAlign = 'center';
  ctx.font = '800 88px "Inter", sans-serif';
  ctx.fillStyle = '#f1f5f9';
  ctx.fillText(`${match.homeShort}  186/2`, w / 2, 225);

  ctx.font = '700 36px "JetBrains Mono", monospace';
  ctx.fillStyle = '#38bdf8';
  ctx.fillText(`OVERS 17.4  ·  CRR 10.52  ·  vs ${match.awayShort}`, w / 2, 295);

  ctx.fillStyle = '#111827';
  ctx.fillRect(38, 348, w - 76, 114);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(38, 348, w - 76, 114);

  ctx.textAlign = 'left';
  ctx.font = '700 30px "JetBrains Mono", monospace';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('BATTER 1*   84 (46)', 70, 396);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('BATTER 2    49 (27)', 70, 440);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#34d399';
  ctx.fillText('PROJECTED: 218', w - 70, 418);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1);
  }
  for (let x = 0; x < w; x += 4) {
    ctx.fillRect(x, 0, 1, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyscraperFacadeTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c1018';
  ctx.fillRect(0, 0, w, h);

  let seed = 9001;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const cols = 8;
  const rows = 22;
  const cellW = w / cols;
  const cellH = h / rows;

  for (let r = 0; r < rows; r++) {
    const floorLitProb = 0.25 + rand() * 0.4;
    for (let c = 0; c < cols; c++) {
      if (rand() < floorLitProb) {
        const tint = rand();
        ctx.fillStyle =
          tint < 0.72
            ? 'rgba(255, 224, 165, 0.88)'
            : tint < 0.92
              ? 'rgba(220, 238, 255, 0.8)'
              : 'rgba(253, 186, 116, 0.85)';
        ctx.fillRect(c * cellW + 2, r * cellH + 2, cellW - 4, cellH - 4);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSurroundingsTexture(
  environment: SurroundingEnvironment = 'city',
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = environment === 'mountains' ? '#05080d' : '#06070a';
  ctx.fillRect(0, 0, size, size);

  // Warm paved stadium campus plaza & street lights around outer apron
  const plazaGrad = ctx.createRadialGradient(cx, cy, size * 0.08, cx, cy, size * 0.23);
  plazaGrad.addColorStop(0, 'rgba(255, 215, 175, 0.62)');
  plazaGrad.addColorStop(0.35, 'rgba(240, 185, 130, 0.36)');
  plazaGrad.addColorStop(0.66, 'rgba(140, 100, 72, 0.16)');
  plazaGrad.addColorStop(1, 'rgba(6, 7, 10, 0)');
  ctx.fillStyle = plazaGrad;
  ctx.fillRect(0, 0, size, size);

  // Circular plaza roundabouts matching aerial photo
  for (const [rx, ry] of [
    [cx - size * 0.12, cy + size * 0.08],
    [cx + size * 0.05, cy + size * 0.135],
  ]) {
    ctx.fillStyle = 'rgba(42, 68, 38, 0.9)';
    ctx.beginPath();
    ctx.arc(rx, ry, size * 0.012, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 224, 170, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  let seed = environment === 'coastal' ? 108 : environment === 'mountains' ? 77 : 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  if (environment === 'coastal') {
    const seaGrad = ctx.createLinearGradient(0, 0, size * 0.36, 0);
    seaGrad.addColorStop(0, '#020b18');
    seaGrad.addColorStop(0.72, '#061a33');
    seaGrad.addColorStop(1, '#04060a');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, 0, size * 0.36, size);

    ctx.strokeStyle = 'rgba(253, 224, 71, 0.42)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(size * 0.34, 0);
    ctx.bezierCurveTo(size * 0.31, size * 0.35, size * 0.36, size * 0.65, size * 0.33, size);
    ctx.stroke();
  } else if (environment === 'city') {
    // Glowing golden-amber arterial city roads & intersections
    ctx.strokeStyle = 'rgba(255, 195, 120, 0.22)';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 32; i++) {
      const pos = (i / 32) * size;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos + (rand() - 0.5) * 60, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(size, pos + (rand() - 0.5) * 60);
      ctx.stroke();
    }
  }

  const dotCount = environment === 'mountains' ? 1200 : 4500;
  for (let i = 0; i < dotCount; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = (0.14 + Math.pow(rand(), 0.72) * 0.36) * size;
    const x = cx + Math.cos(angle) * dist;
    const y = cy + Math.sin(angle) * dist;

    if (environment === 'coastal' && x < size * 0.32) continue;

    const edgeFade = Math.max(0, 1 - dist / (size * 0.5));
    const brightness = (0.28 + rand() * 0.72) * edgeFade;
    const radius = 0.6 + rand() * 1.5;

    const paletteRoll = rand();
    if (paletteRoll < 0.7) {
      ctx.fillStyle = `rgba(255, 208, 140, ${brightness})`;
    } else if (paletteRoll < 0.92) {
      ctx.fillStyle = `rgba(225, 240, 255, ${brightness * 0.85})`;
    } else {
      ctx.fillStyle = `rgba(251, 146, 60, ${brightness * 0.75})`;
    }

    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createLedRibbonTexture(
  bannerText: string,
  accentColor = '#f59e0b',
): THREE.CanvasTexture {
  const width = 1024;
  const height = 64;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090b10';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 3, width, 3);
  ctx.fillRect(0, height - 6, width, 3);

  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fef3c7';

  const repeated = `${bannerText}${bannerText}${bannerText}`;
  ctx.fillText(repeated, 14, height / 2 + 1);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  for (let y = 0; y < height; y += 3) {
    ctx.fillRect(0, y, width, 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(4, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
