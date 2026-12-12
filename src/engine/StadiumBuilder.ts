import * as THREE from 'three';
import { polarToOval } from '../data/stadiumData';
import {
  MatchInfo,
  SeatRecord,
  SectionConfig,
  StadiumProfile,
} from '../types/stadium';
import {
  createCricketOutfieldTexture,
  createLedRibbonTexture,
  createSurroundingsTexture,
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
  colors: {
    availableOverview: THREE.Color;
    availableActive: THREE.Color;
    letterAccent: THREE.Color;
  };
}

export const COLOR_OCCUPIED = new THREE.Color('#1c2431');
export const COLOR_OCCUPIED_DIM = new THREE.Color('#131922');
export const COLOR_HOVERED = new THREE.Color('#fde047');
export const COLOR_SELECTED = new THREE.Color('#f59e0b');
export const COLOR_VIP_AVAILABLE = new THREE.Color('#38bdf8');

function createOvalTierMesh(
  innerR: number,
  outerR: number,
  baseY: number,
  topY: number,
  radialSegs: number,
  startAngle: number,
  endAngle: number,
  ovalScaleX: number,
  ovalScaleZ: number,
  material: THREE.Material,
): THREE.Mesh {
  const angularSegs = Math.max(
    12,
    Math.round(((endAngle - startAngle) / (Math.PI * 2)) * 120),
  );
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
      const [x, py, z] = polarToOval(rad, theta, y, ovalScaleX, ovalScaleZ);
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

function createOvalBandMesh(
  radius: number,
  bottomY: number,
  topY: number,
  segments: number,
  ovalScaleX: number,
  ovalScaleZ: number,
  material: THREE.Material,
  inwardFacing = true,
  startAngle = 0,
  endAngle = Math.PI * 2,
): THREE.Mesh {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const theta = startAngle + u * (endAngle - startAngle);
    const [x, , z] = polarToOval(radius, theta, 0, ovalScaleX, ovalScaleZ);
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
 * Adds 4 or 6 iconic stadium floodlight towers around the perimeter.
 */
function addFloodlightTowers(
  root: THREE.Group,
  profile: StadiumProfile,
  towerRadius: number,
  towerHeight: number,
  roofLightMaterial: THREE.MeshStandardMaterial,
  count = 4,
) {
  const mastMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    metalness: 0.7,
    roughness: 0.3,
  });
  const mastGeom = new THREE.CylinderGeometry(0.8, 1.8, towerHeight, 8);
  const headGeom = new THREE.BoxGeometry(10, 5.2, 1.2);

  const angleOffset = count === 4 ? Math.PI / 4 : 0;
  for (let i = 0; i < count; i++) {
    const theta = angleOffset + (i / count) * Math.PI * 2;
    const [tx, , tz] = polarToOval(
      towerRadius,
      theta,
      0,
      profile.ovalScaleX,
      profile.ovalScaleZ,
    );
    const rotY = Math.atan2(-tx, -tz);

    const towerGroup = new THREE.Group();
    towerGroup.position.set(tx, 0, tz);
    towerGroup.rotation.y = rotY;

    const mast = new THREE.Mesh(mastGeom, mastMat);
    mast.position.y = towerHeight / 2;
    towerGroup.add(mast);

    const head = new THREE.Mesh(headGeom, roofLightMaterial);
    head.position.set(0, towerHeight + 1.5, 1.4);
    head.rotation.x = 0.45;
    towerGroup.add(head);

    root.add(towerGroup);
  }
}

/**
 * Adds Himalayan / hill ridge silhouettes for mountain-framed stadiums (Dharamshala, Guwahati, Pune).
 */
function addMountainBackdrop(root: THREE.Group, isDharamshala: boolean) {
  const mountainMat = new THREE.MeshStandardMaterial({
    color: isDharamshala ? '#1e293b' : '#111827',
    roughness: 0.92,
    metalness: 0.05,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    emissive: '#475569',
    emissiveIntensity: 0.25,
    roughness: 0.7,
  });

  const peakCount = 16;
  for (let i = 0; i < peakCount; i++) {
    const theta = Math.PI * 0.55 + (i / peakCount) * Math.PI * 0.9;
    const dist = 340 + (i % 3) * 45;
    const px = Math.sin(theta) * dist;
    const pz = Math.cos(theta) * dist;
    const height = (isDharamshala ? 115 : 75) + ((i * 29) % 55);
    const radius = 85 + ((i * 17) % 35);

    const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 6), mountainMat);
    cone.position.set(px, height / 2 - 2, pz);
    cone.rotation.y = i * 0.7;
    root.add(cone);

    if (isDharamshala) {
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(radius * 0.38, height * 0.38, 6),
        snowMat,
      );
      cap.position.set(px, height * 0.81 - 2, pz);
      cap.rotation.y = i * 0.7;
      root.add(cap);
    }
  }
}

/**
 * Builds a parameterized 3D stadium matching the given Indian StadiumProfile.
 */
export function buildIndianStadium(
  profile: StadiumProfile,
  sections: SectionConfig[],
  seats: SeatRecord[],
  match: MatchInfo,
): BuiltStadium {
  const root = new THREE.Group();
  const ledTextures: THREE.CanvasTexture[] = [];
  const sectionHitMeshes: THREE.Mesh[] = [];

  const s = profile.bowlScale;
  const ox = profile.ovalScaleX;
  const oz = profile.ovalScaleZ;

  // 1. Lighting Rig
  const ambientLight = new THREE.AmbientLight('#94a3b8', 0.55);
  root.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight('#cbd5e1', '#1e293b', 0.65);
  root.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#fff7ed', 0.25);
  sunLight.position.set(160, 210, 90);
  root.add(sunLight);

  const pitchSpotLights: THREE.SpotLight[] = [];
  const spotAngles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
  for (const ang of spotAngles) {
    const [sx, sy, sz] = polarToOval(102 * s, ang, 58 * s, ox, oz);
    const spot = new THREE.SpotLight('#fff8eb', 2800, 340, Math.PI / 2.3, 0.55, 1.3);
    spot.position.set(sx, sy, sz);
    spot.target.position.set(0, 0, 0);
    root.add(spot);
    root.add(spot.target);
    pitchSpotLights.push(spot);
  }

  // 2. Surrounding Terrain (City lights / Coastal Marine Drive / Mountain Valley)
  const surroundingsTex = createSurroundingsTexture(profile.environment);
  const cityGroundMaterial = new THREE.MeshBasicMaterial({
    map: surroundingsTex,
    color: '#ffffff',
  });
  const cityGround = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500), cityGroundMaterial);
  cityGround.rotation.x = -Math.PI / 2;
  cityGround.position.y = -0.5;
  root.add(cityGround);

  if (profile.environment === 'mountains') {
    addMountainBackdrop(root, profile.id === 'hpca-dharamshala');
  }

  const podiumMat = new THREE.MeshStandardMaterial({
    color: '#181f2c',
    roughness: 0.85,
    metalness: 0.15,
    emissive: profile.accentColor,
    emissiveIntensity: 0.12,
  });
  const outerBaseR = (profile.hasUpperTier ? 152 : 126) * s;
  root.add(
    createOvalTierMesh(
      outerBaseR - 6 * s,
      outerBaseR + 24 * s,
      -0.3,
      0.2,
      2,
      0,
      Math.PI * 2,
      ox,
      oz,
      podiumMat,
    ),
  );

  // 3. Cricket Outfield, Pitch, Stumps, Boundary & Sightscreens
  const outfieldTex = createCricketOutfieldTexture();
  const outfieldMat = new THREE.MeshStandardMaterial({
    map: outfieldTex,
    roughness: 0.88,
    metalness: 0.04,
  });
  const outfieldRadius = 84 * s;
  const outfieldGeom = new THREE.CircleGeometry(outfieldRadius, 96);
  outfieldGeom.rotateX(-Math.PI / 2);
  outfieldGeom.scale(ox, 1, oz);
  const outfield = new THREE.Mesh(outfieldGeom, outfieldMat);
  outfield.position.y = 0.02;
  root.add(outfield);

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

  const boundaryMat = new THREE.MeshStandardMaterial({
    color: profile.accentColor,
    emissive: profile.accentColor,
    emissiveIntensity: 0.65,
    roughness: 0.4,
  });
  root.add(
    createOvalBandMesh(74.2 * s, 0.05, 0.38, 120, ox, oz, boundaryMat, false),
  );

  const perimeterLedTex = createLedRibbonTexture(
    `UNISEATS • ${profile.name.toUpperCase()} • ${match.homeShort} v ${match.awayShort} • `,
    profile.accentColor,
  );
  perimeterLedTex.repeat.set(6, 1);
  ledTextures.push(perimeterLedTex);
  const perimeterMat = new THREE.MeshBasicMaterial({
    map: perimeterLedTex,
    side: THREE.DoubleSide,
  });
  root.add(
    createOvalBandMesh(82.5 * s, 0.1, 1.35, 120, ox, oz, perimeterMat, true),
  );

  const sightscreenMat = new THREE.MeshStandardMaterial({
    color: '#0b0f17',
    roughness: 0.7,
    emissive: '#0f172a',
    emissiveIntensity: 0.2,
  });
  for (const dir of [-1, 1]) {
    const screen = new THREE.Mesh(new THREE.BoxGeometry(15 * s, 4.2, 0.6), sightscreenMat);
    screen.position.set(0, 2.2, dir * 82.8 * s * oz);
    root.add(screen);
  }

  // 4. Concrete Bowl Tiers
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

  const lowerInnerR = 84.5 * s;
  const lowerOuterR = (profile.hasUpperTier ? 115.5 : 125.5) * s;
  const lowerTopY = (profile.hasUpperTier ? 19.6 : 25.0) * s;

  root.add(
    createOvalTierMesh(
      lowerInnerR,
      lowerOuterR,
      2.2,
      lowerTopY,
      18,
      0,
      Math.PI * 2,
      ox,
      oz,
      concreteDarkMat,
    ),
  );
  root.add(createOvalBandMesh(lowerInnerR, 0, 2.8, 120, ox, oz, concreteMidMat, true));

  // Main animated LED ribbon fascia
  const mainLedTex = createLedRibbonTexture(match.ledBannerText, profile.accentColor);
  ledTextures.push(mainLedTex);
  const mainLedMat = new THREE.MeshBasicMaterial({
    map: mainLedTex,
    side: THREE.DoubleSide,
  });

  if (profile.hasUpperTier) {
    const fasciaY0 = 20.5 * s;
    const fasciaY1 = 23.0 * s;
    root.add(
      createOvalTierMesh(
        114.2 * s,
        118.5 * s,
        19.8 * s,
        24.2 * s,
        2,
        0,
        Math.PI * 2,
        ox,
        oz,
        concreteMidMat,
      ),
    );
    root.add(
      createOvalBandMesh(115.4 * s, fasciaY0, fasciaY1, 140, ox, oz, mainLedMat, true),
    );
    root.add(
      createOvalTierMesh(
        117.0 * s,
        152.5 * s,
        24.0 * s,
        47.4 * s,
        22,
        0,
        Math.PI * 2,
        ox,
        oz,
        concreteDarkMat,
      ),
    );
  } else {
    root.add(
      createOvalBandMesh(
        lowerOuterR,
        lowerTopY,
        lowerTopY + 2.2,
        140,
        ox,
        oz,
        mainLedMat,
        true,
      ),
    );
  }

  // Exterior wall & Columns
  const wallHeight = profile.hasUpperTier ? 50.0 * s : 28.0 * s;
  const outerShellMat = new THREE.MeshStandardMaterial({
    color: '#1b2434',
    roughness: 0.78,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });
  root.add(
    createOvalBandMesh(outerBaseR, 0, wallHeight, 96, ox, oz, outerShellMat, false),
  );

  const pillarMat = new THREE.MeshStandardMaterial({
    color: profile.columnStyle === 'heritage-piers' ? '#a8a29e' : '#cbd5e1',
    roughness: 0.55,
    metalness: profile.columnStyle === 'heritage-piers' ? 0.15 : 0.35,
  });
  const pillarCount = 32;
  const colR = outerBaseR + 3 * s;

  if (profile.columnStyle === 'y-columns') {
    const stemGeom = new THREE.CylinderGeometry(0.6 * s, 0.85 * s, wallHeight * 0.52, 8);
    const armGeom = new THREE.CylinderGeometry(0.42 * s, 0.52 * s, wallHeight * 0.54, 8);
    for (let i = 0; i < pillarCount; i++) {
      const theta = (i / pillarCount) * Math.PI * 2;
      const [px, , pz] = polarToOval(colR, theta, 0, ox, oz);
      const group = new THREE.Group();
      group.position.set(px, 0, pz);
      group.rotation.y = Math.atan2(-px, -pz);

      const stem = new THREE.Mesh(stemGeom, pillarMat);
      stem.position.y = wallHeight * 0.26;
      group.add(stem);

      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(armGeom, pillarMat);
        arm.position.set(side * 3.2 * s, wallHeight * 0.75, -0.4);
        arm.rotation.z = -side * 0.25;
        group.add(arm);
      }
      root.add(group);
    }
  } else {
    const finGeom = new THREE.BoxGeometry(
      profile.columnStyle === 'heritage-piers' ? 2.2 * s : 1.0 * s,
      wallHeight,
      profile.columnStyle === 'heritage-piers' ? 2.2 * s : 3.2 * s,
    );
    for (let i = 0; i < pillarCount; i++) {
      const theta = (i / pillarCount) * Math.PI * 2;
      const [px, , pz] = polarToOval(colR, theta, 0, ox, oz);
      const fin = new THREE.Mesh(finGeom, pillarMat);
      fin.position.set(px, wallHeight / 2, pz);
      fin.rotation.y = Math.atan2(-px, -pz);
      if (profile.columnStyle === 'angled-fins') fin.rotation.x = -0.1;
      root.add(fin);
    }
  }

  // Main Pavilion Deck
  if (profile.hasPavilionTier) {
    const pavInner = (profile.hasUpperTier ? 120 : 104) * s;
    const pavOuter = (profile.hasUpperTier ? 140 : 124) * s;
    const pavBase = (profile.hasUpperTier ? 48.2 : 26.5) * s;
    const pavTop = (profile.hasUpperTier ? 55.2 : 34.5) * s;

    const pavMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.45,
      metalness: 0.4,
    });
    root.add(
      createOvalTierMesh(
        pavInner,
        pavOuter,
        pavBase,
        pavTop,
        5,
        -Math.PI / 6,
        Math.PI / 6,
        ox,
        oz,
        pavMat,
      ),
    );
    const vipGlowMat = new THREE.MeshStandardMaterial({
      color: profile.accentColor,
      emissive: profile.accentColor,
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
    });
    root.add(
      createOvalTierMesh(
        pavInner - 0.5,
        pavInner + 0.2,
        pavBase - 0.8,
        pavBase + 2.0,
        1,
        -Math.PI / 6,
        Math.PI / 6,
        ox,
        oz,
        vipGlowMat,
      ),
    );
  }

  // 5. Roof Architecture + Floodlight Style
  const roofLightMaterial = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#fffbeb',
    emissiveIntensity: 2.2,
    roughness: 0.2,
    side: THREE.DoubleSide,
  });

  const roofCanopyMaterial = new THREE.MeshStandardMaterial({
    color: profile.roofStyle === 'solar-canopy' ? '#1e3a5f' : '#e2e8f0',
    emissive: profile.roofStyle === 'solar-canopy' ? '#0f172a' : '#334155',
    emissiveIntensity: 0.32,
    roughness: 0.65,
    metalness: profile.roofStyle === 'solar-canopy' ? 0.45 : 0.1,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
  });

  const roofInnerR = (profile.hasUpperTier ? 104 : 96) * s;
  const roofOuterR = outerBaseR + 4 * s;
  const roofHighY = (profile.hasUpperTier ? 57.5 : 37.5) * s;
  const roofLowY = (profile.hasUpperTier ? 51.2 : 32.5) * s;

  if (profile.roofStyle === 'led-ring') {
    root.add(
      createOvalTierMesh(
        roofInnerR,
        roofOuterR,
        roofHighY,
        roofLowY,
        6,
        0,
        Math.PI * 2,
        ox,
        oz,
        roofCanopyMaterial,
      ),
    );
    root.add(
      createOvalBandMesh(
        roofInnerR + 0.2,
        roofHighY - 1.3,
        roofHighY + 0.1,
        140,
        ox,
        oz,
        roofLightMaterial,
        true,
      ),
    );
  } else if (profile.roofStyle === 'scalloped-petals') {
    const petals = 12;
    for (let i = 0; i < petals; i++) {
      const a0 = (i / petals) * Math.PI * 2 + 0.04;
      const a1 = ((i + 1) / petals) * Math.PI * 2 - 0.04;
      root.add(
        createOvalTierMesh(
          roofInnerR,
          roofOuterR,
          roofHighY + 2,
          roofLowY,
          5,
          a0,
          a1,
          ox,
          oz,
          roofCanopyMaterial,
        ),
      );
      root.add(
        createOvalBandMesh(
          roofInnerR,
          roofHighY + 0.8,
          roofHighY + 2.0,
          12,
          ox,
          oz,
          roofLightMaterial,
          true,
          a0,
          a1,
        ),
      );
    }
  } else if (profile.roofStyle === 'cantilever-canopy' || profile.roofStyle === 'cantilever-towers' || profile.roofStyle === 'solar-canopy') {
    // East & West cantilevered canopies leaving ends dramatic & open
    for (const [a0, a1] of [
      [Math.PI * 0.14, Math.PI * 0.86],
      [Math.PI * 1.14, Math.PI * 1.86],
    ]) {
      root.add(
        createOvalTierMesh(
          roofInnerR,
          roofOuterR,
          roofHighY,
          roofLowY,
          5,
          a0,
          a1,
          ox,
          oz,
          roofCanopyMaterial,
        ),
      );
      root.add(
        createOvalBandMesh(
          roofInnerR,
          roofHighY - 1.1,
          roofHighY,
          40,
          ox,
          oz,
          roofLightMaterial,
          true,
          a0,
          a1,
        ),
      );
    }
    if (profile.roofStyle !== 'cantilever-canopy') {
      addFloodlightTowers(root, profile, outerBaseR + 8 * s, 72 * s, roofLightMaterial, 4);
    }
  } else if (profile.roofStyle === 'asymmetric-towers') {
    root.add(
      createOvalTierMesh(
        roofInnerR,
        roofOuterR,
        roofHighY,
        roofLowY,
        5,
        -Math.PI * 0.25,
        Math.PI * 0.65,
        ox,
        oz,
        roofCanopyMaterial,
      ),
    );
    addFloodlightTowers(root, profile, outerBaseR + 8 * s, 74 * s, roofLightMaterial, 4);
  } else if (profile.roofStyle === 'mountain-pavilion') {
    // Gabled heritage pavilion canopy over South end + low-profile floodlight masts
    root.add(
      createOvalTierMesh(
        roofInnerR,
        roofOuterR + 4,
        roofHighY + 3,
        roofLowY,
        4,
        -Math.PI / 5,
        Math.PI / 5,
        ox,
        oz,
        roofCanopyMaterial,
      ),
    );
    addFloodlightTowers(root, profile, outerBaseR + 7 * s, 56 * s, roofLightMaterial, 4);
  } else {
    // open-air-towers
    root.add(
      createOvalTierMesh(
        roofInnerR,
        roofOuterR,
        roofHighY,
        roofLowY,
        4,
        -Math.PI / 7,
        Math.PI / 7,
        ox,
        oz,
        roofCanopyMaterial,
      ),
    );
    addFloodlightTowers(root, profile, outerBaseR + 8 * s, 70 * s, roofLightMaterial, 4);
  }

  // 6. Instanced 3D Seats
  const seatGeom = new THREE.BoxGeometry(0.56, 0.42, 0.54);
  const seatMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.52,
    metalness: 0.12,
  });

  const seatMesh = new THREE.InstancedMesh(seatGeom, seatMat, seats.length);
  seatMesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);

  const colorOverview = new THREE.Color(profile.seatColorOverview);
  const colorActive = new THREE.Color(profile.seatColorActive);
  const colorLetter = new THREE.Color(profile.seatColorLetter);

  const dummy = new THREE.Object3D();
  for (let i = 0; i < seats.length; i++) {
    const seat = seats[i];
    dummy.position.set(seat.position[0], seat.position[1] - 0.95, seat.position[2]);
    dummy.rotation.set(0, seat.rotationY, 0);
    dummy.updateMatrix();
    seatMesh.setMatrixAt(i, dummy.matrix);

    if (seat.isLetterAccent) {
      seatMesh.setColorAt(i, colorLetter);
    } else if (seat.status === 'occupied') {
      seatMesh.setColorAt(i, COLOR_OCCUPIED);
    } else if (seat.sectionCode.startsWith('VIP')) {
      seatMesh.setColorAt(i, COLOR_VIP_AVAILABLE);
    } else {
      seatMesh.setColorAt(i, colorOverview);
    }
  }
  seatMesh.instanceMatrix.needsUpdate = true;
  if (seatMesh.instanceColor) seatMesh.instanceColor.needsUpdate = true;
  root.add(seatMesh);

  // 7. Invisible Section Hit Meshes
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
      ox,
      oz,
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
    colors: {
      availableOverview: colorOverview,
      availableActive: colorActive,
      letterAccent: colorLetter,
    },
  };
}

/**
 * Cleanly disposes all geometries, materials, and textures in a built stadium tree.
 */
export function disposeBuiltStadium(built: BuiltStadium) {
  built.root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
  built.ledTextures.forEach((t) => t.dispose());
  built.cityGroundMaterial.map?.dispose();
}
