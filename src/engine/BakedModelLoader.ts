import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

let sharedGltfLoader: GLTFLoader | null = null;

function getGltfLoader(): GLTFLoader {
  if (sharedGltfLoader) return sharedGltfLoader;
  const draco = new DRACOLoader();
  draco.setDecoderPath('./draco/');
  draco.preload();

  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  sharedGltfLoader = loader;
  return loader;
}

export interface LoadedBakedModel {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Checks whether a static .glb asset exists before invoking GLTFLoader
 * so missing optional models fall back to procedural rendering silently.
 */
export async function checkModelExists(url: string): Promise<boolean> {
  if (url.startsWith('blob:')) return true;
  try {
    const res = await fetch(url, { method: 'HEAD' });
    if (!res.ok) return false;
    const contentType = res.headers.get('content-type') || '';
    // Vite dev server returns text/html (index.html fallback) for missing files
    if (contentType.includes('text/html')) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads a Draco-compressed baked-lightmap .glb stadium model.
 * Preserves 1:1 world scale if already in UniSeats meters (~300m diameter),
 * or auto-fits to ~310m diameter if exported at an arbitrary unit scale.
 */
export function loadBakedGlbModel(
  url: string,
  onProgress?: (pct: number) => void,
): Promise<LoadedBakedModel> {
  const loader = getGltfLoader();

  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (gltf) => {
        const group = gltf.scene;

        // Compute bounding box to auto-normalize arbitrary third-party .glb scales
        const box = new THREE.Box3().setFromObject(group);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxHoriz = Math.max(size.x, size.z);
        if (maxHoriz > 0.001 && (maxHoriz < 120 || maxHoriz > 800)) {
          const targetDiameter = 320;
          const scale = targetDiameter / maxHoriz;
          group.scale.setScalar(scale);
          group.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
        }

        group.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.frustumCulled = true;
            if (obj.material) {
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              mats.forEach((m) => {
                m.needsUpdate = true;
              });
            }
          }
        });

        const dispose = () => {
          group.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.geometry.dispose();
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              mats.forEach((m) => {
                const std = m as THREE.MeshStandardMaterial;
                std.map?.dispose();
                std.emissiveMap?.dispose();
                std.normalMap?.dispose();
                std.roughnessMap?.dispose();
                m.dispose();
              });
            }
          });
        };

        resolve({ group, dispose });
      },
      (evt) => {
        if (onProgress && evt.total > 0) {
          onProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
        }
      },
      (err) => reject(err),
    );
  });
}
