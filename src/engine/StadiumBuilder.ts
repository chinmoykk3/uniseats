import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { polarToOval } from '../data/stadiumData';
import {
  MatchInfo,
  SeatRecord,
  SectionConfig,
  StadiumProfile,
} from '../types/stadium';
import {
  createBoundarySponsorTexture,
  createCricketOutfieldTextures,
  createLedRibbonTexture,
  createScoreboardTexture,
  createSeatDetailTexture,
  createSeatGrainBumpTexture,
  createSectionSeatMapTexture,
  createSkyscraperFacadeTexture,
  createSurroundingsTexture,
  createWeatheredConcreteTexture,
} from './textures';

export const MAX_ACTIVE_SEATS = 3800;

export interface BuiltStadium {
  root: THREE.Group;
  seatMesh: THREE.InstancedMesh;
  spectatorMesh: THREE.InstancedMesh;
  overviewSectionMeshes: Map<string, THREE.Mesh>;
  sectionHitMeshes: THREE.Mesh[];
  crowdFlashes: THREE.Points;
  ledTextures: THREE.CanvasTexture[];
  scoreboardTexture: THREE.CanvasTexture;
  roofLightMaterial: THREE.MeshStandardMaterial;
  cityGroundMaterial: THREE.MeshBasicMaterial;
  roofCanopyMaterial: THREE.MeshStandardMaterial;
  skylineMaterial: THREE.MeshStandardMaterial | null;
  volumetricBeams: THREE.Mesh[];
  turfBounceLight: THREE.PointLight;
  hemiLight: THREE.HemisphereLight;
  sunLight: THREE.DirectionalLight;
  crowdPalette: THREE.Color[];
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

/**
 * Sculpts a real molded stadium bucket seat (~108 tris, crisp beveled backrest & waterfall cushion)
 * rendered only for the active & adjacent sections (~3k instances max) for 60 FPS close-up realism.
 */
function createSculptedBucketSeatGeometry(): THREE.BufferGeometry {
  const backShape = new THREE.Shape();
  backShape.moveTo(-0.21, 0.0);
  backShape.lineTo(0.21, 0.0);
  backShape.lineTo(0.22, 0.33);
  backShape.quadraticCurveTo(0.22, 0.45, 0.0, 0.46);
  backShape.quadraticCurveTo(-0.22, 0.45, -0.22, 0.33);
  backShape.closePath();

  const backrest = new THREE.ExtrudeGeometry(backShape, {
    depth: 0.055,
    bevelEnabled: false,
    curveSegments: 3,
  });
  backrest.rotateX(-0.16);
  backrest.translate(0, 0.24, -0.19);

  const panShape = new THREE.Shape();
  panShape.moveTo(-0.2, 0.0);
  panShape.lineTo(0.16, -0.01);
  panShape.quadraticCurveTo(0.24, -0.01, 0.24, 0.045);
  panShape.quadraticCurveTo(0.24, 0.085, 0.14, 0.08);
  panShape.lineTo(-0.2, 0.065);
  panShape.closePath();

  const pan = new THREE.ExtrudeGeometry(panShape, {
    depth: 0.44,
    bevelEnabled: false,
    curveSegments: 2,
  });
  pan.rotateY(Math.PI / 2);
  pan.translate(-0.22, 0.17, 0.02);

  const pedestal = new THREE.BoxGeometry(0.14, 0.17, 0.16);
  pedestal.translate(0, 0.085, -0.04);

  const armLeft = new THREE.BoxGeometry(0.04, 0.04, 0.28);
  armLeft.translate(-0.24, 0.32, 0.0);
  const armRight = new THREE.BoxGeometry(0.04, 0.04, 0.28);
  armRight.translate(0.24, 0.32, 0.0);

  const parts = [backrest, pan, pedestal, armLeft, armRight].map((g) =>
    g.index ? g.toNonIndexed() : g,
  );
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  backrest.dispose();
  pan.dispose();
  pedestal.dispose();
  armLeft.dispose();
  armRight.dispose();
  return merged;
}

function createLeanSpectatorGeometry(): THREE.BufferGeometry {
  const torso = new THREE.CylinderGeometry(0.19, 0.16, 0.44, 5);
  torso.scale(1.15, 1.0, 0.72);
  torso.translate(0, 0.44, -0.02);

  const head = new THREE.OctahedronGeometry(0.11, 0);
  head.scale(0.95, 1.1, 0.95);
  head.translate(0, 0.79, 0.01);

  const parts = [torso, head].map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  torso.dispose();
  head.dispose();
  return merged;
}

function createVolumetricBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color('#fff5d6') },
      uOpacity: { value: 0.055 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float verticalFade = smoothstep(0.0, 0.85, vUv.y) * (1.0 - smoothstep(0.85, 1.0, vUv.y));
        float edgeSoft = pow(abs(dot(vNormalView, vViewDir)), 1.5);
        float alpha = verticalFade * edgeSoft * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

function createOvalTierMesh(
  innerR: number,
  outerR: number,
  baseY: number,
  topY: number,
  radialSegs: number,
  angularSegs: number,
  startAngle: number,
  endAngle: number,
  ovalScaleX: number,
  ovalScaleZ: number,
  material: THREE.Material,
): THREE.Mesh {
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

/**
 * Builds a pleated/tensioned PTFE fabric canopy with radial valley dips between roof ribs.
 */
function createPleatedRoofMesh(
  innerR: number,
  outerR: number,
  highY: number,
  lowY: number,
  pleatCount: number,
  ox: number,
  oz: number,
  material: THREE.Material,
): THREE.Mesh {
  const radialSegs = 6;
  const angularSegs = pleatCount * 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= radialSegs; r++) {
    const rt = r / radialSegs;
    const rad = innerR + rt * (outerR - innerR);
    const baseY = highY + rt * (lowY - highY);
    const sagMask = Math.sin(rt * Math.PI);

    for (let a = 0; a <= angularSegs; a++) {
      const at = a / angularSegs;
      const theta = at * Math.PI * 2;
      // Radial cable ridge + fabric valley dip between ribs
      const dip = (1 - Math.abs(Math.sin(theta * (pleatCount / 2)))) * 1.35 * sagMask;
      const [x, py, z] = polarToOval(rad, theta, baseY - dip, ox, oz);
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
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Adds the secondary illuminated Practice Cricket Ground (Motera B-Ground) visible in aerial photos.
 */
function addPracticeCricketGround(
  root: THREE.Group,
  outfieldTex: THREE.Texture,
  s: number,
) {
  const group = new THREE.Group();
  group.position.set(178 * s, 0.06, -155 * s);

  const grass = new THREE.Mesh(
    new THREE.CircleGeometry(54 * s, 48),
    new THREE.MeshStandardMaterial({
      map: outfieldTex,
      emissiveMap: outfieldTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.2,
      roughness: 0.85,
    }),
  );
  grass.rotation.x = -Math.PI / 2;
  group.add(grass);

  // Two practice-ground floodlight masts
  const mastMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.7 });
  const headMat = new THREE.MeshBasicMaterial({ color: '#fffbeb' });
  for (const [mx, mz] of [
    [-46 * s, -34 * s],
    [42 * s, -40 * s],
  ]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.9, 36, 6), mastMat);
    mast.position.set(mx, 18, mz);
    group.add(mast);

    const head = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.8, 0.6), headMat);
    head.position.set(mx, 36.5, mz);
    head.lookAt(178 * s, 0, -155 * s);
    group.add(head);
  }

  root.add(group);
}

/**
 * Stepped concrete terrace with baked per-vertex AO in riser creases.
 */
function createSteppedOvalTierMesh(
  innerR: number,
  outerR: number,
  baseY: number,
  topY: number,
  rows: number,
  ovalScaleX: number,
  ovalScaleZ: number,
  material: THREE.Material,
): THREE.Mesh {
  const angularSegs = 64;
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const treadDepth = (outerR - innerR) / Math.max(1, rows - 1);
  const stepRise = (topY - baseY) / Math.max(1, rows - 1);

  const profilePts: { rad: number; y: number; v: number; shade: number }[] = [];
  for (let r = 0; r < rows; r++) {
    const centerR = innerR + (r / Math.max(1, rows - 1)) * (outerR - innerR);
    const rowY = baseY + (r / Math.max(1, rows - 1)) * (topY - baseY);
    const prevY = r === 0 ? baseY - stepRise : rowY - stepRise;
    const frontR = centerR - treadDepth * 0.5;
    const backR = centerR + treadDepth * 0.5;

    profilePts.push({ rad: frontR, y: prevY, v: r / rows, shade: 0.42 });
    profilePts.push({ rad: frontR, y: rowY, v: (r + 0.35) / rows, shade: 1.15 });
    profilePts.push({ rad: backR, y: rowY, v: (r + 1.0) / rows, shade: 0.55 });
  }

  const rowStride = angularSegs + 1;
  for (let p = 0; p < profilePts.length; p++) {
    const pt = profilePts[p];
    for (let a = 0; a <= angularSegs; a++) {
      const at = a / angularSegs;
      const theta = at * Math.PI * 2;
      const [x, py, z] = polarToOval(pt.rad, theta, pt.y, ovalScaleX, ovalScaleZ);
      positions.push(x, py, z);
      colors.push(pt.shade, pt.shade * 1.02, pt.shade * 1.06);
      uvs.push(at, pt.v);
    }
  }

  for (let p = 0; p < profilePts.length - 1; p++) {
    for (let a = 0; a < angularSegs; a++) {
      const i0 = p * rowStride + a;
      const i1 = i0 + 1;
      const i2 = i0 + rowStride;
      const i3 = i2 + 1;
      indices.push(i0, i1, i2);
      indices.push(i1, i3, i2);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  const mesh = new THREE.Mesh(geom, material);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds a pleated/tensioned PTFE fabric canopy with radial valley dips between roof ribs.
 */
function createPleatedRoofMesh(
  innerR: number,
  outerR: number,
  highY: number,
  lowY: number,
  pleatCount: number,
  ox: number,
  oz: number,
  material: THREE.Material,
): THREE.Mesh {
  const radialSegs = 6;
  const angularSegs = pleatCount * 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= radialSegs; r++) {
    const rt = r / radialSegs;
    const rad = innerR + rt * (outerR - innerR);
    const baseY = highY + rt * (lowY - highY);
    const sagMask = Math.sin(rt * Math.PI);

    for (let a = 0; a <= angularSegs; a++) {
      const at = a / angularSegs;
      const theta = at * Math.PI * 2;
      // Radial cable ridge + fabric valley dip between ribs
      const dip = (1 - Math.abs(Math.sin(theta * (pleatCount / 2)))) * 1.35 * sagMask;
      const [x, py, z] = polarToOval(rad, theta, baseY - dip, ox, oz);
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
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Adds the secondary illuminated Practice Cricket Ground (Motera B-Ground) visible in aerial photos.
 */
function addPracticeCricketGround(
  root: THREE.Group,
  outfieldTex: THREE.Texture,
  s: number,
) {
  const group = new THREE.Group();
  group.position.set(178 * s, 0.06, -155 * s);

  const grass = new THREE.Mesh(
    new THREE.CircleGeometry(54 * s, 48),
    new THREE.MeshStandardMaterial({
      map: outfieldTex,
      emissiveMap: outfieldTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.2,
      roughness: 0.85,
    }),
  );
  grass.rotation.x = -Math.PI / 2;
  group.add(grass);

  // Two practice-ground floodlight masts
  const mastMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.7 });
  const headMat = new THREE.MeshBasicMaterial({ color: '#fffbeb' });
  for (const [mx, mz] of [
    [-46 * s, -34 * s],
    [42 * s, -40 * s],
  ]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.9, 36, 6), mastMat);
    mast.position.set(mx, 18, mz);
    group.add(mast);

    const head = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.8, 0.6), headMat);
    head.position.set(mx, 36.5, mz);
    head.lookAt(178 * s, 0, -155 * s);
    group.add(head);
  }

  root.add(group);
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

function addGlassAndSteelRailing(
  root: THREE.Group,
  radius: number,
  baseY: number,
  height: number,
  ox: number,
  oz: number,
  glassMat: THREE.Material,
  steelMat: THREE.Material,
) {
  root.add(createOvalBandMesh(radius, baseY, baseY + height, 64, ox, oz, glassMat, true));
  root.add(
    createOvalBandMesh(
      radius,
      baseY + height,
      baseY + height + 0.08,
      64,
      ox,
      oz,
      steelMat,
      true,
    ),
  );

  const postCount = 36;
  const postGeom = new THREE.BoxGeometry(0.08, height + 0.08, 0.08);
  const posts = new THREE.InstancedMesh(postGeom, steelMat, postCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < postCount; i++) {
    const theta = (i / postCount) * Math.PI * 2;
    const [x, , z] = polarToOval(radius, theta, 0, ox, oz);
    dummy.position.set(x, baseY + height / 2, z);
    dummy.rotation.set(0, Math.atan2(-x, -z), 0);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
  }
  posts.instanceMatrix.needsUpdate = true;
  root.add(posts);
}

function addExecutiveSkyboxes(
  root: THREE.Group,
  radius: number,
  bottomY: number,
  topY: number,
  ox: number,
  oz: number,
  accentColor: string,
) {
  const interiorMat = new THREE.MeshBasicMaterial({
    color: '#fbbf24',
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
  });
  root.add(createOvalBandMesh(radius + 1.4, bottomY, topY, 64, ox, oz, interiorMat, true));

  const skyboxGlassMat = new THREE.MeshStandardMaterial({
    color: '#7dd3fc',
    emissive: accentColor,
    emissiveIntensity: 0.14,
    transparent: true,
    opacity: 0.34,
    roughness: 0.12,
    metalness: 0.8,
    side: THREE.DoubleSide,
  });
  root.add(createOvalBandMesh(radius, bottomY, topY, 64, ox, oz, skyboxGlassMat, true));

  const mullionCount = 36;
  const mullionGeom = new THREE.BoxGeometry(0.24, topY - bottomY + 0.15, 0.3);
  const mullionMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    metalness: 0.7,
    roughness: 0.3,
  });
  const mullions = new THREE.InstancedMesh(mullionGeom, mullionMat, mullionCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < mullionCount; i++) {
    const theta = (i / mullionCount) * Math.PI * 2;
    const [x, , z] = polarToOval(radius, theta, 0, ox, oz);
    dummy.position.set(x, (bottomY + topY) / 2, z);
    dummy.rotation.set(0, Math.atan2(-x, -z), 0);
    dummy.updateMatrix();
    mullions.setMatrixAt(i, dummy.matrix);
  }
  mullions.instanceMatrix.needsUpdate = true;
  root.add(mullions);
}

function addRoofSpaceFrameAndPods(
  root: THREE.Group,
  roofInnerR: number,
  roofOuterR: number,
  roofHighY: number,
  roofLowY: number,
  ox: number,
  oz: number,
  ribMat: THREE.Material,
  podMat: THREE.Material,
  startAngle = 0,
  endAngle = Math.PI * 2,
  addPods = true,
) {
  const span = endAngle - startAngle;
  const trussCount = Math.max(8, Math.round((span / (Math.PI * 2)) * 28));
  const radialLen = roofOuterR - roofInnerR;
  const slopeAngle = Math.atan2(roofHighY - roofLowY, radialLen);

  const chordGeom = new THREE.BoxGeometry(0.35, 0.4, radialLen * 1.01);
  const strutGeom = new THREE.BoxGeometry(0.2, 0.2, 4.8);
  const chords = new THREE.InstancedMesh(chordGeom, ribMat, trussCount * 2);
  const struts = new THREE.InstancedMesh(strutGeom, ribMat, trussCount * 3);

  const dummy = new THREE.Object3D();
  let cIdx = 0;
  let sIdx = 0;

  for (let i = 0; i < trussCount; i++) {
    const theta = startAngle + (i / Math.max(1, trussCount - 1)) * span;
    const midR = (roofInnerR + roofOuterR) / 2;
    const midY = (roofHighY + roofLowY) / 2;
    const [mx, , mz] = polarToOval(midR, theta, 0, ox, oz);
    const rotY = Math.atan2(-mx, -mz);

    for (const yOff of [-0.35, -2.0]) {
      dummy.position.set(mx, midY + yOff, mz);
      dummy.rotation.set(slopeAngle, rotY, 0, 'YXZ');
      dummy.updateMatrix();
      chords.setMatrixAt(cIdx++, dummy.matrix);
    }

    for (let k = 0; k < 3; k++) {
      const rt = (k + 0.5) / 3;
      const sr = roofInnerR + rt * radialLen;
      const sy = roofHighY + rt * (roofLowY - roofHighY) - 1.15;
      const [sx, , sz] = polarToOval(sr, theta, 0, ox, oz);
      dummy.position.set(sx, sy, sz);
      dummy.rotation.set(k % 2 === 0 ? 0.52 : -0.52, rotY, 0, 'YXZ');
      dummy.updateMatrix();
      struts.setMatrixAt(sIdx++, dummy.matrix);
    }
  }
  chords.instanceMatrix.needsUpdate = true;
  struts.instanceMatrix.needsUpdate = true;
  root.add(chords);
  root.add(struts);

  for (const rt of [0.28, 0.65]) {
    const pr = roofInnerR + rt * radialLen;
    const py = roofHighY + rt * (roofLowY - roofHighY) - 1.2;
    root.add(
      createOvalBandMesh(pr, py - 0.18, py + 0.18, 48, ox, oz, ribMat, true, startAngle, endAngle),
    );
  }

  if (addPods) {
    const podCount = Math.max(10, Math.round((span / (Math.PI * 2)) * 54));
    const podGeom = new THREE.BoxGeometry(1.5, 0.6, 0.8);
    const pods = new THREE.InstancedMesh(podGeom, podMat, podCount);
    for (let i = 0; i < podCount; i++) {
      const theta = startAngle + ((i + 0.5) / podCount) * span;
      const [px, , pz] = polarToOval(roofInnerR + 0.4, theta, 0, ox, oz);
      dummy.position.set(px, roofHighY - 0.72, pz);
      dummy.rotation.set(0.35, Math.atan2(-px, -pz), 0, 'YXZ');
      dummy.updateMatrix();
      pods.setMatrixAt(i, dummy.matrix);
    }
    pods.instanceMatrix.needsUpdate = true;
    root.add(pods);
  }
}

function addVolumetricBeam(
  root: THREE.Group,
  sourcePos: THREE.Vector3,
  targetPos: THREE.Vector3,
  radius: number,
  beamMat: THREE.ShaderMaterial,
  volumetricBeams: THREE.Mesh[],
) {
  const dir = targetPos.clone().sub(sourcePos);
  const length = dir.length();
  const geom = new THREE.ConeGeometry(radius, length, 16, 1, true);
  geom.translate(0, -length / 2, 0);
  geom.rotateX(Math.PI / 2);

  const mesh = new THREE.Mesh(geom, beamMat);
  mesh.position.copy(sourcePos);
  mesh.lookAt(targetPos);
  root.add(mesh);
  volumetricBeams.push(mesh);
}

function addFloodlightTowers(
  root: THREE.Group,
  profile: StadiumProfile,
  towerRadius: number,
  towerHeight: number,
  roofLightMaterial: THREE.MeshStandardMaterial,
  beamMat: THREE.ShaderMaterial,
  volumetricBeams: THREE.Mesh[],
  count = 4,
) {
  const mastMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    metalness: 0.78,
    roughness: 0.28,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    metalness: 0.7,
    roughness: 0.35,
  });
  const mastGeom = new THREE.CylinderGeometry(0.75, 1.9, towerHeight, 8);
  const frameGeom = new THREE.BoxGeometry(11.5, 6.0, 0.9);
  const podGeom = new THREE.BoxGeometry(1.3, 0.85, 0.5);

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
    mast.castShadow = true;
    towerGroup.add(mast);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, towerHeight + 1.5, 1.4);
    headGroup.rotation.x = 0.45;
    headGroup.add(new THREE.Mesh(frameGeom, frameMat));

    for (let r = -1; r <= 1; r++) {
      for (let c = -3; c <= 3; c++) {
        const pod = new THREE.Mesh(podGeom, roofLightMaterial);
        pod.position.set(c * 1.45, r * 1.5, 0.52);
        headGroup.add(pod);
      }
    }

    towerGroup.add(headGroup);
    root.add(towerGroup);

    addVolumetricBeam(
      root,
      new THREE.Vector3(tx, towerHeight + 1.0, tz),
      new THREE.Vector3(0, 1.0, 0),
      34 * profile.bowlScale,
      beamMat,
      volumetricBeams,
    );
  }
}

function addVomitoryTunnels(
  root: THREE.Group,
  profile: StadiumProfile,
  radius: number,
  elevation: number,
) {
  const count = profile.stands.length;
  const frameGeom = new THREE.BoxGeometry(3.8, 3.0, 2.4);
  const glowGeom = new THREE.PlaneGeometry(2.8, 2.2);
  const spillGeom = new THREE.PlaneGeometry(4.2, 3.4);
  spillGeom.rotateX(-Math.PI / 2);

  const frameMat = new THREE.MeshStandardMaterial({ color: '#0b1019', roughness: 0.9 });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
  const spillMat = new THREE.MeshBasicMaterial({
    color: '#f59e0b',
    transparent: true,
    opacity: 0.16,
  });

  const frames = new THREE.InstancedMesh(frameGeom, frameMat, count);
  const glows = new THREE.InstancedMesh(glowGeom, glowMat, count);
  const spills = new THREE.InstancedMesh(spillGeom, spillMat, count);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < count; i++) {
    const theta = (i / count) * Math.PI * 2;
    const [x, , z] = polarToOval(radius, theta, elevation, profile.ovalScaleX, profile.ovalScaleZ);
    const rotY = Math.atan2(-x, -z);

    dummy.position.set(x, elevation, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.updateMatrix();
    frames.setMatrixAt(i, dummy.matrix);

    const [gx, , gz] = polarToOval(
      radius - 1.15,
      theta,
      elevation - 0.1,
      profile.ovalScaleX,
      profile.ovalScaleZ,
    );
    dummy.position.set(gx, elevation - 0.1, gz);
    dummy.rotation.set(0, rotY, 0);
    dummy.updateMatrix();
    glows.setMatrixAt(i, dummy.matrix);

    const [sx, , sz] = polarToOval(
      radius - 2.6,
      theta,
      elevation - 1.35,
      profile.ovalScaleX,
      profile.ovalScaleZ,
    );
    dummy.position.set(sx, elevation - 1.35, sz);
    dummy.rotation.set(0, rotY, 0);
    dummy.updateMatrix();
    spills.setMatrixAt(i, dummy.matrix);
  }

  frames.instanceMatrix.needsUpdate = true;
  glows.instanceMatrix.needsUpdate = true;
  spills.instanceMatrix.needsUpdate = true;
  root.add(frames);
  root.add(glows);
  root.add(spills);
}

function addCricketPlayersOnPitch(root: THREE.Group, match: MatchInfo, s: number) {
  const bodyGeom = new THREE.CylinderGeometry(0.2, 0.24, 1.18, 6);
  const headGeom = new THREE.SphereGeometry(0.15, 6, 5);
  const batGeom = new THREE.BoxGeometry(0.1, 0.82, 0.04);
  const padGeom = new THREE.BoxGeometry(0.12, 0.48, 0.14);

  const makePlayer = (
    x: number,
    z: number,
    jerseyColor: string,
    rotY: number,
    isBatter = false,
  ) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      bodyGeom,
      new THREE.MeshStandardMaterial({ color: jerseyColor, roughness: 0.65 }),
    );
    body.position.y = 0.65;
    g.add(body);

    const head = new THREE.Mesh(
      headGeom,
      new THREE.MeshStandardMaterial({
        color: isBatter ? jerseyColor : '#e2e8f0',
        roughness: 0.4,
      }),
    );
    head.position.y = 1.42;
    g.add(head);

    if (isBatter) {
      const bat = new THREE.Mesh(
        batGeom,
        new THREE.MeshStandardMaterial({ color: '#e7c68a', roughness: 0.5 }),
      );
      bat.position.set(0.22, 0.45, 0.16);
      bat.rotation.x = 0.22;
      g.add(bat);

      const padMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });
      for (const px of [-0.1, 0.1]) {
        const pad = new THREE.Mesh(padGeom, padMat);
        pad.position.set(px, 0.24, 0.08);
        g.add(pad);
      }
    }

    g.position.set(x, 0.02, z);
    g.rotation.y = rotY;
    root.add(g);
  };

  makePlayer(0.4, 8.8, match.homeColor, Math.PI, true);
  makePlayer(-0.6, -8.8, match.homeColor, 0, true);
  makePlayer(0.0, -12.6, '#f8fafc', 0);
  makePlayer(-13.5, 9.5, '#f8fafc', Math.PI / 2);

  const fieldPositions: [number, number][] = [
    [0.0, 12.2],
    [1.3, 13.4],
    [-1.2, -16.5],
    [-19 * s, 3 * s],
    [-22 * s, -12 * s],
    [-11 * s, -25 * s],
    [10 * s, -24 * s],
    [22 * s, -6 * s],
    [21 * s, 14 * s],
    [14 * s, 44 * s],
    [-36 * s, -34 * s],
  ];

  for (const [fx, fz] of fieldPositions) {
    makePlayer(fx, fz, match.awayColor, Math.atan2(-fx, -fz));
  }
}

/**
 * Adds real-world stadium campus details: illuminated entrance gate pylons,
 * landscaped plaza trees, broadcast TV camera towers, and a parked super-sopper roller.
 */
function addRealWorldCampusAndBroadcastProps(
  root: THREE.Group,
  profile: StadiumProfile,
  outerBaseR: number,
  s: number,
  ox: number,
  oz: number,
) {
  // 1. 6 Illuminated Entrance Gate Pylons around outer plaza
  const pylonGeom = new THREE.BoxGeometry(4.5, 7.5, 2.2);
  const archLightGeom = new THREE.BoxGeometry(3.4, 0.55, 2.4);
  const pylonMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55 });
  const archLightMat = new THREE.MeshBasicMaterial({ color: profile.accentColor });

  const pylons = new THREE.InstancedMesh(pylonGeom, pylonMat, 6);
  const archLights = new THREE.InstancedMesh(archLightGeom, archLightMat, 6);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 6; i++) {
    const theta = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const [gx, , gz] = polarToOval(outerBaseR + 14 * s, theta, 0, ox, oz);
    const rotY = Math.atan2(-gx, -gz);
    dummy.position.set(gx, 3.75, gz);
    dummy.rotation.set(0, rotY, 0);
    dummy.updateMatrix();
    pylons.setMatrixAt(i, dummy.matrix);

    dummy.position.set(gx, 6.2, gz);
    dummy.updateMatrix();
    archLights.setMatrixAt(i, dummy.matrix);
  }
  pylons.instanceMatrix.needsUpdate = true;
  archLights.instanceMatrix.needsUpdate = true;
  root.add(pylons);
  root.add(archLights);

  // 2. 48 Landscaped Trees around the outer concourse campus
  const treeCount = 48;
  const trunkGeom = new THREE.CylinderGeometry(0.28, 0.38, 3.2, 5);
  const canopyGeom = new THREE.ConeGeometry(2.3, 5.2, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#3f2e21', roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: profile.environment === 'coastal' ? '#1e4d2b' : '#163d24',
    roughness: 0.85,
  });
  const trunks = new THREE.InstancedMesh(trunkGeom, trunkMat, treeCount);
  const leaves = new THREE.InstancedMesh(canopyGeom, leafMat, treeCount);

  for (let i = 0; i < treeCount; i++) {
    const theta = (i / treeCount) * Math.PI * 2 + 0.05;
    const rad = outerBaseR + (19 + (i % 3) * 4) * s;
    const [tx, , tz] = polarToOval(rad, theta, 0, ox, oz);
    const scale = 0.85 + (i % 4) * 0.14;
    dummy.position.set(tx, 1.6 * scale, tz);
    dummy.rotation.set(0, i * 0.6, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 4.8 * scale, tz);
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
  }
  trunks.instanceMatrix.needsUpdate = true;
  leaves.instanceMatrix.needsUpdate = true;
  root.add(trunks);
  root.add(leaves);

  // 3. Broadcast TV Camera Towers beside North & Pavilion Sightscreens
  const camTowerMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.7, roughness: 0.3 });
  for (const dir of [-1, 1]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(1.8, 6.2, 1.8), camTowerMat);
    tower.position.set(11 * s * dir, 3.1, dir * 81.5 * s * oz);
    root.add(tower);

    const camLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.35, 1.1, 8),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.8, roughness: 0.2 }),
    );
    camLens.rotation.x = Math.PI / 2;
    camLens.position.set(11 * s * dir, 6.5, dir * 80.5 * s * oz);
    root.add(camLens);
  }

  // 4. Parked Super-Sopper Roller near boundary wall
  const rollerGroup = new THREE.Group();
  const rollerBody = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.3, 1.8),
    new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.4, metalness: 0.3 }),
  );
  rollerBody.position.y = 1.05;
  rollerGroup.add(rollerBody);
  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 0.65, 2.0, 10),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5, metalness: 0.6 }),
  );
  drum.rotation.x = Math.PI / 2;
  drum.position.set(1.2, 0.65, 0);
  rollerGroup.add(drum);
  rollerGroup.position.set(32 * s, 0.05, -70 * s * oz);
  rollerGroup.rotation.y = 0.4;
  root.add(rollerGroup);
}

function addCitySkyline(
  root: THREE.Group,
  profile: StadiumProfile,
): THREE.MeshStandardMaterial {
  const facadeTex = createSkyscraperFacadeTexture();
  const skylineMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    emissiveMap: facadeTex,
    emissive: new THREE.Color('#ffeedd'),
    emissiveIntensity: 0.72,
    roughness: 0.45,
    metalness: 0.35,
  });

  const buildingCount = 520;
  const geom = new THREE.BoxGeometry(1, 1, 1);
  const buildings = new THREE.InstancedMesh(geom, skylineMat, buildingCount);

  let seed = profile.capacity + 2027;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const dummy = new THREE.Object3D();
  let placed = 0;
  for (let i = 0; i < buildingCount * 2 && placed < buildingCount; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 205 + Math.pow(rand(), 0.78) * 380;
    const bx = Math.sin(angle) * dist;
    const bz = Math.cos(angle) * dist;

    if (profile.environment === 'coastal' && bx < -175) continue;
    // Leave space for practice cricket ground on Motera North-East
    if (profile.id === 'narendra-modi-ahmedabad' && bx > 110 && bx < 245 && bz < -90 && bz > -225) {
      continue;
    }

    const w = 10 + rand() * 18;
    const d = 10 + rand() * 18;
    const h = 12 + Math.pow(rand(), 1.55) * 88;

    dummy.position.set(bx, h / 2 - 0.5, bz);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    buildings.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  buildings.count = placed;
  buildings.instanceMatrix.needsUpdate = true;
  root.add(buildings);

  return skylineMat;
}

function addMountainBackdrop(root: THREE.Group, isDharamshala: boolean) {
  const mountainMat = new THREE.MeshStandardMaterial({
    color: isDharamshala ? '#1e293b' : '#111827',
    roughness: 0.92,
    metalness: 0.05,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: '#f1f5f9',
    emissive: '#64748b',
    emissiveIntensity: 0.28,
    roughness: 0.65,
  });

  const peakCount = 16;
  for (let i = 0; i < peakCount; i++) {
    const theta = Math.PI * 0.52 + (i / peakCount) * Math.PI * 0.96;
    const dist = 340 + (i % 3) * 45;
    const px = Math.sin(theta) * dist;
    const pz = Math.cos(theta) * dist;
    const height = (isDharamshala ? 125 : 80) + ((i * 29) % 60);
    const radius = 90 + ((i * 17) % 35);

    const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 6), mountainMat);
    cone.position.set(px, height / 2 - 2, pz);
    cone.rotation.y = i * 0.7;
    root.add(cone);

    if (isDharamshala) {
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(radius * 0.39, height * 0.39, 6),
        snowMat,
      );
      cap.position.set(px, height * 0.81 - 2, pz);
      cap.rotation.y = i * 0.7;
      root.add(cap);
    }
  }
}

function addAisleStairs(
  root: THREE.Group,
  profile: StadiumProfile,
  innerR: number,
  outerR: number,
  baseY: number,
  topY: number,
  stepCount: number,
) {
  const sectorCount = profile.stands.length;
  const sectorSpan = (Math.PI * 2) / sectorCount;
  const totalSteps = sectorCount * stepCount;

  const stepGeom = new THREE.BoxGeometry(1.15, 0.12, 0.26);
  const stepMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });

  const stairs = new THREE.InstancedMesh(stepGeom, stepMat, totalSteps);
  const dummy = new THREE.Object3D();
  let idx = 0;

  for (let sIdx = 0; sIdx < sectorCount; sIdx++) {
    const aisleAngle = sIdx * sectorSpan - sectorSpan / 2;
    for (let st = 0; st < stepCount; st++) {
      const t = st / Math.max(1, stepCount - 1);
      const rad = innerR + t * (outerR - innerR);
      const y = baseY + t * (topY - baseY) + 0.08;
      const [x, py, z] = polarToOval(rad, aisleAngle, y, profile.ovalScaleX, profile.ovalScaleZ);
      dummy.position.set(x, py, z);
      dummy.rotation.set(0, Math.atan2(-x, -z), 0);
      dummy.updateMatrix();
      stairs.setMatrixAt(idx++, dummy.matrix);
    }
  }
  stairs.instanceMatrix.needsUpdate = true;
  root.add(stairs);
}

/**
 * Builds the Hybrid-LOD Indian Stadium:
 * - Overview renders crisp CanvasTexture seat-maps on 26 lightweight section tiers (~30k total tris, 60 FPS!)
 * - Section / Seat view populates real sculpted 3D bucket seats & seated fans ONLY for active + neighbor stands!
 */
export function buildIndianStadium(
  profile: StadiumProfile,
  sections: SectionConfig[],
  seats: SeatRecord[],
  sectionSeatRanges: Map<string, { start: number; count: number }>,
  match: MatchInfo,
): BuiltStadium {
  const root = new THREE.Group();
  const ledTextures: THREE.CanvasTexture[] = [];
  const sectionHitMeshes: THREE.Mesh[] = [];
  const overviewSectionMeshes = new Map<string, THREE.Mesh>();
  const volumetricBeams: THREE.Mesh[] = [];

  const s = profile.bowlScale;
  const ox = profile.ovalScaleX;
  const oz = profile.ovalScaleZ;

  // 1. Lean 3-Light PBR Rig (saves ~65% fragment shader cost vs 7-8 lights!)
  const hemiLight = new THREE.HemisphereLight('#fff8eb', '#1e4d23', 0.85);
  root.add(hemiLight);

  const turfBounceLight = new THREE.PointLight('#2f8536', 240, 185, 1.4);
  turfBounceLight.position.set(0, 14, 0);
  root.add(turfBounceLight);

  const sunLight = new THREE.DirectionalLight('#fff8eb', 1.45);
  sunLight.position.set(140, 210, 95);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 40;
  sunLight.shadow.camera.far = 650;
  sunLight.shadow.camera.left = -200;
  sunLight.shadow.camera.right = 200;
  sunLight.shadow.camera.top = 200;
  sunLight.shadow.camera.bottom = -200;
  sunLight.shadow.bias = -0.0005;
  root.add(sunLight);

  // 2. Surrounding Terrain, 3D Skyline & Warm Plaza Uplight Halo
  const surroundingsTex = createSurroundingsTexture(profile.environment);
  const cityGroundMaterial = new THREE.MeshBasicMaterial({
    map: surroundingsTex,
    color: '#ffffff',
  });
  const cityGround = new THREE.Mesh(new THREE.PlaneGeometry(1650, 1650), cityGroundMaterial);
  cityGround.rotation.x = -Math.PI / 2;
  cityGround.position.y = -0.5;
  root.add(cityGround);

  let skylineMaterial: THREE.MeshStandardMaterial | null = null;
  if (profile.environment === 'city' || profile.environment === 'coastal') {
    skylineMaterial = addCitySkyline(root, profile);
  }
  if (profile.environment === 'mountains') {
    addMountainBackdrop(root, profile.id === 'hpca-dharamshala');
  }
  if (profile.environment === 'coastal') {
    const seaMat = new THREE.MeshStandardMaterial({
      color: '#051930',
      roughness: 0.14,
      metalness: 0.82,
    });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(550, 1600), seaMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(-480, -0.35, 0);
    root.add(sea);
  }

  const outerBaseR = (profile.hasUpperTier ? 152 : 126) * s;
  const concreteGridTex = createWeatheredConcreteTexture('#141c29', '#202c3f', 24, 8);
  const podiumMat = new THREE.MeshStandardMaterial({
    map: concreteGridTex,
    color: '#1b2434',
    roughness: 0.82,
    metalness: 0.18,
    emissive: '#fbbf24',
    emissiveIntensity: 0.08,
  });
  root.add(
    createOvalTierMesh(
      outerBaseR - 6 * s,
      outerBaseR + 26 * s,
      -0.3,
      0.2,
      2,
      64,
      0,
      Math.PI * 2,
      ox,
      oz,
      podiumMat,
    ),
  );

  // 3. PBR Cricket Outfield, Players, Zing Bails, Toblerones & Pitch Haze
  const { map: outfieldTex, roughnessMap: grassRoughness, bumpMap: grassBump } =
    createCricketOutfieldTextures();
  const outfieldMat = new THREE.MeshStandardMaterial({
    map: outfieldTex,
    emissiveMap: outfieldTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.22,
    roughnessMap: grassRoughness,
    bumpMap: grassBump,
    bumpScale: 0.16,
    roughness: 0.84,
    metalness: 0.04,
  });
  const outfieldGeom = new THREE.CircleGeometry(84 * s, 72);
  outfieldGeom.rotateX(-Math.PI / 2);
  outfieldGeom.scale(ox, 1, oz);
  const outfield = new THREE.Mesh(outfieldGeom, outfieldMat);
  outfield.position.y = 0.02;
  outfield.receiveShadow = true;
  root.add(outfield);

  if (profile.id === 'narendra-modi-ahmedabad') {
    addPracticeCricketGround(root, outfieldTex, s);
  }

  const hazeMat = new THREE.MeshBasicMaterial({
    color: '#fffbeb',
    transparent: true,
    opacity: 0.045,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const pitchHaze = new THREE.Mesh(new THREE.CircleGeometry(72 * s, 36), hazeMat);
  pitchHaze.rotation.x = -Math.PI / 2;
  pitchHaze.position.y = 1.6;
  root.add(pitchHaze);
  volumetricBeams.push(pitchHaze);

  addCricketPlayersOnPitch(root, match, s);
  addRealWorldCampusAndBroadcastProps(root, profile, outerBaseR, s, ox, oz);

  const stumpMat = new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.35 });
  const zingBailMat = new THREE.MeshBasicMaterial({ color: '#fb7185' });
  const stumpGeom = new THREE.CylinderGeometry(0.032, 0.035, 0.72, 6);
  const bailGeom = new THREE.CylinderGeometry(0.014, 0.014, 0.11, 5);
  bailGeom.rotateZ(Math.PI / 2);
  for (const endZ of [-10.06, 10.06]) {
    for (const offsetX of [-0.11, 0, 0.11]) {
      const stump = new THREE.Mesh(stumpGeom, stumpMat);
      stump.position.set(offsetX, 0.36, endZ);
      root.add(stump);
    }
    for (const bailX of [-0.055, 0.055]) {
      const bail = new THREE.Mesh(bailGeom, zingBailMat);
      bail.position.set(bailX, 0.73, endZ);
      root.add(bail);
    }
  }

  const cushionTex = createBoundarySponsorTexture(profile.accentColor);
  const cushionCount = 56;
  const cushionGeom = new THREE.BoxGeometry(2.6, 0.42, 0.46);
  const cushionMat = new THREE.MeshStandardMaterial({
    map: cushionTex,
    roughness: 0.4,
    metalness: 0.1,
  });
  const cushions = new THREE.InstancedMesh(cushionGeom, cushionMat, cushionCount);
  const dummyC = new THREE.Object3D();
  for (let i = 0; i < cushionCount; i++) {
    const theta = (i / cushionCount) * Math.PI * 2;
    const [cx, , cz] = polarToOval(74.2 * s, theta, 0.21, ox, oz);
    dummyC.position.set(cx, 0.21, cz);
    dummyC.rotation.set(0, Math.atan2(-cx, -cz), 0);
    dummyC.updateMatrix();
    cushions.setMatrixAt(i, dummyC.matrix);
  }
  cushions.instanceMatrix.needsUpdate = true;
  root.add(cushions);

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
  root.add(createOvalBandMesh(82.5 * s, 0.1, 1.35, 72, ox, oz, perimeterMat, true));

  const sightscreenMat = new THREE.MeshStandardMaterial({ color: '#090d14', roughness: 0.72 });
  for (const dir of [-1, 1]) {
    const screen = new THREE.Mesh(new THREE.BoxGeometry(15 * s, 4.4, 0.6), sightscreenMat);
    screen.position.set(0, 2.2, dir * 82.8 * s * oz);
    root.add(screen);
  }
  const dugoutGlassMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.35,
    roughness: 0.1,
    metalness: 0.8,
  });
  for (const xOff of [-14, 14]) {
    const dugout = new THREE.Mesh(new THREE.BoxGeometry(9, 2.2, 2.6), dugoutGlassMat);
    dugout.position.set(xOff, 1.1, 80.5 * s * oz);
    root.add(dugout);
  }

  // Giant Broadcast Jumbotron Scoreboard at North End
  const scoreboardTexture = createScoreboardTexture(match);
  const scoreboardGroup = new THREE.Group();
  const [sbX, , sbZ] = polarToOval(
    (profile.hasUpperTier ? 142 : 118) * s,
    Math.PI,
    0,
    ox,
    oz,
  );
  const sbY = (profile.hasUpperTier ? 49.5 : 29.0) * s;
  scoreboardGroup.position.set(sbX, sbY, sbZ);
  scoreboardGroup.lookAt(0, sbY - 8, 0);

  scoreboardGroup.add(
    new THREE.Mesh(
      new THREE.BoxGeometry(24 * s, 12 * s, 1.4),
      new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.7, roughness: 0.3 }),
    ),
  );
  const sbScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(22.4 * s, 10.8 * s),
    new THREE.MeshBasicMaterial({ map: scoreboardTexture }),
  );
  sbScreen.position.z = 0.75;
  scoreboardGroup.add(sbScreen);
  root.add(scoreboardGroup);

  // 4. Stepped Concrete Terraces, Glass & Steel Railings, Skyboxes & Vomitories
  const concreteDarkMat = new THREE.MeshStandardMaterial({
    map: concreteGridTex,
    color: '#1b2434',
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.12,
  });
  const concreteMidMat = new THREE.MeshStandardMaterial({
    color: '#182234',
    roughness: 0.78,
    metalness: 0.2,
  });
  const glassRailMat = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    transparent: true,
    opacity: 0.24,
    roughness: 0.08,
    metalness: 0.75,
    side: THREE.DoubleSide,
  });
  const steelRailMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    metalness: 0.85,
    roughness: 0.22,
  });

  const lowerInnerR = 87 * s;
  const lowerOuterR = (profile.hasUpperTier ? 114 : 124) * s;
  const lowerBaseY = 3.2;
  const lowerTopY = (profile.hasUpperTier ? 19.6 : 25.0) * s;
  const lowerRows = profile.hasUpperTier ? 18 : 22;

  root.add(
    createSteppedOvalTierMesh(
      lowerInnerR,
      lowerOuterR,
      lowerBaseY,
      lowerTopY,
      lowerRows,
      ox,
      oz,
      concreteDarkMat,
    ),
  );
  root.add(createOvalBandMesh(84.5 * s, 0, 2.8, 64, ox, oz, concreteMidMat, true));
  addGlassAndSteelRailing(root, 84.8 * s, 2.8, 1.05, ox, oz, glassRailMat, steelRailMat);
  addAisleStairs(
    root,
    profile,
    lowerInnerR,
    lowerOuterR,
    lowerBaseY,
    lowerTopY,
    lowerRows,
  );
  addVomitoryTunnels(
    root,
    profile,
    (lowerInnerR + lowerOuterR) * 0.52,
    (lowerBaseY + lowerTopY) * 0.5 + 1.2,
  );

  const mainLedTex = createLedRibbonTexture(match.ledBannerText, profile.accentColor);
  ledTextures.push(mainLedTex);
  const mainLedMat = new THREE.MeshBasicMaterial({
    map: mainLedTex,
    side: THREE.DoubleSide,
  });

  if (profile.hasUpperTier) {
    const fasciaY0 = 19.8 * s;
    const fasciaY1 = 21.8 * s;
    root.add(
      createOvalTierMesh(
        114.2 * s,
        118.5 * s,
        19.6 * s,
        24.6 * s,
        2,
        64,
        0,
        Math.PI * 2,
        ox,
        oz,
        concreteMidMat,
      ),
    );
    root.add(createOvalBandMesh(115.2 * s, fasciaY0, fasciaY1, 72, ox, oz, mainLedMat, true));
    addExecutiveSkyboxes(
      root,
      115.8 * s,
      21.9 * s,
      24.4 * s,
      ox,
      oz,
      profile.accentColor,
    );

    root.add(
      createSteppedOvalTierMesh(
        118 * s,
        150 * s,
        24.8 * s,
        47.2 * s,
        22,
        ox,
        oz,
        concreteDarkMat,
      ),
    );
    addGlassAndSteelRailing(
      root,
      117.2 * s,
      24.2 * s,
      1.1,
      ox,
      oz,
      glassRailMat,
      steelRailMat,
    );
    addAisleStairs(root, profile, 118 * s, 150 * s, 24.8 * s, 47.2 * s, 22);
    addVomitoryTunnels(root, profile, 134 * s, 36.2 * s);
  } else {
    root.add(
      createOvalBandMesh(
        lowerOuterR + 1.5,
        lowerTopY,
        lowerTopY + 2.2,
        72,
        ox,
        oz,
        mainLedMat,
        true,
      ),
    );
  }

  // Exterior Shell, Open Elevated Concourse Podium & Columns
  const wallHeight = profile.hasUpperTier ? 50.0 * s : 28.0 * s;
  const outerShellMat = new THREE.MeshStandardMaterial({
    map: concreteGridTex,
    color: '#1e293b',
    roughness: 0.72,
    metalness: 0.28,
    side: THREE.DoubleSide,
  });

  if (profile.columnStyle === 'y-columns') {
    // Open architectural under-bowl matching real Motera aerial view:
    // Recessed inner concourse drum + elevated pedestrian podium deck + sloped entry ramps!
    const innerCore = createOvalBandMesh(
      outerBaseR - 22 * s,
      0,
      wallHeight * 0.82,
      64,
      ox,
      oz,
      outerShellMat,
      false,
    );
    root.add(innerCore);

    // Warm lit concourse hospitality band tucked under the bowl
    root.add(
      createOvalBandMesh(
        outerBaseR - 21.5 * s,
        13 * s,
        18 * s,
        64,
        ox,
        oz,
        new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.32 }),
        false,
      ),
    );

    // Elevated pedestrian concourse podium ring around the exterior Y-columns
    const concourseDeckMat = new THREE.MeshStandardMaterial({
      map: concreteGridTex,
      color: '#475569',
      roughness: 0.75,
      emissive: '#fed7aa',
      emissiveIntensity: 0.1,
    });
    root.add(
      createOvalTierMesh(
        outerBaseR - 18 * s,
        outerBaseR + 10 * s,
        11.5 * s,
        11.5 * s,
        2,
        64,
        0,
        Math.PI * 2,
        ox,
        oz,
        concourseDeckMat,
      ),
    );

    // 4 Sloped exterior entry ramps leading up from plaza to elevated podium
    const rampGeom = new THREE.BoxGeometry(10 * s, 1.2, 34 * s);
    for (const rAngle of [0.15, Math.PI * 0.55, Math.PI * 1.15, Math.PI * 1.65]) {
      const [rx, , rz] = polarToOval(outerBaseR + 14 * s, rAngle, 0, ox, oz);
      const ramp = new THREE.Mesh(rampGeom, concourseDeckMat);
      ramp.position.set(rx, 5.8 * s, rz);
      ramp.rotation.y = Math.atan2(-rx, -rz) + Math.PI / 2;
      ramp.rotation.z = 0.34;
      root.add(ramp);
    }
  } else {
    const shell = createOvalBandMesh(
      outerBaseR,
      0,
      wallHeight,
      64,
      ox,
      oz,
      outerShellMat,
      false,
    );
    shell.castShadow = true;
    root.add(shell);

    const finLightCount = 32;
    const finLightGeom = new THREE.BoxGeometry(0.4, wallHeight * 0.65, 0.35);
    const finLightMat = new THREE.MeshBasicMaterial({ color: '#fdba74' });
    const finLights = new THREE.InstancedMesh(finLightGeom, finLightMat, finLightCount);
    const dummyFin = new THREE.Object3D();
    for (let i = 0; i < finLightCount; i++) {
      const theta = (i / finLightCount) * Math.PI * 2;
      const [fx, , fz] = polarToOval(outerBaseR + 0.5, theta, 0, ox, oz);
      dummyFin.position.set(fx, wallHeight * 0.35, fz);
      dummyFin.rotation.set(0, Math.atan2(-fx, -fz), 0);
      dummyFin.updateMatrix();
      finLights.setMatrixAt(i, dummyFin.matrix);
    }
    finLights.instanceMatrix.needsUpdate = true;
    root.add(finLights);
  }

  const pillarMat = new THREE.MeshStandardMaterial({
    color: profile.columnStyle === 'heritage-piers' ? '#a8a29e' : '#cbd5e1',
    roughness: 0.45,
    metalness: profile.columnStyle === 'heritage-piers' ? 0.15 : 0.45,
  });
  const pillarCount = 32;
  const colR = outerBaseR + 3 * s;

  if (profile.columnStyle === 'y-columns') {
    const stemGeom = new THREE.CylinderGeometry(0.6 * s, 0.85 * s, wallHeight * 0.52, 6);
    const armGeom = new THREE.CylinderGeometry(0.42 * s, 0.52 * s, wallHeight * 0.54, 6);
    for (let i = 0; i < pillarCount; i++) {
      const theta = (i / pillarCount) * Math.PI * 2;
      const [px, , pz] = polarToOval(colR, theta, 0, ox, oz);
      const group = new THREE.Group();
      group.position.set(px, 0, pz);
      group.rotation.y = Math.atan2(-px, -pz);

      const stem = new THREE.Mesh(stemGeom, pillarMat);
      stem.position.y = wallHeight * 0.26;
      stem.castShadow = true;
      group.add(stem);

      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(armGeom, pillarMat);
        arm.position.set(side * 3.2 * s, wallHeight * 0.75, -0.4);
        arm.rotation.z = -side * 0.25;
        arm.castShadow = true;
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
      fin.castShadow = true;
      root.add(fin);
    }
  }

  if (profile.hasPavilionTier) {
    const pavInner = (profile.hasUpperTier ? 120 : 104) * s;
    const pavOuter = (profile.hasUpperTier ? 140 : 124) * s;
    const pavBase = (profile.hasUpperTier ? 48.2 : 26.5) * s;
    const pavTop = (profile.hasUpperTier ? 55.2 : 34.5) * s;

    const pavMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.4,
      metalness: 0.48,
    });
    const pav = createOvalTierMesh(
      pavInner,
      pavOuter,
      pavBase,
      pavTop,
      4,
      20,
      -Math.PI / 6,
      Math.PI / 6,
      ox,
      oz,
      pavMat,
    );
    pav.castShadow = true;
    root.add(pav);

    const vipGlowMat = new THREE.MeshStandardMaterial({
      color: profile.accentColor,
      emissive: profile.accentColor,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    root.add(
      createOvalTierMesh(
        pavInner - 0.5,
        pavInner + 0.2,
        pavBase - 0.8,
        pavBase + 2.0,
        1,
        20,
        -Math.PI / 6,
        Math.PI / 6,
        ox,
        oz,
        vipGlowMat,
      ),
    );
  }

  // 5. Roof Architecture, Space-Frame Trusses & Floodlight Pods
  const roofLightMaterial = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#fffbeb',
    emissiveIntensity: 2.3,
    roughness: 0.15,
    side: THREE.DoubleSide,
  });

  const roofGridTex = createWeatheredConcreteTexture(
    profile.roofStyle === 'solar-canopy' ? '#172e4d' : '#cbd5e1',
    profile.roofStyle === 'solar-canopy' ? '#38bdf8' : '#94a3b8',
    24,
    4,
  );
  const roofCanopyMaterial = new THREE.MeshStandardMaterial({
    map: roofGridTex,
    color: profile.roofStyle === 'solar-canopy' ? '#1e3a5f' : '#e2e8f0',
    emissive: profile.roofStyle === 'solar-canopy' ? '#0f172a' : '#475569',
    emissiveIntensity: 0.34,
    roughness: 0.52,
    metalness: profile.roofStyle === 'solar-canopy' ? 0.55 : 0.2,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });

  const ribMat = new THREE.MeshStandardMaterial({
    color: '#64748b',
    metalness: 0.78,
    roughness: 0.28,
  });

  const beamMat = createVolumetricBeamMaterial();
  const roofInnerR = (profile.hasUpperTier ? 104 : 96) * s;
  const roofOuterR = outerBaseR + 4 * s;
  const roofHighY = (profile.hasUpperTier ? 57.5 : 37.5) * s;
  const roofLowY = (profile.hasUpperTier ? 51.2 : 32.5) * s;

  if (profile.roofStyle === 'led-ring') {
    const canopy = createPleatedRoofMesh(
      roofInnerR,
      roofOuterR,
      roofHighY,
      roofLowY,
      36,
      ox,
      oz,
      roofCanopyMaterial,
    );
    root.add(canopy);
    // Exposed inner circular steel space-frame compression truss ring
    root.add(
      createOvalBandMesh(
        roofInnerR - 0.5,
        roofHighY - 0.6,
        roofHighY + 1.4,
        72,
        ox,
        oz,
        ribMat,
        false,
      ),
    );
    addRoofSpaceFrameAndPods(
      root,
      roofInnerR,
      roofOuterR,
      roofHighY,
      roofLowY,
      ox,
      oz,
      ribMat,
      roofLightMaterial,
      0,
      Math.PI * 2,
      true,
    );
    root.add(
      createOvalBandMesh(
        roofInnerR + 0.2,
        roofHighY - 1.3,
        roofHighY + 0.1,
        72,
        ox,
        oz,
        roofLightMaterial,
        true,
      ),
    );
    for (const ang of [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]) {
      const [bx, by, bz] = polarToOval(roofInnerR + 1, ang, roofHighY - 0.6, ox, oz);
      addVolumetricBeam(
        root,
        new THREE.Vector3(bx, by, bz),
        new THREE.Vector3(0, 1.0, 0),
        36 * s,
        beamMat,
        volumetricBeams,
      );
    }
  } else if (profile.roofStyle === 'scalloped-petals') {
    const petals = 12;
    for (let i = 0; i < petals; i++) {
      const a0 = (i / petals) * Math.PI * 2 + 0.04;
      const a1 = ((i + 1) / petals) * Math.PI * 2 - 0.04;
      const petal = createOvalTierMesh(
        roofInnerR,
        roofOuterR,
        roofHighY + 2,
        roofLowY,
        4,
        8,
        a0,
        a1,
        ox,
        oz,
        roofCanopyMaterial,
      );
      petal.castShadow = true;
      root.add(petal);
      root.add(
        createOvalBandMesh(
          roofInnerR,
          roofHighY + 0.8,
          roofHighY + 2.0,
          8,
          ox,
          oz,
          roofLightMaterial,
          true,
          a0,
          a1,
        ),
      );
    }
    addRoofSpaceFrameAndPods(
      root,
      roofInnerR,
      roofOuterR,
      roofHighY + 2,
      roofLowY,
      ox,
      oz,
      ribMat,
      roofLightMaterial,
      0,
      Math.PI * 2,
      true,
    );
    for (const ang of [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]) {
      const [bx, by, bz] = polarToOval(roofInnerR, ang, roofHighY + 1, ox, oz);
      addVolumetricBeam(
        root,
        new THREE.Vector3(bx, by, bz),
        new THREE.Vector3(0, 1.0, 0),
        34 * s,
        beamMat,
        volumetricBeams,
      );
    }
  } else if (
    profile.roofStyle === 'cantilever-canopy' ||
    profile.roofStyle === 'cantilever-towers' ||
    profile.roofStyle === 'solar-canopy'
  ) {
    for (const [a0, a1] of [
      [Math.PI * 0.14, Math.PI * 0.86],
      [Math.PI * 1.14, Math.PI * 1.86],
    ]) {
      const wing = createOvalTierMesh(
        roofInnerR,
        roofOuterR,
        roofHighY,
        roofLowY,
        4,
        24,
        a0,
        a1,
        ox,
        oz,
        roofCanopyMaterial,
      );
      wing.castShadow = true;
      root.add(wing);
      addRoofSpaceFrameAndPods(
        root,
        roofInnerR,
        roofOuterR,
        roofHighY,
        roofLowY,
        ox,
        oz,
        ribMat,
        roofLightMaterial,
        a0,
        a1,
        true,
      );
      root.add(
        createOvalBandMesh(
          roofInnerR,
          roofHighY - 1.1,
          roofHighY,
          24,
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
      addFloodlightTowers(
        root,
        profile,
        outerBaseR + 8 * s,
        72 * s,
        roofLightMaterial,
        beamMat,
        volumetricBeams,
        4,
      );
    } else {
      for (const ang of [Math.PI * 0.5, Math.PI * 1.5]) {
        const [bx, by, bz] = polarToOval(roofInnerR, ang, roofHighY - 0.5, ox, oz);
        addVolumetricBeam(
          root,
          new THREE.Vector3(bx, by, bz),
          new THREE.Vector3(0, 1.0, 0),
          38 * s,
          beamMat,
          volumetricBeams,
        );
      }
    }
  } else if (profile.roofStyle === 'asymmetric-towers') {
    const canopy = createOvalTierMesh(
      roofInnerR,
      roofOuterR,
      roofHighY,
      roofLowY,
      4,
      24,
      -Math.PI * 0.25,
      Math.PI * 0.65,
      ox,
      oz,
      roofCanopyMaterial,
    );
    canopy.castShadow = true;
    root.add(canopy);
    addRoofSpaceFrameAndPods(
      root,
      roofInnerR,
      roofOuterR,
      roofHighY,
      roofLowY,
      ox,
      oz,
      ribMat,
      roofLightMaterial,
      -Math.PI * 0.25,
      Math.PI * 0.65,
      false,
    );
    addFloodlightTowers(
      root,
      profile,
      outerBaseR + 8 * s,
      74 * s,
      roofLightMaterial,
      beamMat,
      volumetricBeams,
      4,
    );
  } else if (profile.roofStyle === 'mountain-pavilion') {
    const canopy = createOvalTierMesh(
      roofInnerR,
      roofOuterR + 4,
      roofHighY + 3,
      roofLowY,
      4,
      16,
      -Math.PI / 5,
      Math.PI / 5,
      ox,
      oz,
      roofCanopyMaterial,
    );
    canopy.castShadow = true;
    root.add(canopy);
    addRoofSpaceFrameAndPods(
      root,
      roofInnerR,
      roofOuterR + 4,
      roofHighY + 3,
      roofLowY,
      ox,
      oz,
      ribMat,
      roofLightMaterial,
      -Math.PI / 5,
      Math.PI / 5,
      false,
    );
    addFloodlightTowers(
      root,
      profile,
      outerBaseR + 7 * s,
      56 * s,
      roofLightMaterial,
      beamMat,
      volumetricBeams,
      4,
    );
  } else {
    const canopy = createOvalTierMesh(
      roofInnerR,
      roofOuterR,
      roofHighY,
      roofLowY,
      4,
      14,
      -Math.PI / 7,
      Math.PI / 7,
      ox,
      oz,
      roofCanopyMaterial,
    );
    canopy.castShadow = true;
    root.add(canopy);
    addRoofSpaceFrameAndPods(
      root,
      roofInnerR,
      roofOuterR,
      roofHighY,
      roofLowY,
      ox,
      oz,
      ribMat,
      roofLightMaterial,
      -Math.PI / 7,
      Math.PI / 7,
      false,
    );
    addFloodlightTowers(
      root,
      profile,
      outerBaseR + 8 * s,
      70 * s,
      roofLightMaterial,
      beamMat,
      volumetricBeams,
      4,
    );
  }

  // 6. HYBRID LOD: Lightweight Overview Seat-Map Tiers (26 small meshes, crisp CanvasTexture dots & lettering!)
  const colorOverview = new THREE.Color(profile.seatColorOverview);
  const colorActive = new THREE.Color(profile.seatColorActive);
  const colorLetter = new THREE.Color(profile.seatColorLetter);

  for (const sec of sections) {
    const range = sectionSeatRanges.get(sec.id);
    const isMoteraUpper =
      profile.id === 'narendra-modi-ahmedabad' && sec.tier === 'Upper';
    const tex = createSectionSeatMapTexture(
      sec,
      seats,
      range?.start ?? 0,
      {
        available: profile.seatColorOverview,
        vip: '#38bdf8',
        occupied: '#1c2431',
        letter: profile.seatColorLetter,
      },
      isMoteraUpper,
    );
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.65,
      metalness: 0.1,
      emissive: new THREE.Color(profile.seatColorActive),
      emissiveIntensity: 0.0,
    });
    const mesh = createOvalTierMesh(
      sec.innerRadius - 0.3,
      sec.outerRadius + 0.3,
      sec.baseElevation + 0.16,
      sec.topElevation + 0.16,
      2,
      8,
      sec.startAngle,
      sec.endAngle,
      ox,
      oz,
      mat,
    );
    mesh.userData = { sectionId: sec.id };
    overviewSectionMeshes.set(sec.id, mesh);
    sectionHitMeshes.push(mesh);
    root.add(mesh);
  }

  // 7. HYBRID LOD: Reusable 3D Sculpted Bucket Seats & Spectators (ONLY active + neighbor sections = max ~3,800 seats!)
  const seatGeom = createSculptedBucketSeatGeometry();
  const seatGrainBump = createSeatGrainBumpTexture();
  const seatDetailTex = createSeatDetailTexture();
  const seatMat = new THREE.MeshStandardMaterial({
    map: seatDetailTex,
    color: '#ffffff',
    roughness: 0.34,
    metalness: 0.14,
    bumpMap: seatGrainBump,
    bumpScale: 0.015,
  });

  const seatMesh = new THREE.InstancedMesh(seatGeom, seatMat, MAX_ACTIVE_SEATS);
  seatMesh.count = 0;
  seatMesh.visible = false;
  seatMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(seatMesh);

  const spectatorGeom = createLeanSpectatorGeometry();
  const spectatorMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.72,
    metalness: 0.04,
  });
  const spectatorMesh = new THREE.InstancedMesh(
    spectatorGeom,
    spectatorMat,
    MAX_ACTIVE_SEATS,
  );
  spectatorMesh.count = 0;
  spectatorMesh.visible = false;
  spectatorMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(spectatorMesh);

  const crowdPalette = [
    new THREE.Color(match.homeColor),
    new THREE.Color(match.homeColor).lerp(new THREE.Color('#ffffff'), 0.25),
    new THREE.Color(match.awayColor),
    new THREE.Color('#e2e8f0'),
    new THREE.Color('#334155'),
    new THREE.Color('#f59e0b'),
  ];

  // 8. Subtle Twinkling Camera Flashes
  const flashCount = 140;
  const flashPositions = new Float32Array(flashCount * 3);
  for (let i = 0; i < flashCount; i++) {
    const pick = seats[Math.floor((i / flashCount) * seats.length)];
    flashPositions[i * 3] = pick.position[0];
    flashPositions[i * 3 + 1] = pick.position[1] - 0.15;
    flashPositions[i * 3 + 2] = pick.position[2];
  }
  const flashGeom = new THREE.BufferGeometry();
  flashGeom.setAttribute('position', new THREE.BufferAttribute(flashPositions, 3));
  const flashMat = new THREE.PointsMaterial({
    color: '#ffffff',
    size: 1.3,
    transparent: true,
    opacity: 0.68,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const crowdFlashes = new THREE.Points(flashGeom, flashMat);
  root.add(crowdFlashes);

  return {
    root,
    seatMesh,
    spectatorMesh,
    overviewSectionMeshes,
    sectionHitMeshes,
    crowdFlashes,
    ledTextures,
    scoreboardTexture,
    roofLightMaterial,
    cityGroundMaterial,
    roofCanopyMaterial,
    skylineMaterial,
    volumetricBeams,
    turfBounceLight,
    hemiLight,
    sunLight,
    crowdPalette,
    colors: {
      availableOverview: colorOverview,
      availableActive: colorActive,
      letterAccent: colorLetter,
    },
  };
}

/**
 * Disposes every geometry, material, and texture in a built stadium tree cleanly.
 */
export function disposeBuiltStadium(built: BuiltStadium) {
  const disposeMat = (m: THREE.Material) => {
    const std = m as THREE.MeshStandardMaterial;
    std.map?.dispose();
    std.bumpMap?.dispose();
    std.roughnessMap?.dispose();
    std.emissiveMap?.dispose();
    m.dispose();
  };

  built.root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach(disposeMat);
      } else {
        disposeMat(obj.material);
      }
    }
  });
  built.ledTextures.forEach((t) => t.dispose());
  built.scoreboardTexture.dispose();
}
