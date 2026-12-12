import * as THREE from 'three';
import {
  OVAL_SCALE_X,
  OVAL_SCALE_Z,
  polarToOval,
} from '../data/stadiumData';
import { MatchInfo, SeatRecord, SectionConfig } from '../types/stadium';
import {
  createCityLightsTexture,
  createCricketOutfieldTexture,
  createLedRibbonTexture,
} from './textures';

export interface BuiltStadium {
  root: THREE.Group;
  seatMesh: THREE.InstancedMesh;
  sectionHitMeshes: THREE.Mesh[];
  ledTextures: THREE.CanvasTexture[];
  roofLightMaterial: THREE.MeshStandardMaterial;
  cityGroundMaterial: THREE.MeshBasicMaterial;
  roofCanopyMaterial: THREE.MeshStandardMaterial;
  pitchSpotLights: THREE.SpotLight[];
  ambientLight: THREE.AmbientLight;
  hemiLight: THREE.HemisphereLight;
  sunLight: THREE.DirectionalLight;
}

// Seat color palette
export const COLOR_AVAILABLE_OVERVIEW = new THREE.Color('#1a5c5b');
export const COLOR_AVAILABLE_ACTIVE = new THREE.Color('#2dd4bf');
export const COLOR_OCCUPIED = new THREE.Color('#1c2431');
export const COLOR_OCCUPIED_DIM = new THREE.Color('#131922');
export const COLOR_LETTER_ACCENT = new THREE.Color('#f1f5f9');
export const COLOR_HOVERED = new THREE.Color('#fde047');
export const COLOR_SELECTED = new THREE.Color('#f59e0b');
export const COLOR_VIP_AVAILABLE = new THREE.Color('#38bdf8');

/**
 * Helper to create a stepped oval bowl shell between innerRadius and outerRadius.
 */
function createOvalTierMesh(
  innerR: number,
  outerR: number,
  baseY: number,
  topY: number,
  radialSegs: number,
  startAngle = 0,
  endAngle = Math.PI * 2,
  material: THREE.Material,
): THREE.Mesh {
  const angularSegs = Math.max(12, Math.round(((endAngle - startAngle) / (Math.PI * 2)) * 120));
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= radialSegs; r++) {
    const rt = r / radialSegs;
    const rad = innerR + rt * (outerR - innerR);
    const y = baseY + rt * (topY - baseY);

    for (let a = 0; a <= angularSegs; a++) {
      const at = a / angularSegs;
      const theta = startAngle + at * (endAngle - startAngle);
      const [x, py, z] = polarToOval(rad, theta, y);
      positions.push(x, py, z);
      uvs.push(at, rt);
    }
  }

  const rowStride = angularSegs + 1;
  for (let r = 0; r < radialSegs; r++) {
    for (let a = 0; a < angularSegs; a++) {
      const i0 = r * rowStride + a;
      const i1 = i0 + 1;
      const i2 = i0 + rowStride;
      const i3 = i2 + 1;
      indices.push(i0, i1, i2);
      indices.push(i1, i3, i2);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  const mesh = new THREE.Mesh(geom, material);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Helper to build an open-ended oval ribbon cylinder (for LED fascia & perimeter walls).
 */
function createOvalBandMesh(
  radius: number,
  bottomY: number,
  topY: number,
  segments: number,
  material: THREE.Material,
  inwardFacing = true,
): THREE.Mesh {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const theta = u * Math.PI * 2;
    const [x, , z] = polarToOval(radius, theta, 0);
    positions.push(x, bottomY, z);
    positions.push(x, topY, z);
    uvs.push(u, 0);
    uvs.push(u, 1);
  }

  for (let i = 0; i < segments; i++) {
    const b0 = i * 2;
    const t0 = b0 + 1;
    const b1 = b0 + 2;
    const t1 = b0 + 3;
    if (inwardFacing) {
      indices.push(b0, t0, b1);
      indices.push(t0, t1, b1);
    } else {
      indices.push(b0, b1, t0);
      indices.push(t0, b1, t1);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  return new THREE.Mesh(geom, material);
}

/**
 * Builds the entire Narendra Modi Stadium 3D scene graph.
 */
export function buildNarendraModiStadium(
  sections: SectionConfig[],
  seats: SeatRecord[],
  match: MatchInfo,
): BuiltStadium {
  const root = new THREE.Group();
  const ledTextures: THREE.CanvasTexture[] = [];
  const sectionHitMeshes: THREE.Mesh[] = [];

  // 1. Lighting Rig (Night Match default, adjustable for Day mode)
  const ambientLight = new THREE.AmbientLight('#94a3b8', 0.55);
  root.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight('#cbd5e1', '#1e293b', 0.65);
  root.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#fff7ed', 0.25);
  sunLight.position.set(160, 210, 90);
  root.add(sunLight);

  // Overhead stadium floodlight rig focused on pitch & bowl
  const pitchSpotLights: THREE.SpotLight[] = [];
  const spotAngles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
  for (const ang of spotAngles) {
    const [sx, sy, sz] = polarToOval(102, ang, 56);
    const spot = new THREE.SpotLight('#fff8eb', 2800, 320, Math.PI / 2.4, 0.55, 1.3);
    spot.position.set(sx, sy, sz);
    spot.target.position.set(0, 0, 0);
    root.add(spot);
    root.add(spot.target);
    pitchSpotLights.push(spot);
  }

  // 2. Surrounding Ahmedabad City Lights Ground Plane
  const cityTex = createCityLightsTexture();
  const cityGroundMaterial = new THREE.MeshBasicMaterial({
    map: cityTex,
    color: '#ffffff',
  });
  const cityGround = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), cityGroundMaterial);
  cityGround.rotation.x = -Math.PI / 2;
  cityGround.position.y = -0.5;
  root.add(cityGround);

  // Illuminated outer podium plaza ring around Narendra Modi Stadium
  const podiumMat = new THREE.MeshStandardMaterial({
    color: '#181f2c',
    roughness: 0.85,
    metalness: 0.15,
    emissive: '#3b2614',
    emissiveIntensity: 0.35,
  });
  const podiumRing = createOvalTierMesh(146, 178, -0.3, 0.2, 2, 0, Math.PI * 2, podiumMat);
  root.add(podiumRing);

  // 3. Cricket Outfield, Pitch, Crease & Stumps
  const outfieldTex = createCricketOutfieldTexture();
  const outfieldMat = new THREE.MeshStandardMaterial({
    map: outfieldTex,
    roughness: 0.88,
    metalness: 0.04,
  });
  const outfieldGeom = new THREE.CircleGeometry(84, 96);
  outfieldGeom.rotateX(-Math.PI / 2);
  outfieldGeom.scale(OVAL_SCALE_X, 1, OVAL_SCALE_Z);
  const outfield = new THREE.Mesh(outfieldGeom, outfieldMat);
  outfield.position.y = 0.02;
  root.add(outfield);

  // Wickets (3 stumps + bails at both ends of the 22-yard pitch)
  const stumpMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    emissive: '#e2e8f0',
    emissiveIntensity: 0.25,
    roughness: 0.3,
  });
  const stumpGeom = new THREE.CylinderGeometry(0.035, 0.035, 0.72, 8);
  for (const endZ of [-10.06, 10.06]) {
    for (const offsetX of [-0.11, 0, 0.11]) {
      const stump = new THREE.Mesh(stumpGeom, stumpMat);
      stump.position.set(offsetX, 0.36, endZ);
      root.add(stump);
    }
  }

  // Boundary cushion rope (subtle glowing line around r = 74m)
  const boundaryMat = new THREE.MeshStandardMaterial({
    color: '#0ea5e9',
    emissive: '#0284c7',
    emissiveIntensity: 0.7,
    roughness: 0.4,
  });
  const boundaryBand = createOvalBandMesh(74.2, 0.05, 0.38, 120, boundaryMat, false);
  root.add(boundaryBand);

  // Perimeter LED ad wall behind boundary
  const perimeterLedTex = createLedRibbonTexture(
    `UNISEATS • NARENDRA MODI STADIUM • ${match.homeShort} v ${match.awayShort} • `,
    '#38bdf8',
  );
  perimeterLedTex.repeat.set(6, 1);
  ledTextures.push(perimeterLedTex);
  const perimeterMat = new THREE.MeshBasicMaterial({
    map: perimeterLedTex,
    side: THREE.DoubleSide,
  });
  const perimeterWall = createOvalBandMesh(82.5, 0.1, 1.35, 120, perimeterMat, true);
  root.add(perimeterWall);

  // North & South Sightscreens
  const sightscreenMat = new THREE.MeshStandardMaterial({
    color: '#0b0f17',
    roughness: 0.7,
    emissive: '#0f172a',
    emissiveIntensity: 0.2,
  });
  for (const dir of [-1, 1]) {
    const screen = new THREE.Mesh(new THREE.BoxGeometry(16, 4.4, 0.6), sightscreenMat);
    screen.position.set(0, 2.3, dir * 82.8 * OVAL_SCALE_Z);
    root.add(screen);
  }

  // 4. Concrete Stadium Bowl Shells (Lower, Concourse, Upper, Main Pavilion)
  const concreteDarkMat = new THREE.MeshStandardMaterial({
    color: '#111827',
    roughness: 0.9,
    metalness: 0.1,
  });
  const concreteMidMat = new THREE.MeshStandardMaterial({
    color: '#172030',
    roughness: 0.85,
    metalness: 0.12,
  });

  // Lower tier concrete base
  root.add(createOvalTierMesh(84.5, 115.5, 2.2, 19.6, 18, 0, Math.PI * 2, concreteDarkMat));
  // Front wall around lower tier
  root.add(createOvalBandMesh(84.5, 0.0, 2.8, 120, concreteMidMat, true));

  // Middle concourse deck & corporate hospitality fascia
  root.add(createOvalTierMesh(114.2, 118.5, 19.8, 24.2, 2, 0, Math.PI * 2, concreteMidMat));

  // Main 360° animated LED fascia ribbon board between Lower & Upper tiers
  const mainLedTex = createLedRibbonTexture(match.ledBannerText, '#f59e0b');
  ledTextures.push(mainLedTex);
  const mainLedMat = new THREE.MeshBasicMaterial({
    map: mainLedTex,
    side: THREE.DoubleSide,
  });
  root.add(createOvalBandMesh(115.4, 20.6, 23.0, 140, mainLedMat, true));

  // Upper tier concrete base
  root.add(createOvalTierMesh(117.0, 152.5, 24.0, 47.4, 22, 0, Math.PI * 2, concreteDarkMat));

  // Exterior structural bowl shell & signature Y-shaped columns
  const outerShellMat = new THREE.MeshStandardMaterial({
    color: '#1b2434',
    roughness: 0.78,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });
  root.add(createOvalBandMesh(152.5, 0, 50.5, 96, outerShellMat, false));

  // Y-shaped support pillars around outer perimeter (signature Narendra Modi Stadium silhouette)
  const pillarMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.55,
    metalness: 0.35,
  });
  const pillarCount = 36;
  const stemGeom = new THREE.CylinderGeometry(0.65, 0.9, 26, 8);
  const armGeom = new THREE.CylinderGeometry(0.45, 0.55, 27, 8);
  for (let i = 0; i < pillarCount; i++) {
    const theta = (i / pillarCount) * Math.PI * 2;
    const [px, , pz] = polarToOval(155.5, theta, 0);
    const rotY = Math.atan2(-px, -pz);

    const pillarGroup = new THREE.Group();
    pillarGroup.position.set(px, 0, pz);
    pillarGroup.rotation.y = rotY;

    const stem = new THREE.Mesh(stemGeom, pillarMat);
    stem.position.y = 13;
    pillarGroup.add(stem);

    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(armGeom, pillarMat);
      arm.position.set(side * 3.4, 38, -0.5);
      arm.rotation.z = -side * 0.25;
      pillarGroup.add(arm);
    }

    root.add(pillarGroup);
  }

  // Main Pavilion 3rd-Tier VIP Deck on South side (-PI/6 to +PI/6)
  const pavilionMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.45,
    metalness: 0.4,
  });
  root.add(
    createOvalTierMesh(120, 140, 48.2, 55.2, 5, -Math.PI / 6, Math.PI / 6, pavilionMat),
  );
  // Glowing glass lounge fascia under Pavilion VIP Boxes
  const vipGlowMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0284c7',
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
  });
  const vipFacade = createOvalTierMesh(
    119.5,
    120.2,
    47.5,
    50.2,
    1,
    -Math.PI / 6,
    Math.PI / 6,
    vipGlowMat,
  );
  root.add(vipFacade);

  // 5. PTFE Membrane Roof Canopy + Iconic Continuous LED Floodlight Ring
  const roofCanopyMaterial = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    emissive: '#334155',
    emissiveIntensity: 0.32,
    roughness: 0.65,
    metalness: 0.1,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
  });
  root.add(createOvalTierMesh(104, 156, 57.5, 51.2, 6, 0, Math.PI * 2, roofCanopyMaterial));

  // Radial roof tension ribs
  const ribMat = new THREE.MeshStandardMaterial({
    color: '#64748b',
    metalness: 0.65,
    roughness: 0.35,
  });
  const ribCount = 36;
  const ribGeom = new THREE.BoxGeometry(0.45, 0.55, 52);
  for (let i = 0; i < ribCount; i++) {
    const theta = (i / ribCount) * Math.PI * 2;
    const [rx, , rz] = polarToOval(130, theta, 0);
    const rib = new THREE.Mesh(ribGeom, ribMat);
    rib.position.set(rx, 54.3, rz);
    rib.rotation.y = Math.atan2(-rx, -rz);
    rib.rotation.x = 0.12;
    root.add(rib);
  }

  // Continuous LED Floodlight Ring along inner roof edge (signature of Motera!)
  const roofLightMaterial = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#fffbeb',
    emissiveIntensity: 2.2,
    roughness: 0.2,
    side: THREE.DoubleSide,
  });
  root.add(createOvalBandMesh(104.2, 56.2, 57.6, 140, roofLightMaterial, true));

  // 6. Instanced 3D Seats (23,208 individual clickable seats)
  const seatGeom = new THREE.BoxGeometry(0.56, 0.42, 0.54);
  const seatMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.52,
    metalness: 0.12,
  });

  const seatMesh = new THREE.InstancedMesh(seatGeom, seatMat, seats.length);
  seatMesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);

  const dummy = new THREE.Object3D();
  for (let i = 0; i < seats.length; i++) {
    const seat = seats[i];
    dummy.position.set(seat.position[0], seat.position[1] - 0.95, seat.position[2]);
    dummy.rotation.set(0, seat.rotationY, 0);
    dummy.updateMatrix();
    seatMesh.setMatrixAt(i, dummy.matrix);

    if (seat.isLetterAccent) {
      seatMesh.setColorAt(i, COLOR_LETTER_ACCENT);
    } else if (seat.status === 'occupied') {
      seatMesh.setColorAt(i, COLOR_OCCUPIED);
    } else if (seat.sectionCode.startsWith('VIP')) {
      seatMesh.setColorAt(i, COLOR_VIP_AVAILABLE);
    } else {
      seatMesh.setColorAt(i, COLOR_AVAILABLE_OVERVIEW);
    }
  }
  seatMesh.instanceMatrix.needsUpdate = true;
  if (seatMesh.instanceColor) seatMesh.instanceColor.needsUpdate = true;
  root.add(seatMesh);

  // 7. Invisible Section Hit Meshes for fast overview hover/click picking
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  for (const sec of sections) {
    const hitMesh = createOvalTierMesh(
      sec.innerRadius - 1,
      sec.outerRadius + 1,
      sec.baseElevation + 0.4,
      sec.topElevation + 0.8,
      2,
      sec.startAngle,
      sec.endAngle,
      hitMat,
    );
    hitMesh.userData = { sectionId: sec.id };
    sectionHitMeshes.push(hitMesh);
    root.add(hitMesh);
  }

  return {
    root,
    seatMesh,
    sectionHitMeshes,
    ledTextures,
    roofLightMaterial,
    cityGroundMaterial,
    roofCanopyMaterial,
    pitchSpotLights,
    ambientLight,
    hemiLight,
    sunLight,
  };
}
