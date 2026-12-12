import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { polarToOval } from '../data/stadiumData';
import {
  CameraStage,
  LightingMode,
  MatchInfo,
  SeatRecord,
  SectionConfig,
} from '../types/stadium';
import {
  BuiltStadium,
  buildNarendraModiStadium,
  COLOR_AVAILABLE_ACTIVE,
  COLOR_AVAILABLE_OVERVIEW,
  COLOR_HOVERED,
  COLOR_LETTER_ACCENT,
  COLOR_OCCUPIED,
  COLOR_OCCUPIED_DIM,
  COLOR_SELECTED,
  COLOR_VIP_AVAILABLE,
} from './StadiumBuilder';
import { createLedRibbonTexture } from './textures';

export interface ProjectedPin {
  sectionId: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface ControllerCallbacks {
  onSectionHover: (section: SectionConfig | null) => void;
  onSectionSelect: (section: SectionConfig) => void;
  onSeatHover: (seat: SeatRecord | null) => void;
  onSeatClick: (seat: SeatRecord) => void;
  onPinsUpdate: (pins: ProjectedPin[]) => void;
}

const OVERVIEW_POS = new THREE.Vector3(165, 136, 195);
const OVERVIEW_TARGET = new THREE.Vector3(0, 10, 0);

export class StadiumSceneController {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private controls: OrbitControls;
  private built: BuiltStadium;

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

  // Camera transition animation state
  private isTransitioning = false;
  private transStartTime = 0;
  private transDuration = 1050; // ms
  private startCamPos = new THREE.Vector3();
  private endCamPos = new THREE.Vector3();
  private startTarget = new THREE.Vector3();
  private endTarget = new THREE.Vector3();

  // Pointer & raycasting
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2(-99, -99);
  private pointerDownPos = { x: 0, y: 0 };
  private isPointerInside = false;

  private animFrameId = 0;
  private lastTime = performance.now();
  private sectionPinAnchors: { section: SectionConfig; worldPos: THREE.Vector3 }[] = [];

  constructor(
    container: HTMLElement,
    sections: SectionConfig[],
    seats: SeatRecord[],
    sectionSeatRanges: Map<string, { start: number; count: number }>,
    match: MatchInfo,
    callbacks: ControllerCallbacks,
  ) {
    this.container = container;
    this.seats = seats;
    this.sectionSeatRanges = sectionSeatRanges;
    this.sectionMap = new Map(sections.map((s) => [s.id, s]));
    this.callbacks = callbacks;

    // Scene & Fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#05070b');
    this.scene.fog = new THREE.FogExp2('#05070b', 0.00145);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.5, 1600);
    this.camera.position.copy(OVERVIEW_POS);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    // Post-processing with subtle bloom for stadium floodlights & city lights
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.45, 0.55, 0.82);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.target.copy(OVERVIEW_TARGET);
    this.applyOverviewConstraints();

    // Build Narendra Modi Stadium 3D Scene
    this.built = buildNarendraModiStadium(sections, seats, match);
    this.scene.add(this.built.root);

    // Compute anchor points for floating 3D section pins
    this.sectionPinAnchors = sections.map((sec) => {
      const midAngle = (sec.startAngle + sec.endAngle) / 2;
      const midR = (sec.innerRadius + sec.outerRadius) / 2;
      const midY = sec.topElevation + 2.8;
      const [x, y, z] = polarToOval(midR, midAngle, midY);
      return { section: sec, worldPos: new THREE.Vector3(x, y, z) };
    });

    this.bindEvents();
    this.startLoop();
  }

  private applyOverviewConstraints() {
    this.controls.enablePan = true;
    this.controls.enableZoom = true;
    this.controls.minDistance = 80;
    this.controls.maxDistance = 370;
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
    this.controls.dispose();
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
  };

  private handlePointerMove = (e: PointerEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.isPointerInside = true;
    this.performHoverRaycast();
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent) => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return; // Ignore drag/orbit gestures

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
        const idx = hits[0].instanceId;
        const seat = this.seats[idx];
        if (!seat) return;

        // If user clicked a seat inside another section while in section view, allow switching
        if (seat.status === 'available' || this.selectedSeatIndices.has(idx)) {
          this.callbacks.onSeatClick(seat);
        }
      }
    }
  };

  private handlePointerLeave = () => {
    this.isPointerInside = false;
    if (this.hoveredSectionId !== null) {
      this.hoveredSectionId = null;
      this.callbacks.onSectionHover(null);
      this.refreshSeatColors();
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
        this.refreshSeatColors();
      }
      return;
    }

    // Section or Seat view: raycast individual seats
    const hits = this.raycaster.intersectObject(this.built.seatMesh, false);
    let nextSeatIdx: number | null = null;
    if (hits.length > 0 && hits[0].instanceId !== undefined) {
      const candidate = this.seats[hits[0].instanceId];
      if (
        candidate &&
        (!this.activeSection || candidate.sectionId === this.activeSection.id)
      ) {
        nextSeatIdx = hits[0].instanceId;
      }
    }

    if (nextSeatIdx !== this.hoveredSeatIndex) {
      this.hoveredSeatIndex = nextSeatIdx;
      const seat = nextSeatIdx !== null ? this.seats[nextSeatIdx] : null;
      this.renderer.domElement.style.cursor =
        seat && (seat.status === 'available' || this.selectedSeatIndices.has(seat.globalIndex))
          ? 'pointer'
          : 'grab';
      this.callbacks.onSeatHover(seat);
      this.refreshSeatColors();
    }
  }

  public flyToOverview() {
    this.stage = 'overview';
    this.activeSection = null;
    this.previewSeatIndex = null;
    this.hoveredSeatIndex = null;
    this.applyOverviewConstraints();
    this.startCameraTransition(OVERVIEW_POS, OVERVIEW_TARGET, 1100);
    this.refreshSeatColors();
  }

  public flyToSection(section: SectionConfig) {
    this.stage = 'section';
    this.activeSection = section;
    this.previewSeatIndex = null;
    this.hoveredSectionId = null;
    this.applySectionConstraints();

    const midAngle = (section.startAngle + section.endAngle) / 2;
    const midR = (section.innerRadius + section.outerRadius) / 2;
    const midY = (section.baseElevation + section.topElevation) / 2;

    // Position camera inside the stadium bowl looking straight at the chosen stand
    const camR =
      section.tier === 'Lower' ? 44 : section.tier === 'Pavilion' ? 58 : 52;
    const camY =
      section.tier === 'Lower' ? 21 : section.tier === 'Pavilion' ? 45 : 34;

    const [cx, cy, cz] = polarToOval(camR, midAngle, camY);
    const [tx, ty, tz] = polarToOval(midR, midAngle, midY);

    this.startCameraTransition(
      new THREE.Vector3(cx, cy, cz),
      new THREE.Vector3(tx, ty, tz),
      1000,
    );
    this.refreshSeatColors();
  }

  public flyToSeat(seat: SeatRecord) {
    this.stage = 'seat';
    this.previewSeatIndex = seat.globalIndex;
    const sec = this.sectionMap.get(seat.sectionId) ?? null;
    if (sec) this.activeSection = sec;

    this.applySeatConstraints();

    const eyePos = new THREE.Vector3(...seat.position);
    // OrbitControls needs a tiny offset between camera.position and target
    const pitchTarget = new THREE.Vector3(...seat.lookAt);
    const lookDir = pitchTarget.clone().sub(eyePos).normalize();
    const orbitTarget = eyePos.clone().add(lookDir.multiplyScalar(1.6));

    this.startCameraTransition(eyePos, orbitTarget, 1050);
    this.refreshSeatColors();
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

  public setLightingMode(mode: LightingMode) {
    this.lightingMode = mode;
    if (mode === 'day') {
      this.scene.background = new THREE.Color('#7cc4f5');
      this.scene.fog = new THREE.FogExp2('#9ad5fa', 0.00085);
      this.built.ambientLight.intensity = 1.25;
      this.built.hemiLight.intensity = 1.35;
      this.built.sunLight.intensity = 2.6;
      this.built.pitchSpotLights.forEach((s) => (s.intensity = 250));
      this.built.roofLightMaterial.emissiveIntensity = 0.25;
      this.built.roofCanopyMaterial.emissiveIntensity = 0.08;
      this.built.cityGroundMaterial.color.set('#1e293b');
      this.bloomPass.strength = 0.14;
      this.renderer.toneMappingExposure = 1.0;
    } else {
      this.scene.background = new THREE.Color('#05070b');
      this.scene.fog = new THREE.FogExp2('#05070b', 0.00145);
      this.built.ambientLight.intensity = 0.55;
      this.built.hemiLight.intensity = 0.65;
      this.built.sunLight.intensity = 0.25;
      this.built.pitchSpotLights.forEach((s) => (s.intensity = 2800));
      this.built.roofLightMaterial.emissiveIntensity = 2.2;
      this.built.roofCanopyMaterial.emissiveIntensity = 0.32;
      this.built.cityGroundMaterial.color.set('#ffffff');
      this.bloomPass.strength = 0.45;
      this.renderer.toneMappingExposure = 1.08;
    }
  }

  public updateMatch(match: MatchInfo) {
    // Update scrolling LED ribbon textures dynamically
    const [perimeterTex, mainTex] = this.built.ledTextures;
    if (perimeterTex) {
      const fresh = createLedRibbonTexture(
        `UNISEATS • NARENDRA MODI STADIUM • ${match.homeShort} v ${match.awayShort} • `,
        match.homeColor,
      );
      perimeterTex.image = fresh.image;
      perimeterTex.needsUpdate = true;
    }
    if (mainTex) {
      const freshMain = createLedRibbonTexture(match.ledBannerText, '#f59e0b');
      mainTex.image = freshMain.image;
      mainTex.needsUpdate = true;
    }
  }

  public refreshSeatColors() {
    const { seatMesh } = this.built;
    const activeSecId = this.activeSection?.id ?? null;

    for (let i = 0; i < this.seats.length; i++) {
      const seat = this.seats[i];

      if (this.selectedSeatIndices.has(i) || i === this.previewSeatIndex) {
        seatMesh.setColorAt(i, COLOR_SELECTED);
        continue;
      }

      if (i === this.hoveredSeatIndex) {
        seatMesh.setColorAt(i, COLOR_HOVERED);
        continue;
      }

      const inActiveSection = activeSecId !== null && seat.sectionId === activeSecId;
      const inHoveredSection =
        this.stage === 'overview' &&
        this.hoveredSectionId !== null &&
        seat.sectionId === this.hoveredSectionId;

      if (seat.isLetterAccent && !inActiveSection) {
        seatMesh.setColorAt(i, COLOR_LETTER_ACCENT);
        continue;
      }

      if (seat.status === 'occupied') {
        seatMesh.setColorAt(
          i,
          activeSecId !== null && !inActiveSection ? COLOR_OCCUPIED_DIM : COLOR_OCCUPIED,
        );
        continue;
      }

      // Available seat
      if (inActiveSection || inHoveredSection) {
        seatMesh.setColorAt(i, COLOR_AVAILABLE_ACTIVE);
      } else if (seat.sectionCode.startsWith('VIP')) {
        seatMesh.setColorAt(i, COLOR_VIP_AVAILABLE);
      } else {
        seatMesh.setColorAt(i, COLOR_AVAILABLE_OVERVIEW);
      }
    }

    if (seatMesh.instanceColor) {
      seatMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateProjectedPins() {
    if (this.stage !== 'overview') {
      this.callbacks.onPinsUpdate([]);
      return;
    }

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const vec = new THREE.Vector3();

    const pins: ProjectedPin[] = this.sectionPinAnchors.map(({ section, worldPos }) => {
      vec.copy(worldPos).project(this.camera);
      const visible = vec.z < 1 && vec.x >= -0.92 && vec.x <= 0.92 && vec.y >= -0.88 && vec.y <= 0.88;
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

    // Animate scrolling LED ribbon boards
    for (const tex of this.built.ledTextures) {
      tex.offset.x = (tex.offset.x + dt * 0.045) % 1;
    }

    // Smooth cubic ease-in-out camera flight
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
    this.composer.render();
    this.updateProjectedPins();
  };

  public getSectionRange(sectionId: string) {
    return this.sectionSeatRanges.get(sectionId);
  }

  public getLightingMode() {
    return this.lightingMode;
  }
}
