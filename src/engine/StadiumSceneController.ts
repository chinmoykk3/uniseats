import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { polarToOval } from '../data/stadiumData';
import {
  CameraStage,
  CameraViewPreset,
  LightingMode,
  MatchInfo,
  SeatRecord,
  SectionConfig,
  StadiumProfile,
} from '../types/stadium';
import {
  checkModelExists,
  loadBakedGlbModel,
  LoadedBakedModel,
} from './BakedModelLoader';
import {
  createAtmosphericSkyDome,
  createStadiumEnvTexture,
  SkyDomeHandle,
} from './SkyEnvironment';
import {
  buildIndianStadium,
  BuiltStadium,
  COLOR_HOVERED,
  COLOR_OCCUPIED,
  COLOR_OCCUPIED_DIM,
  COLOR_SELECTED,
  COLOR_VIP_AVAILABLE,
  disposeBuiltStadium,
  MAX_ACTIVE_SEATS,
} from './StadiumBuilder';
import { createLedRibbonTexture, createScoreboardTexture } from './textures';

export interface ProjectedPin {
  sectionId: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface BakedModelStatus {
  active: boolean;
  loading: boolean;
  progress: number;
  label?: string;
  error?: string;
}

export interface ControllerCallbacks {
  onSectionHover: (section: SectionConfig | null) => void;
  onSectionSelect: (section: SectionConfig) => void;
  onSeatHover: (seat: SeatRecord | null) => void;
  onSeatClick: (seat: SeatRecord) => void;
  onPinsUpdate: (pins: ProjectedPin[]) => void;
  onBakedModelStatus?: (status: BakedModelStatus) => void;
}

const OVERVIEW_TARGET = new THREE.Vector3(0, 12, -10);

export class StadiumSceneController {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private bloomEnabled = false;
  private controls: OrbitControls;
  private built: BuiltStadium;
  private bakedModel: LoadedBakedModel | null = null;
  private bakedLoadToken = 0;
  private skyDome: SkyDomeHandle;
  private envNightTex: THREE.Texture;
  private envDayTex: THREE.Texture;

  private profile: StadiumProfile;
  private sections: SectionConfig[];
  private seats: SeatRecord[];
  private sectionMap: Map<string, SectionConfig>;
  private sectionSeatRanges: Map<string, { start: number; count: number }>;
  private callbacks: ControllerCallbacks;

  private stage: CameraStage = 'overview';
  private activeSection: SectionConfig | null = null;
  private hoveredSectionId: string | null = null;
  private hoveredSeatIndex: number | null = null;
  private selectedSeatIndices = new Set<number>();
  private previewSeatIndex: number | null = null;
  private lightingMode: LightingMode = 'night';

  // Active LOD seat mapping (instanceId -> global seat index)
  private activeSeatGlobalIndices: number[] = [];

  private isTransitioning = false;
  private transStartTime = 0;
  private transDuration = 1000;
  private startCamPos = new THREE.Vector3();
  private endCamPos = new THREE.Vector3();
  private startTarget = new THREE.Vector3();
  private endTarget = new THREE.Vector3();

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2(-99, -99);
  private pointerDownPos = { x: 0, y: 0 };
  private isPointerDown = false;
  private isPointerInside = false;
  private lastRaycastTime = 0;

  private animFrameId = 0;
  private lastTime = performance.now();
  private lastPinsUpdateTime = 0;
  private lastCamSignature = '';
  private sectionPinAnchors: { section: SectionConfig; worldPos: THREE.Vector3 }[] = [];

  constructor(
    container: HTMLElement,
    profile: StadiumProfile,
    sections: SectionConfig[],
    seats: SeatRecord[],
    sectionSeatRanges: Map<string, { start: number; count: number }>,
    match: MatchInfo,
    callbacks: ControllerCallbacks,
  ) {
    this.container = container;
    this.profile = profile;
    this.sections = sections;
    this.seats = seats;
    this.sectionSeatRanges = sectionSeatRanges;
    this.sectionMap = new Map(sections.map((s) => [s.id, s]));
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#04070e');
    this.scene.fog = new THREE.FogExp2('#070b14', 0.00105);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.5, 2200);
    this.camera.position.copy(this.getOverviewPos());

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    container.appendChild(this.renderer.domElement);

    this.skyDome = createAtmosphericSkyDome();
    this.scene.add(this.skyDome.mesh);
    this.envNightTex = createStadiumEnvTexture(this.renderer, false);
    this.envDayTex = createStadiumEnvTexture(this.renderer, true);
    this.scene.environment = this.envNightTex;
    this.scene.environmentIntensity = 0.78;

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.35, 0.45, 0.85);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.target.copy(OVERVIEW_TARGET);
    this.applyOverviewConstraints();

    this.built = buildIndianStadium(profile, sections, seats, sectionSeatRanges, match);
    this.scene.add(this.built.root);
    this.computePinAnchors(sections);
    this.renderer.shadowMap.needsUpdate = true;

    this.bindEvents();
    this.startLoop();
    void this.tryAutoLoadBakedModel(profile);
  }

  private async tryAutoLoadBakedModel(profile: StadiumProfile) {
    const candidateUrl = profile.bakedModelUrl ?? `./models/${profile.id}.glb`;
    const token = ++this.bakedLoadToken;
    const exists = await checkModelExists(candidateUrl);
    if (!exists || token !== this.bakedLoadToken) return;
    await this.loadBakedModelFromUrl(candidateUrl, `${profile.name} (Baked)`, token);
  }

  public async loadBakedModelFromFile(file: File) {
    const objectUrl = URL.createObjectURL(file);
    const token = ++this.bakedLoadToken;
    try {
      await this.loadBakedModelFromUrl(objectUrl, file.name, token);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  private async loadBakedModelFromUrl(url: string, label: string, token: number) {
    this.callbacks.onBakedModelStatus?.({
      active: false,
      loading: true,
      progress: 0,
      label,
    });
    try {
      const loaded = await loadBakedGlbModel(url, (progress) => {
        if (token === this.bakedLoadToken) {
          this.callbacks.onBakedModelStatus?.({
            active: false,
            loading: true,
            progress,
            label,
          });
        }
      });

      if (token !== this.bakedLoadToken) {
        loaded.dispose();
        return;
      }

      this.clearBakedModel(false);
      this.bakedModel = loaded;
      this.built.root.add(loaded.group);
      this.built.proceduralVisualGroup.visible = false;
      this.refreshOverviewHoverHighlight();
      this.callbacks.onBakedModelStatus?.({
        active: true,
        loading: false,
        progress: 100,
        label,
      });
    } catch (err) {
      if (token === this.bakedLoadToken) {
        this.callbacks.onBakedModelStatus?.({
          active: false,
          loading: false,
          progress: 0,
          error: err instanceof Error ? err.message : 'Failed to load .glb',
        });
      }
    }
  }

  public clearBakedModel(notify = true) {
    if (this.bakedModel) {
      this.built.root.remove(this.bakedModel.group);
      this.bakedModel.dispose();
      this.bakedModel = null;
    }
    this.built.proceduralVisualGroup.visible = true;
    this.refreshOverviewHoverHighlight();
    if (notify) {
      this.callbacks.onBakedModelStatus?.({ active: false, loading: false, progress: 0 });
    }
  }

  private getOverviewPos(): THREE.Vector3 {
    const s = Math.max(0.84, this.profile.bowlScale);
    return new THREE.Vector3(-125 * s, 112 * s, 215 * s);
  }

  private computePinAnchors(sections: SectionConfig[]) {
    this.sectionPinAnchors = sections.map((sec) => {
      const midAngle = (sec.startAngle + sec.endAngle) / 2;
      const midR = (sec.innerRadius + sec.outerRadius) / 2;
      const midY = sec.topElevation + 2.8;
      const [x, y, z] = polarToOval(
        midR,
        midAngle,
        midY,
        this.profile.ovalScaleX,
        this.profile.ovalScaleZ,
      );
      return { section: sec, worldPos: new THREE.Vector3(x, y, z) };
    });
  }

  /**
   * Populates the 3D sculpted seatMesh & spectatorMesh ONLY for the active section + adjacent wings
   * while distant stands remain ultra-fast textured tiers.
   */
  private updateSectionLOD(section: SectionConfig | null) {
    const { seatMesh, spectatorMesh, overviewSectionMeshes, crowdPalette } = this.built;

    if (!section) {
      seatMesh.visible = false;
      seatMesh.count = 0;
      spectatorMesh.visible = false;
      spectatorMesh.count = 0;
      this.activeSeatGlobalIndices = [];
      for (const mesh of overviewSectionMeshes.values()) {
        mesh.visible = true;
      }
      return;
    }

    // Gather active section + left/right neighbors on the same tier
    const sameTier = this.sections.filter((s) => s.tier === section.tier);
    const idxInTier = sameTier.findIndex((s) => s.id === section.id);
    const lodSections: SectionConfig[] = [section];
    if (sameTier.length > 2 && idxInTier >= 0) {
      const prev = sameTier[(idxInTier - 1 + sameTier.length) % sameTier.length];
      const next = sameTier[(idxInTier + 1) % sameTier.length];
      if (prev.id !== section.id) lodSections.push(prev);
      if (next.id !== section.id && next.id !== prev.id) lodSections.push(next);
    }

    const lodIds = new Set(lodSections.map((s) => s.id));
    for (const [id, mesh] of overviewSectionMeshes.entries()) {
      mesh.visible = !lodIds.has(id);
    }
    if (this.bakedModel) {
      for (const mesh of overviewSectionMeshes.values()) {
        const mat = mesh.material as THREE.MeshStandardMaterial;
        mat.transparent = true;
        mat.opacity = 0.0;
      }
    }

    const dummy = new THREE.Object3D();
    const activeIndices: number[] = [];
    let specCount = 0;

    for (const sec of lodSections) {
      const range = this.sectionSeatRanges.get(sec.id);
      if (!range) continue;
      for (let i = 0; i < range.count; i++) {
        if (activeIndices.length >= MAX_ACTIVE_SEATS) break;
        const gIdx = range.start + i;
        const seat = this.seats[gIdx];
        const instIdx = activeIndices.length;
        activeIndices.push(gIdx);

        dummy.position.set(seat.position[0], seat.position[1] - 1.25, seat.position[2]);
        dummy.rotation.set(0, seat.rotationY, 0);
        dummy.updateMatrix();
        seatMesh.setMatrixAt(instIdx, dummy.matrix);

        if (seat.status === 'occupied' && !seat.isLetterAccent && specCount < MAX_ACTIVE_SEATS) {
          dummy.position.set(seat.position[0], seat.position[1] - 1.18, seat.position[2]);
          dummy.rotation.set(0, seat.rotationY + ((specCount % 5) - 2) * 0.08, 0);
          dummy.updateMatrix();
          spectatorMesh.setMatrixAt(specCount, dummy.matrix);
          spectatorMesh.setColorAt(
            specCount,
            crowdPalette[(specCount * 7 + seat.row) % crowdPalette.length],
          );
          specCount++;
        }
      }
    }

    this.activeSeatGlobalIndices = activeIndices;
    seatMesh.count = activeIndices.length;
    seatMesh.visible = true;
    seatMesh.instanceMatrix.needsUpdate = true;
    seatMesh.computeBoundingSphere();

    spectatorMesh.count = specCount;
    spectatorMesh.visible = specCount > 0;
    spectatorMesh.instanceMatrix.needsUpdate = true;
    if (spectatorMesh.instanceColor) spectatorMesh.instanceColor.needsUpdate = true;

    this.refreshSeatColors();
  }

  public loadStadium(
    profile: StadiumProfile,
    sections: SectionConfig[],
    seats: SeatRecord[],
    sectionSeatRanges: Map<string, { start: number; count: number }>,
    match: MatchInfo,
  ) {
    this.clearBakedModel(true);
    this.scene.remove(this.built.root);
    disposeBuiltStadium(this.built);

    this.profile = profile;
    this.sections = sections;
    this.seats = seats;
    this.sectionSeatRanges = sectionSeatRanges;
    this.sectionMap = new Map(sections.map((s) => [s.id, s]));
    this.stage = 'overview';
    this.activeSection = null;
    this.hoveredSectionId = null;
    this.hoveredSeatIndex = null;
    this.previewSeatIndex = null;
    this.selectedSeatIndices.clear();
    this.activeSeatGlobalIndices = [];
    this.lastCamSignature = '';

    this.built = buildIndianStadium(profile, sections, seats, sectionSeatRanges, match);
    this.scene.add(this.built.root);
    this.computePinAnchors(sections);

    this.setLightingMode(this.lightingMode);
    this.renderer.shadowMap.needsUpdate = true;
    this.applyOverviewConstraints();
    this.startCameraTransition(this.getOverviewPos(), OVERVIEW_TARGET, 850);
    void this.tryAutoLoadBakedModel(profile);
  }

  private applyOverviewConstraints() {
    this.controls.enablePan = true;
    this.controls.enableZoom = true;
    this.controls.minDistance = 75;
    this.controls.maxDistance = 390;
    this.controls.minPolarAngle = 0.15;
    this.controls.maxPolarAngle = Math.PI * 0.46;
  }

  private applySectionConstraints() {
    this.controls.enablePan = true;
    this.controls.enableZoom = true;
    this.controls.minDistance = 14;
    this.controls.maxDistance = 125;
    this.controls.minPolarAngle = 0.18;
    this.controls.maxPolarAngle = Math.PI * 0.55;
  }

  private applySeatConstraints() {
    this.controls.enablePan = false;
    this.controls.enableZoom = false;
    this.controls.minDistance = 0.4;
    this.controls.maxDistance = 3;
    this.controls.minPolarAngle = 0.7;
    this.controls.maxPolarAngle = Math.PI * 0.62;
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointerleave', this.handlePointerLeave);
  }

  public dispose() {
    cancelAnimationFrame(this.animFrameId);
    window.removeEventListener('resize', this.handleResize);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointerleave', this.handlePointerLeave);
    this.clearBakedModel(false);
    disposeBuiltStadium(this.built);
    this.skyDome.dispose();
    this.envNightTex.dispose();
    this.envDayTex.dispose();
    this.controls.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
    this.lastCamSignature = '';
  };

  private handlePointerMove = (e: PointerEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.isPointerInside = true;

    const now = performance.now();
    if (!this.isPointerDown && now - this.lastRaycastTime >= 50) {
      this.lastRaycastTime = now;
      this.performHoverRaycast();
    }
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.isPointerDown = true;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent) => {
    this.isPointerDown = false;
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    if (this.stage === 'overview') {
      const hits = this.raycaster.intersectObjects(this.built.sectionHitMeshes, false);
      if (hits.length > 0) {
        const secId = hits[0].object.userData.sectionId as string;
        const sec = this.sectionMap.get(secId);
        if (sec) this.callbacks.onSectionSelect(sec);
      }
      return;
    }

    if (this.stage === 'section' || this.stage === 'seat') {
      const hits = this.raycaster.intersectObject(this.built.seatMesh, false);
      if (hits.length > 0 && hits[0].instanceId !== undefined) {
        const globalIdx = this.activeSeatGlobalIndices[hits[0].instanceId];
        if (globalIdx === undefined) return;
        const seat = this.seats[globalIdx];
        if (!seat) return;
        if (seat.status === 'available' || this.selectedSeatIndices.has(globalIdx)) {
          this.callbacks.onSeatClick(seat);
        }
      }
    }
  };

  private handlePointerLeave = () => {
    this.isPointerInside = false;
    this.isPointerDown = false;
    if (this.hoveredSectionId !== null) {
      this.hoveredSectionId = null;
      this.callbacks.onSectionHover(null);
      this.refreshOverviewHoverHighlight();
    }
    if (this.hoveredSeatIndex !== null) {
      this.hoveredSeatIndex = null;
      this.callbacks.onSeatHover(null);
      this.refreshSeatColors();
    }
  };

  private performHoverRaycast() {
    if (!this.isPointerInside || this.isTransitioning) return;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    if (this.stage === 'overview') {
      const hits = this.raycaster.intersectObjects(this.built.sectionHitMeshes, false);
      const nextSecId =
        hits.length > 0 ? (hits[0].object.userData.sectionId as string) : null;
      if (nextSecId !== this.hoveredSectionId) {
        this.hoveredSectionId = nextSecId;
        this.renderer.domElement.style.cursor = nextSecId ? 'pointer' : 'grab';
        this.callbacks.onSectionHover(
          nextSecId ? (this.sectionMap.get(nextSecId) ?? null) : null,
        );
        this.refreshOverviewHoverHighlight();
      }
      return;
    }

    const hits = this.raycaster.intersectObject(this.built.seatMesh, false);
    let nextSeatGlobalIdx: number | null = null;
    if (hits.length > 0 && hits[0].instanceId !== undefined) {
      const gIdx = this.activeSeatGlobalIndices[hits[0].instanceId];
      const candidate = gIdx !== undefined ? this.seats[gIdx] : undefined;
      if (
        candidate &&
        (!this.activeSection || candidate.sectionId === this.activeSection.id)
      ) {
        nextSeatGlobalIdx = gIdx;
      }
    }

    if (nextSeatGlobalIdx !== this.hoveredSeatIndex) {
      this.hoveredSeatIndex = nextSeatGlobalIdx;
      const seat = nextSeatGlobalIdx !== null ? this.seats[nextSeatGlobalIdx] : null;
      this.renderer.domElement.style.cursor =
        seat && (seat.status === 'available' || this.selectedSeatIndices.has(seat.globalIndex))
          ? 'pointer'
          : 'grab';
      this.callbacks.onSeatHover(seat);
      this.refreshSeatColors();
    }
  }

  private refreshOverviewHoverHighlight() {
    const isBaked = this.bakedModel !== null;
    for (const [secId, mesh] of this.built.overviewSectionMeshes.entries()) {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      const isHovered = secId === this.hoveredSectionId;
      mat.transparent = isBaked;
      mat.opacity = isBaked ? (isHovered ? 0.32 : 0.0) : 1.0;
      mat.emissiveIntensity = isHovered ? 0.55 : 0.0;
    }
  }

  public flyToOverview() {
    this.stage = 'overview';
    this.activeSection = null;
    this.previewSeatIndex = null;
    this.hoveredSeatIndex = null;
    this.lastCamSignature = '';
    this.updateSectionLOD(null);
    this.refreshOverviewHoverHighlight();
    this.applyOverviewConstraints();
    this.startCameraTransition(this.getOverviewPos(), OVERVIEW_TARGET, 950);
  }

  public flyToViewPreset(preset: CameraViewPreset) {
    this.stage = 'overview';
    this.activeSection = null;
    this.previewSeatIndex = null;
    this.hoveredSeatIndex = null;
    this.lastCamSignature = '';
    this.updateSectionLOD(null);
    this.refreshOverviewHoverHighlight();

    const s = Math.max(0.84, this.profile.bowlScale);
    if (preset === 'broadcast') {
      this.controls.enablePan = true;
      this.controls.enableZoom = true;
      this.controls.minDistance = 20;
      this.controls.maxDistance = 320;
      this.controls.minPolarAngle = 0.15;
      this.controls.maxPolarAngle = Math.PI * 0.49;
      this.callbacks.onPinsUpdate([]);
      this.startCameraTransition(
        new THREE.Vector3(0, 34 * s, 102 * s),
        new THREE.Vector3(0, 2, -16),
        950,
      );
      return;
    }

    if (preset === 'pitchside') {
      this.controls.enablePan = true;
      this.controls.enableZoom = true;
      this.controls.minDistance = 12;
      this.controls.maxDistance = 280;
      this.controls.minPolarAngle = 0.15;
      this.controls.maxPolarAngle = Math.PI * 0.54;
      this.callbacks.onPinsUpdate([]);
      this.startCameraTransition(
        new THREE.Vector3(24 * s, 3.0, 68 * s),
        new THREE.Vector3(0, 18 * s, -68 * s),
        950,
      );
      return;
    }

    this.applyOverviewConstraints();
    this.startCameraTransition(this.getOverviewPos(), OVERVIEW_TARGET, 950);
  }

  public flyToSection(section: SectionConfig) {
    this.stage = 'section';
    this.activeSection = section;
    this.previewSeatIndex = null;
    this.hoveredSectionId = null;
    this.callbacks.onPinsUpdate([]);
    this.updateSectionLOD(section);
    this.applySectionConstraints();

    const s = this.profile.bowlScale;
    const midAngle = (section.startAngle + section.endAngle) / 2;
    const midR = (section.innerRadius + section.outerRadius) / 2;
    const midY = (section.baseElevation + section.topElevation) / 2;

    const camR =
      (section.tier === 'Lower' ? 42 : section.tier === 'Pavilion' ? 56 : 50) * s;
    const camY =
      (section.tier === 'Lower' ? 20 : section.tier === 'Pavilion' ? 40 : 32) * s;

    const [cx, cy, cz] = polarToOval(
      camR,
      midAngle,
      camY,
      this.profile.ovalScaleX,
      this.profile.ovalScaleZ,
    );
    const [tx, ty, tz] = polarToOval(
      midR,
      midAngle,
      midY,
      this.profile.ovalScaleX,
      this.profile.ovalScaleZ,
    );

    this.startCameraTransition(
      new THREE.Vector3(cx, cy, cz),
      new THREE.Vector3(tx, ty, tz),
      900,
    );
  }

  public flyToSeat(seat: SeatRecord) {
    this.stage = 'seat';
    this.previewSeatIndex = seat.globalIndex;
    const sec = this.sectionMap.get(seat.sectionId) ?? null;
    if (sec && sec.id !== this.activeSection?.id) {
      this.activeSection = sec;
      this.updateSectionLOD(sec);
    } else {
      this.refreshSeatColors();
    }
    this.callbacks.onPinsUpdate([]);

    this.applySeatConstraints();

    const eyePos = new THREE.Vector3(...seat.position);
    const pitchTarget = new THREE.Vector3(...seat.lookAt);
    const lookDir = pitchTarget.clone().sub(eyePos).normalize();
    const orbitTarget = eyePos.clone().add(lookDir.multiplyScalar(1.6));

    this.startCameraTransition(eyePos, orbitTarget, 900);
  }

  private startCameraTransition(
    endPos: THREE.Vector3,
    endTarget: THREE.Vector3,
    durationMs: number,
  ) {
    this.isTransitioning = true;
    this.transStartTime = performance.now();
    this.transDuration = durationMs;
    this.startCamPos.copy(this.camera.position);
    this.endCamPos.copy(endPos);
    this.startTarget.copy(this.controls.target);
    this.endTarget.copy(endTarget);
  }

  public setSelectedSeats(indices: Set<number>) {
    this.selectedSeatIndices = new Set(indices);
    this.refreshSeatColors();
  }

  public setBloomEnabled(enabled: boolean) {
    this.bloomEnabled = enabled;
  }

  public setLightingMode(mode: LightingMode) {
    this.lightingMode = mode;
    const isDay = mode === 'day';
    this.skyDome.setMode(isDay);
    this.scene.environment = isDay ? this.envDayTex : this.envNightTex;
    this.scene.environmentIntensity = isDay ? 0.95 : 0.78;

    this.built.volumetricBeams.forEach((b) => {
      b.visible = !isDay;
    });
    this.built.crowdFlashes.visible = !isDay;

    if (this.built.skylineMaterial) {
      this.built.skylineMaterial.emissiveIntensity = isDay ? 0.04 : 0.72;
    }

    if (isDay) {
      this.scene.background = new THREE.Color('#7cc4f5');
      this.scene.fog = new THREE.FogExp2('#b8def9', 0.00058);
      this.built.hemiLight.intensity = 1.45;
      this.built.sunLight.intensity = 2.85;
      this.built.turfBounceLight.intensity = 90;
      this.built.roofLightMaterial.emissiveIntensity = 0.22;
      this.built.roofCanopyMaterial.emissiveIntensity = 0.08;
      this.built.cityGroundMaterial.color.set('#334155');
      this.bloomPass.strength = 0.12;
      this.renderer.toneMappingExposure = 0.98;
    } else {
      this.scene.background = new THREE.Color('#04070e');
      this.scene.fog = new THREE.FogExp2('#070b14', 0.00105);
      this.built.hemiLight.intensity = 0.85;
      this.built.sunLight.intensity = 1.45;
      this.built.turfBounceLight.intensity = 240;
      this.built.roofLightMaterial.emissiveIntensity = 2.3;
      this.built.roofCanopyMaterial.emissiveIntensity = 0.34;
      this.built.cityGroundMaterial.color.set('#ffffff');
      this.bloomPass.strength = 0.35;
      this.renderer.toneMappingExposure = 1.06;
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  public updateMatch(match: MatchInfo) {
    const [perimeterTex, mainTex] = this.built.ledTextures;
    if (perimeterTex) {
      const fresh = createLedRibbonTexture(
        `UNISEATS • ${this.profile.name.toUpperCase()} • ${match.homeShort} v ${match.awayShort} • `,
        match.homeColor,
      );
      perimeterTex.image = fresh.image;
      perimeterTex.needsUpdate = true;
    }
    if (mainTex) {
      const freshMain = createLedRibbonTexture(match.ledBannerText, this.profile.accentColor);
      mainTex.image = freshMain.image;
      mainTex.needsUpdate = true;
    }
    const freshScore = createScoreboardTexture(match);
    this.built.scoreboardTexture.image = freshScore.image;
    this.built.scoreboardTexture.needsUpdate = true;
  }

  public refreshSeatColors() {
    if (this.activeSeatGlobalIndices.length === 0) return;
    const { seatMesh, colors } = this.built;
    const activeSecId = this.activeSection?.id ?? null;

    for (let instIdx = 0; instIdx < this.activeSeatGlobalIndices.length; instIdx++) {
      const gIdx = this.activeSeatGlobalIndices[instIdx];
      const seat = this.seats[gIdx];

      if (this.selectedSeatIndices.has(gIdx) || gIdx === this.previewSeatIndex) {
        seatMesh.setColorAt(instIdx, COLOR_SELECTED);
        continue;
      }

      if (gIdx === this.hoveredSeatIndex) {
        seatMesh.setColorAt(instIdx, COLOR_HOVERED);
        continue;
      }

      const inActiveSection = activeSecId !== null && seat.sectionId === activeSecId;

      if (seat.isLetterAccent && !inActiveSection) {
        seatMesh.setColorAt(instIdx, colors.letterAccent);
        continue;
      }

      if (seat.status === 'occupied') {
        seatMesh.setColorAt(
          instIdx,
          inActiveSection ? COLOR_OCCUPIED : COLOR_OCCUPIED_DIM,
        );
        continue;
      }

      if (inActiveSection) {
        seatMesh.setColorAt(instIdx, colors.availableActive);
      } else if (seat.sectionCode.startsWith('VIP')) {
        seatMesh.setColorAt(instIdx, COLOR_VIP_AVAILABLE);
      } else {
        seatMesh.setColorAt(instIdx, colors.availableOverview);
      }
    }

    if (seatMesh.instanceColor) {
      seatMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateProjectedPinsIfNeeded(now: number) {
    if (this.stage !== 'overview') return;

    const sig = `${this.camera.position.x.toFixed(1)},${this.camera.position.y.toFixed(1)},${this.camera.position.z.toFixed(1)}|${this.controls.target.x.toFixed(1)},${this.controls.target.y.toFixed(1)},${this.controls.target.z.toFixed(1)}`;
    if (sig === this.lastCamSignature) return;
    if (now - this.lastPinsUpdateTime < 36) return;

    this.lastCamSignature = sig;
    this.lastPinsUpdateTime = now;

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const vec = new THREE.Vector3();

    const pins: ProjectedPin[] = this.sectionPinAnchors.map(({ section, worldPos }) => {
      vec.copy(worldPos).project(this.camera);
      const visible =
        vec.z < 1 && vec.x >= -0.92 && vec.x <= 0.92 && vec.y >= -0.88 && vec.y <= 0.88;
      return {
        sectionId: section.id,
        x: (vec.x * 0.5 + 0.5) * width,
        y: (-vec.y * 0.5 + 0.5) * height,
        visible,
      };
    });

    this.callbacks.onPinsUpdate(pins);
  }

  private startLoop = () => {
    this.animFrameId = requestAnimationFrame(this.startLoop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    for (const tex of this.built.ledTextures) {
      tex.offset.x = (tex.offset.x + dt * 0.045) % 1;
    }
    this.skyDome.updateTime(now * 0.001);

    if (this.built.crowdFlashes.visible) {
      const mat = this.built.crowdFlashes.material as THREE.PointsMaterial;
      mat.opacity = 0.45 + Math.sin(now * 0.008) * 0.25 + Math.cos(now * 0.017) * 0.15;
    }

    if (this.isTransitioning) {
      const elapsed = now - this.transStartTime;
      const t = Math.min(1, elapsed / this.transDuration);
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      this.camera.position.lerpVectors(this.startCamPos, this.endCamPos, ease);
      this.controls.target.lerpVectors(this.startTarget, this.endTarget, ease);

      if (t >= 1) {
        this.isTransitioning = false;
      }
    }

    this.controls.update();

    if (this.bloomEnabled) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.updateProjectedPinsIfNeeded(now);
  };

  public getSectionRange(sectionId: string) {
    return this.sectionSeatRanges.get(sectionId);
  }

  public getLightingMode() {
    return this.lightingMode;
  }
}
