import * as THREE from 'three';

/**
 * Generates a realistic cricket outfield + 22-yard pitch + 30-yard circle CanvasTexture.
 */
export function createCricketOutfieldTexture(): THREE.CanvasTexture {
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  // Base deep lush grass
  ctx.fillStyle = '#2d6a2e';
  ctx.fillRect(0, 0, size, size);

  // Concentric mowed rings
  const ringCount = 16;
  for (let i = ringCount; i >= 1; i--) {
    const r = (i / ringCount) * (size * 0.49);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? '#3a7d34' : '#32712e';
    ctx.fill();
  }

  // Subtle radial mowing stripes
  ctx.save();
  ctx.globalAlpha = 0.08;
  for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 18) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, size * 0.49, angle, angle + Math.PI / 36);
    ctx.closePath();
    ctx.fillStyle = '#a3e635';
    ctx.fill();
  }
  ctx.restore();

  // Outer boundary cushion line (radius ~74m out of 84m -> 0.44 * size)
  const boundaryR = size * 0.435;
  ctx.beginPath();
  ctx.arc(cx, cy, boundaryR, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // 30-yard fielding restriction circle (stadium-shaped oval around the two wickets)
  const thirtyYardR = size * 0.175;
  const pitchHalfLen = size * 0.06;
  ctx.beginPath();
  ctx.arc(cx, cy - pitchHalfLen, thirtyYardR, Math.PI, 0);
  ctx.arc(cx, cy + pitchHalfLen, thirtyYardR, 0, Math.PI);
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Central Pitch Square (multiple practice/match strips)
  const squareW = size * 0.095;
  const squareH = size * 0.145;
  ctx.fillStyle = '#4e7d37';
  ctx.fillRect(cx - squareW / 2, cy - squareH / 2, squareW, squareH);

  // Subtle side pitches
  ctx.fillStyle = 'rgba(180, 165, 115, 0.28)';
  for (const offset of [-0.032, -0.016, 0.016, 0.032]) {
    ctx.fillRect(
      cx + offset * size - size * 0.006,
      cy - squareH * 0.46,
      size * 0.012,
      squareH * 0.92,
    );
  }

  // Center Active Match Pitch (22 yards)
  const pitchW = size * 0.021;
  const pitchH = size * 0.135;
  const grad = ctx.createLinearGradient(cx - pitchW / 2, 0, cx + pitchW / 2, 0);
  grad.addColorStop(0, '#c2ad7a');
  grad.addColorStop(0.5, '#d8c593');
  grad.addColorStop(1, '#bfa874');
  ctx.fillStyle = grad;
  ctx.fillRect(cx - pitchW / 2, cy - pitchH / 2, pitchW, pitchH);

  // Crease markings at both ends
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = 2.2;
  for (const dir of [-1, 1]) {
    const bowlingY = cy + dir * (pitchH * 0.43);
    const poppingY = cy + dir * (pitchH * 0.36);

    // Bowling crease
    ctx.beginPath();
    ctx.moveTo(cx - pitchW * 0.75, bowlingY);
    ctx.lineTo(cx + pitchW * 0.75, bowlingY);
    ctx.stroke();

    // Popping crease
    ctx.beginPath();
    ctx.moveTo(cx - pitchW * 1.15, poppingY);
    ctx.lineTo(cx + pitchW * 1.15, poppingY);
    ctx.stroke();

    // Return creases
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * pitchW * 0.72, bowlingY - dir * 10);
      ctx.lineTo(cx + side * pitchW * 0.72, poppingY + dir * 12);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * Generates an atmospheric Ahmedabad night city-lights grid around the stadium.
 */
export function createCityLightsTexture(): THREE.CanvasTexture {
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#04060a';
  ctx.fillRect(0, 0, size, size);

  // Outer radial plaza glow around stadium
  const plazaGrad = ctx.createRadialGradient(cx, cy, size * 0.12, cx, cy, size * 0.25);
  plazaGrad.addColorStop(0, 'rgba(255, 190, 120, 0.26)');
  plazaGrad.addColorStop(0.5, 'rgba(180, 120, 70, 0.11)');
  plazaGrad.addColorStop(1, 'rgba(4, 6, 10, 0)');
  ctx.fillStyle = plazaGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle Sabarmati river dark ribbon to the east
  ctx.beginPath();
  ctx.moveTo(size * 0.74, 0);
  ctx.bezierCurveTo(size * 0.78, size * 0.35, size * 0.71, size * 0.65, size * 0.76, size);
  ctx.lineWidth = size * 0.05;
  ctx.strokeStyle = '#020408';
  ctx.stroke();

  // Deterministic city road grid & light clusters
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // Arterial roads
  ctx.strokeStyle = 'rgba(255, 200, 130, 0.08)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 28; i++) {
    const pos = (i / 28) * size;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos + (rand() - 0.5) * 90, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos + (rand() - 0.5) * 90);
    ctx.stroke();
  }

  // City light dots outside the stadium footprint
  for (let i = 0; i < 6500; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = (0.14 + Math.pow(rand(), 0.72) * 0.36) * size;
    const x = cx + Math.cos(angle) * dist;
    const y = cy + Math.sin(angle) * dist;

    // Fade near outer edge
    const edgeFade = Math.max(0, 1 - dist / (size * 0.5));
    const brightness = (0.25 + rand() * 0.75) * edgeFade;
    const radius = 0.8 + rand() * 2.1;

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

/**
 * Generates an animated scrolling LED ribbon banner texture.
 */
export function createLedRibbonTexture(
  bannerText: string,
  accentColor = '#f59e0b',
): THREE.CanvasTexture {
  const width = 2048;
  const height = 96;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090b10';
  ctx.fillRect(0, 0, width, height);

  // Top & bottom thin accent lines
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 4, width, 4);
  ctx.fillRect(0, height - 8, width, 4);

  // Scrolling bold LED typography
  ctx.font = '700 40px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fef3c7';

  const repeated = `${bannerText}${bannerText}${bannerText}`;
  ctx.fillText(repeated, 20, height / 2 + 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(4, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
