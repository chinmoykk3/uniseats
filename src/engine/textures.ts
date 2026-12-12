import * as THREE from 'three';
import { isLetterPixel } from '../data/pixelFont';
import { MatchInfo, SeatRecord, SectionConfig, SurroundingEnvironment } from '../types/stadium';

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

  ctx.fillStyle = '#205322';
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#cfcfcf';
  rctx.fillRect(0, 0, roughSize, roughSize);

  const ringCount = 18;
  for (let i = ringCount; i >= 1; i--) {
    const r = (i / ringCount) * (size * 0.49);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? '#2f6e2b' : '#245a22';
    ctx.fill();

    const rr = (i / ringCount) * (roughSize * 0.49);
    rctx.beginPath();
    rctx.arc(rcx, rcy, rr, 0, Math.PI * 2);
    rctx.fillStyle = i % 2 === 0 ? '#8c8c8c' : '#dcdcdc';
    rctx.fill();
  }

  ctx.save();
  ctx.globalAlpha = 0.065;
  for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 24) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, size * 0.49, angle, angle + Math.PI / 48);
    ctx.closePath();
    ctx.fillStyle = '#bef264';
    ctx.fill();
  }
  ctx.restore();

  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  ctx.save();
  for (let i = 0; i < 8000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(180,240,120,0.04)' : 'rgba(8,25,8,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();

  const boundaryR = size * 0.435;
  ctx.beginPath();
  ctx.arc(cx, cy, boundaryR, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const thirtyYardR = size * 0.175;
  const pitchHalfLen = size * 0.06;
  ctx.beginPath();
  ctx.arc(cx, cy - pitchHalfLen, thirtyYardR, Math.PI, 0);
  ctx.arc(cx, cy + pitchHalfLen, thirtyYardR, 0, Math.PI);
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Subtle painted outfield turf stencil markings (authentic broadcast ground detail)
  ctx.save();
  ctx.font = '800 22px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillText('UNISEATS', cx - size * 0.24, cy);
  ctx.fillText('UNISEATS', cx + size * 0.24, cy);
  ctx.restore();

  const squareW = size * 0.098;
  const squareH = size * 0.148;
  ctx.fillStyle = '#3b682e';
  ctx.fillRect(cx - squareW / 2, cy - squareH / 2, squareW, squareH);

  ctx.fillStyle = 'rgba(184, 168, 120, 0.34)';
  for (const offset of [-0.034, -0.017, 0.017, 0.034]) {
    ctx.fillRect(
      cx + offset * size - size * 0.006,
      cy - squareH * 0.46,
      size * 0.012,
      squareH * 0.92,
    );
  }

  const pitchW = size * 0.022;
  const pitchH = size * 0.138;
  const grad = ctx.createLinearGradient(cx - pitchW / 2, 0, cx + pitchW / 2, 0);
  grad.addColorStop(0, '#b59f6d');
  grad.addColorStop(0.5, '#d7c494');
  grad.addColorStop(1, '#b19a67');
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
      markGrad.addColorStop(0, 'rgba(105, 82, 46, 0.52)');
      markGrad.addColorStop(1, 'rgba(105, 82, 46, 0)');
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
 * Generates a crisp lightweight CanvasTexture representing a section's entire seat grid
 * (including availability dots, stand lettering like MOTERA/INDIA, and concrete steps)
 * so Overview & distant stands render at 60 FPS with tiny triangle counts.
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
): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#121926';
  ctx.fillRect(0, 0, w, h);

  const cellW = w / section.cols;
  const cellH = h / section.rows;

  // Subtle horizontal concrete riser lines
  ctx.fillStyle = '#0c111a';
  for (let r = 0; r < section.rows; r++) {
    ctx.fillRect(0, r * cellH, w, Math.max(1, cellH * 0.22));
  }

  for (let r = 0; r < section.rows; r++) {
    const y = r * cellH + cellH * 0.28;
    for (let c = 0; c < section.cols; c++) {
      const seat = seats[startIdx + r * section.cols + c];
      if (!seat) continue;
      const isLetter = isLetterPixel(section.lettering, r, c, section.rows, section.cols);
      if (isLetter) {
        ctx.fillStyle = colors.letter;
      } else if (seat.status === 'occupied') {
        ctx.fillStyle = colors.occupied;
      } else if (section.tier === 'Pavilion') {
        ctx.fillStyle = colors.vip;
      } else {
        ctx.fillStyle = colors.available;
      }
      ctx.fillRect(
        c * cellW + cellW * 0.12,
        y,
        Math.max(1.5, cellW * 0.76),
        Math.max(1.5, cellH * 0.62),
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

/**
 * Generates subtle molded ribbing & cushion seam detail for close-up seat realism.
 */
export function createSeatDetailTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, size, size);

  // Subtle vertical ventilated backrest ribbing
  ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
  for (let x = 16; x < size; x += 16) {
    ctx.fillRect(x, 8, 3, size - 16);
  }
  // Subtle top handle/number plate indentation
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

  ctx.fillStyle = '#0b101b';
  ctx.fillRect(0, 0, w, h);

  let seed = 9001;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const cols = 8;
  const rows = 20;
  const cellW = w / cols;
  const cellH = h / rows;

  for (let r = 0; r < rows; r++) {
    const floorLitProb = 0.28 + rand() * 0.45;
    for (let c = 0; c < cols; c++) {
      if (rand() < floorLitProb) {
        const tint = rand();
        ctx.fillStyle =
          tint < 0.65
            ? 'rgba(255, 224, 160, 0.85)'
            : tint < 0.9
              ? 'rgba(186, 230, 253, 0.8)'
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

  ctx.fillStyle = environment === 'mountains' ? '#05080d' : '#04060a';
  ctx.fillRect(0, 0, size, size);

  const plazaGrad = ctx.createRadialGradient(cx, cy, size * 0.085, cx, cy, size * 0.23);
  plazaGrad.addColorStop(0, 'rgba(255, 195, 145, 0.48)');
  plazaGrad.addColorStop(0.32, 'rgba(251, 168, 110, 0.32)');
  plazaGrad.addColorStop(0.62, 'rgba(180, 110, 72, 0.14)');
  plazaGrad.addColorStop(1, 'rgba(4, 6, 10, 0)');
  ctx.fillStyle = plazaGrad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const pr = size * 0.108;
    const px = cx + Math.cos(a) * pr;
    const py = cy + Math.sin(a) * pr;
    const pool = ctx.createRadialGradient(px, py, 1, px, py, size * 0.025);
    pool.addColorStop(0, 'rgba(255, 222, 175, 0.55)');
    pool.addColorStop(1, 'rgba(255, 180, 120, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(px, py, size * 0.025, 0, Math.PI * 2);
    ctx.fill();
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
    ctx.strokeStyle = 'rgba(255, 200, 130, 0.11)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 28; i++) {
      const pos = (i / 28) * size;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos + (rand() - 0.5) * 50, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(size, pos + (rand() - 0.5) * 50);
      ctx.stroke();
    }
  }

  const dotCount = environment === 'mountains' ? 1200 : 3500;
  for (let i = 0; i < dotCount; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = (0.14 + Math.pow(rand(), 0.72) * 0.36) * size;
    const x = cx + Math.cos(angle) * dist;
    const y = cy + Math.sin(angle) * dist;

    if (environment === 'coastal' && x < size * 0.32) continue;

    const edgeFade = Math.max(0, 1 - dist / (size * 0.5));
    const brightness = (0.25 + rand() * 0.75) * edgeFade;
    const radius = 0.6 + rand() * 1.4;

    const paletteRoll = rand();
    if (paletteRoll < 0.65) {
      ctx.fillStyle = `rgba(255, 210, 145, ${brightness})`;
    } else if (paletteRoll < 0.9) {
      ctx.fillStyle = `rgba(225, 240, 255, ${brightness * 0.85})`;
    } else {
      ctx.fillStyle = `rgba(56, 189, 248, ${brightness * 0.7})`;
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
