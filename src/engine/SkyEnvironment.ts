import * as THREE from 'three';

export interface SkyDomeHandle {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  setMode: (isDay: boolean) => void;
  updateTime: (seconds: number) => void;
  dispose: () => void;
}

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uZenithColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uCloudColor;
  uniform float uStarIntensity;
  uniform float uTime;
  varying vec3 vWorldPos;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float hash2(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash2(i);
    float b = hash2(i + vec2(1.0, 0.0));
    float c = hash2(i + vec2(0.0, 1.0));
    float d = hash2(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * noise2(p);
      p = p * 2.03 + vec2(11.3, 7.1);
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldPos);
    float h = clamp(dir.y, 0.0, 1.0);

    vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.25, h));
    col = mix(col, uZenithColor, smoothstep(0.20, 0.85, h));

    // Procedural wispy atmospheric clouds above horizon
    if (h > 0.04) {
      vec2 cloudUv = dir.xz / (h + 0.18) * 1.35 + vec2(uTime * 0.004, uTime * 0.0015);
      float n = fbm(cloudUv);
      float cloudMask = smoothstep(0.48, 0.78, n) * smoothstep(0.04, 0.26, h);
      col = mix(col, uCloudColor, cloudMask * 0.42);
    }

    // Crisp twilight starfield at night
    if (uStarIntensity > 0.01 && h > 0.09) {
      vec3 grid = floor(dir * 290.0);
      float s = hash(grid);
      if (s > 0.9968) {
        float twinkle = smoothstep(0.9968, 1.0, s) * smoothstep(0.09, 0.38, h);
        col += vec3(0.85, 0.92, 1.0) * twinkle * uStarIntensity;
      }
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * Procedural atmospheric sky dome with wispy FBM clouds & night starfield.
 */
export function createAtmosphericSkyDome(): SkyDomeHandle {
  const material = new THREE.ShaderMaterial({
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenithColor: { value: new THREE.Color('#02040a') },
      uMidColor: { value: new THREE.Color('#0a1326') },
      uHorizonColor: { value: new THREE.Color('#211713') },
      uCloudColor: { value: new THREE.Color('#2a2328') },
      uStarIntensity: { value: 1.0 },
      uTime: { value: 0.0 },
    },
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(960, 48, 32), material);

  const setMode = (isDay: boolean) => {
    if (isDay) {
      material.uniforms.uZenithColor.value.set('#1a6ad4');
      material.uniforms.uMidColor.value.set('#5fa8eb');
      material.uniforms.uHorizonColor.value.set('#d5ecfc');
      material.uniforms.uCloudColor.value.set('#ffffff');
      material.uniforms.uStarIntensity.value = 0.0;
    } else {
      material.uniforms.uZenithColor.value.set('#02040a');
      material.uniforms.uMidColor.value.set('#0a1326');
      material.uniforms.uHorizonColor.value.set('#211713');
      material.uniforms.uCloudColor.value.set('#2b242a');
      material.uniforms.uStarIntensity.value = 1.0;
    }
  };

  const updateTime = (seconds: number) => {
    material.uniforms.uTime.value = seconds;
  };

  const dispose = () => {
    mesh.geometry.dispose();
    material.dispose();
  };

  return { mesh, material, setMode, updateTime, dispose };
}

/**
 * Generates an environment cubemap texture using PMREMGenerator for PBR reflections.
 */
export function createStadiumEnvTexture(
  renderer: THREE.WebGLRenderer,
  isDay: boolean,
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(isDay ? '#7cc4f5' : '#080d17');

  const ringGeom = new THREE.TorusGeometry(12, 0.9, 8, 48);
  ringGeom.rotateX(Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: isDay ? '#fffbeb' : '#fef3c7',
  });
  const ring = new THREE.Mesh(ringGeom, ringMat);
  ring.position.y = 8;
  envScene.add(ring);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(45, 45),
    new THREE.MeshBasicMaterial({ color: isDay ? '#2e6b2e' : '#132418' }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -5;
  envScene.add(ground);

  const rt = pmrem.fromScene(envScene, 0.04);
  ringGeom.dispose();
  ringMat.dispose();
  ground.geometry.dispose();
  (ground.material as THREE.Material).dispose();
  pmrem.dispose();

  return rt.texture;
}
