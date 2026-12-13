import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  CameraViewMode,
  KnobId,
  RealtimeTelemetry,
  TrackId,
  WorkstationState,
} from '../store/types';
import {
  createProceduralMaterials,
  createStudioEnvironment,
  ProceduralMaterialSet,
} from './ProceduralMaterials';
import { HardwareModel, ToggleId } from './HardwareModel';
import { SpatialReticles } from './SpatialReticles';

export interface StageInteractionCallbacks {
  onPowerToggle: () => void;
  onBypassToggle: () => void;
  onOverdubToggle: () => void;
  onPadClick: (trackId: TrackId) => void;
  onPadPatternCycle: (trackId: TrackId) => void;
  onKnobChange: (knobId: KnobId, normalizedValue: number) => void;
  onStringPluck: (stringIndex: number, velocity: number) => void;
  onUserFirstTouch: () => void;
  onCameraFreeOrbit: () => void;
  onFrameTick: (dt: number) => void;
}

interface CameraPreset {
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<Exclude<CameraViewMode, 'free'>, CameraPreset> = {
  // Default straight-on symmetric ergonomic view with generous top-left & perimeter margin
  front: {
    pos: new THREE.Vector3(0.0, 9.6, 12.8),
    target: new THREE.Vector3(0.0, 0.35, 0.22),
  },
  // Classic 3/4 angled studio product showcase view (fully framed, zero corner clipping)
  studio: {
    pos: new THREE.Vector3(-4.2, 9.2, 12.8),
    target: new THREE.Vector3(0.15, 0.3, 0.15),
  },
  // Flat overhead performance view for precision strumming and touch
  top: {
    pos: new THREE.Vector3(0.0, 15.8, 2.2),
    target: new THREE.Vector3(0.0, 0.35, 0.25),
  },
  // Close-up angled focus on the 6 bronze acoustic strings
  strings: {
    pos: new THREE.Vector3(3.1, 6.2, 8.2),
    target: new THREE.Vector3(3.15, 0.45, 0.1),
  },
};

/**
 * Three.js 3D Vintage Analog Studio Stage with heroic 3/4 product-photography camera,
 * architectural slate studio desk + rear atmosphere, PMREM softbox reflections,
 * and restrained selective warm-amber post-processing bloom.
 */
export class StageEngine {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private rearLamp: THREE.PointLight;
  private envTexture: THREE.Texture;
  private mats: ProceduralMaterialSet;
  public readonly hardware: HardwareModel;
  private reticles: SpatialReticles;
  private lastLightingMood: string = '';
  private lastPixelRatioCap = 2;

  private roomGeos: THREE.BufferGeometry[] = [];
  private roomMats: THREE.Material[] = [];

  private rafId: number | null = null;
  private lastTime = 0;
  private disposed = false;

  private lastPresetMode: CameraViewMode = 'front';
  private isTransitioningCamera = false;
  private transitionGoalPos = CAMERA_PRESETS.front.pos.clone();
  private transitionGoalTarget = CAMERA_PRESETS.front.target.clone();

  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private tempLocal = new THREE.Vector3();
  private dragKnobId: KnobId | null = null;
  private dragStartY = 0;
  private dragStartVal = 0;
  private isSwipingStrings = false;
  private lastSwipeLocalX = 0;
  private lastSwipeLocalZ = 0;

  private prevAirRightValid = false;
  private prevAirLocalX = 0;
  private prevAirLocalZ = 0;
  private prevAirPinch = false;

  private resizeObserver: ResizeObserver;

  constructor(
    private container: HTMLElement,
    private getState: () => WorkstationState,
    private telemetry: RealtimeTelemetry,
    private callbacks: StageInteractionCallbacks
  ) {
    const initW = Math.max(1, container.clientWidth || window.innerWidth);
    const initH = Math.max(1, container.clientHeight || window.innerHeight);

    // 1. Renderer setup (capped DPR <= 2 per AGENTS.md)
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(initW, initH);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    // 2. Scene & Studio Softbox PMREM Environment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#131416');
    this.scene.fog = new THREE.Fog('#131416', 17, 36);
    this.envTexture = createStudioEnvironment(this.renderer);
    this.scene.environment = this.envTexture;

    // 3. Telephoto-style Studio Camera + Non-Conflicting OrbitControls
    const initialMode = this.getState().viewMode;
    const initialPreset =
      initialMode === 'free' ? CAMERA_PRESETS.front : CAMERA_PRESETS[initialMode];
    this.lastPresetMode = initialMode;

    this.camera = new THREE.PerspectiveCamera(31, initW / initH, 0.1, 70);
    this.camera.position.copy(initialPreset.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(initialPreset.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = true;
    this.controls.panSpeed = 0.65;
    this.controls.rotateSpeed = 0.68;
    this.controls.zoomSpeed = 0.85;
    this.controls.minDistance = 6.5;
    this.controls.maxDistance = 21.0;
    this.controls.minPolarAngle = 0.08;
    this.controls.maxPolarAngle = 1.32;
    this.controls.addEventListener('start', this.onControlsStart);
    this.controls.update();

    // 4. Studio Multi-Point Photography Lighting (Live Mood Switchable)
    this.hemiLight = new THREE.HemisphereLight('#fdedd8', '#1e232a', 0.82);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#ffecd2', 2.85);
    this.keyLight.position.set(9.5, 10.5, 5.2);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 30;
    this.keyLight.shadow.camera.left = -9.5;
    this.keyLight.shadow.camera.right = 9.5;
    this.keyLight.shadow.camera.top = 7.5;
    this.keyLight.shadow.camera.bottom = -7.5;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.radius = 3.5;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#cad8ea', 1.15);
    this.rimLight.position.set(-9.5, 6.2, 5.5);
    this.scene.add(this.rimLight);

    this.rearLamp = new THREE.PointLight('#f2a544', 3.4, 20, 1.8);
    this.rearLamp.position.set(7.6, 2.8, -5.8);
    this.scene.add(this.rearLamp);

    // 5. Materials, Studio Desk & Background Atmosphere
    this.mats = createProceduralMaterials();
    this.buildStudioDeskAndAtmosphere();

    // 6. Hardware Assembly & Restrained Optical Reticles
    this.hardware = new HardwareModel(this.mats);
    this.scene.add(this.hardware.root);

    this.reticles = new SpatialReticles(this.hardware.filterKnobLocalPos);
    this.hardware.consoleTopGroup.add(this.reticles.group);

    // 7. Selective Restrained Warm-Amber Post-Processing Bloom
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(initW, initH),
      0.24, // Subtle photographic halation, never cheesy neon
      0.52,
      0.88 // High threshold: ONLY blooms glowing VU dials, lit amber pads, vibrating flare & halos
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // 8. Events & Resize
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    this.handleResize();

    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  /**
   * Builds a grounded matte dark-slate architectural desk slab with chamfered edges
   * and a subtle warm wood studio equipment rack silhouette in the distant background.
   */
  private buildStudioDeskAndAtmosphere(): void {
    // Grounded thick beveled matte slate studio desk top
    const deskGeo = new RoundedBoxGeometry(22.5, 0.48, 12.8, 3, 0.06);
    this.roomGeos.push(deskGeo);
    const desk = new THREE.Mesh(deskGeo, this.mats.deskSlate);
    desk.position.set(0.4, -0.8, 0.4);
    desk.receiveShadow = true;
    this.scene.add(desk);

    // Distant studio dark floor / back wall plane
    const bgMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#141312'),
      roughness: 0.95,
      metalness: 0.02,
    });
    this.roomMats.push(bgMat);

    const floorGeo = new THREE.PlaneGeometry(70, 50);
    floorGeo.rotateX(-Math.PI / 2);
    this.roomGeos.push(floorGeo);
    const floor = new THREE.Mesh(floorGeo, bgMat);
    floor.position.set(0, -4.5, 0);
    this.scene.add(floor);

    // Tasteful out-of-focus studio outboard walnut rack silhouette in upper-left background
    const rackWoodMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#2c1c12'),
      roughness: 0.72,
      metalness: 0.05,
    });
    const rackFaceMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#18191c'),
      roughness: 0.55,
      metalness: 0.5,
    });
    const pilotLedMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#f0a545'),
    });
    this.roomMats.push(rackWoodMat, rackFaceMat, pilotLedMat);

    const rackBodyGeo = new RoundedBoxGeometry(8.5, 4.2, 2.2, 2, 0.06);
    const rackFaceGeo = new THREE.BoxGeometry(7.9, 1.5, 0.12);
    const pilotGeo = new THREE.SphereGeometry(0.08, 10, 10);
    this.roomGeos.push(rackBodyGeo, rackFaceGeo, pilotGeo);

    const rackGroup = new THREE.Group();
    rackGroup.position.set(-7.6, 0.9, -9.8);
    rackGroup.rotation.y = 0.24;

    const rackShell = new THREE.Mesh(rackBodyGeo, rackWoodMat);
    rackGroup.add(rackShell);

    const rackFace = new THREE.Mesh(rackFaceGeo, rackFaceMat);
    rackFace.position.set(0, 0.65, 1.1);
    rackGroup.add(rackFace);

    const pilotLed = new THREE.Mesh(pilotGeo, pilotLedMat);
    pilotLed.position.set(2.9, 0.75, 1.18);
    rackGroup.add(pilotLed);

    this.scene.add(rackGroup);

    // Subtle vintage speaker cabinet silhouette in rear-right
    const cabGeo = new RoundedBoxGeometry(7.2, 5.2, 2.6, 2, 0.08);
    this.roomGeos.push(cabGeo);
    const cab = new THREE.Mesh(cabGeo, rackWoodMat);
    cab.position.set(4.5, 1.2, -11.4);
    cab.rotation.y = -0.18;
    this.scene.add(cab);
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    // Use capture phase so hardware hit-test runs BEFORE OrbitControls sees pointerdown
    dom.addEventListener('pointerdown', this.onPointerDown, { capture: true });
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('contextmenu', this.onContextMenu);
  }

  private unbindEvents(): void {
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown, { capture: true });
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('contextmenu', this.onContextMenu);
  }

  private updateNdcFromClient(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
  }

  private getCurrentKnobValue(id: KnobId): number {
    const s = this.getState();
    switch (id) {
      case 'filter':
        return s.fx.filterNorm;
      case 'resonance':
        return s.fx.resonanceNorm;
      case 'reverb':
        return s.fx.reverbNorm;
      case 'drive':
        return s.fx.driveNorm;
      case 'master':
        return s.fx.masterNorm;
      case 'tempo':
        return (s.bpm - 70) / 80;
    }
  }

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
    this.updateNdcFromClient(e.clientX, e.clientY);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.hardware.interactiveMeshes, false);
    if (hits.length > 0 && hits[0].object.userData.kind === 'pad') {
      this.callbacks.onUserFirstTouch();
      this.callbacks.onPadPatternCycle(hits[0].object.userData.id as TrackId);
    }
  };

  private onControlsStart = (): void => {
    this.isTransitioningCamera = false;
    if (this.getState().viewMode !== 'free') {
      this.lastPresetMode = 'free';
      this.callbacks.onCameraFreeOrbit();
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button === 2) return;
    this.updateNdcFromClient(e.clientX, e.clientY);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.hardware.interactiveMeshes, false);
    if (hits.length === 0) {
      // Clicked empty desk / background -> allow OrbitControls to rotate freely
      this.controls.enabled = true;
      return;
    }

    // Clicked a hardware control -> temporarily lock OrbitControls so playing never fights camera
    this.controls.enabled = false;
    const hit = hits[0];
    const data = hit.object.userData;

    if (data.kind === 'toggle') {
      const tid = data.id as ToggleId;
      if (tid === 'power') this.callbacks.onPowerToggle();
      else if (tid === 'bypass') {
        this.callbacks.onUserFirstTouch();
        this.callbacks.onBypassToggle();
      } else if (tid === 'overdub') {
        this.callbacks.onUserFirstTouch();
        this.callbacks.onOverdubToggle();
      }
      return;
    }

    this.callbacks.onUserFirstTouch();

    if (data.kind === 'knob') {
      const knobId = data.id as KnobId;
      this.dragKnobId = knobId;
      this.dragStartY = e.clientY;
      this.dragStartVal = this.getCurrentKnobValue(knobId);
      this.renderer.domElement.style.cursor = 'ns-resize';
      return;
    }

    if (data.kind === 'pad') {
      this.callbacks.onPadClick(data.id as TrackId);
      return;
    }

    if (data.kind === 'string') {
      const idx = data.index as number;
      this.isSwipingStrings = true;
      this.tempLocal.copy(hit.point);
      this.hardware.acousticStrings.group.worldToLocal(this.tempLocal);
      this.lastSwipeLocalX = this.tempLocal.x;
      this.lastSwipeLocalZ = this.tempLocal.z;
      if (this.hardware.acousticStrings.triggerPluck(idx, 0.88, this.telemetry)) {
        this.callbacks.onStringPluck(idx, 0.88);
      }
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.dragKnobId) {
      const deltaY = this.dragStartY - e.clientY;
      const nextVal = Math.max(0, Math.min(1, this.dragStartVal + deltaY / 170));
      this.callbacks.onKnobChange(this.dragKnobId, nextVal);
      return;
    }

    this.updateNdcFromClient(e.clientX, e.clientY);
    this.raycaster.setFromCamera(this.ndc, this.camera);

    if (this.isSwipingStrings) {
      const hits = this.raycaster.intersectObjects(this.hardware.acousticStrings.hitTargets, false);
      if (hits.length > 0) {
        this.tempLocal.copy(hits[0].point);
        this.hardware.acousticStrings.group.worldToLocal(this.tempLocal);

        const crossed = this.hardware.acousticStrings.detectCrossedStrings(
          this.lastSwipeLocalX,
          this.lastSwipeLocalZ,
          this.tempLocal.x,
          this.tempLocal.z
        );
        const speed = Math.min(1, Math.abs(this.tempLocal.x - this.lastSwipeLocalX) * 4.5 + 0.5);
        for (let i = 0; i < crossed.length; i++) {
          const sIdx = crossed[i];
          if (this.hardware.acousticStrings.triggerPluck(sIdx, speed, this.telemetry)) {
            this.callbacks.onStringPluck(sIdx, speed);
          }
        }
        this.lastSwipeLocalX = this.tempLocal.x;
        this.lastSwipeLocalZ = this.tempLocal.z;
      }
      return;
    }

    const hits = this.raycaster.intersectObjects(this.hardware.interactiveMeshes, false);
    if (hits.length > 0) {
      const kind = hits[0].object.userData.kind;
      this.renderer.domElement.style.cursor = kind === 'knob' ? 'ns-resize' : 'pointer';
    } else {
      this.renderer.domElement.style.cursor = 'default';
    }
  };

  private onPointerUp = (): void => {
    this.dragKnobId = null;
    this.isSwipingStrings = false;
    this.controls.enabled = true;
    this.renderer.domElement.style.cursor = 'default';
  };

  private processAirRightHand(): void {
    const rh = this.telemetry.rightHand;
    if (!rh.visible) {
      this.telemetry.rightHasWorldPos = false;
      this.telemetry.rightHoverTarget = null;
      this.prevAirRightValid = false;
      this.prevAirPinch = false;
      return;
    }

    const rawLocalX = -4.65 + rh.x * 9.85;
    const rawLocalZ = -2.25 + rh.y * 4.6;

    // Detect magnetic hover over Loop Pads / Toggles or Strings
    const controlHit = this.hardware.hitTestAirControl(rawLocalX, rawLocalZ);
    const chamberX = rawLocalX - this.hardware.stringChamberOffset.x;
    const chamberZ = rawLocalZ - this.hardware.stringChamberOffset.z;

    let displayX = rawLocalX;
    let displayZ = rawLocalZ;

    if (controlHit) {
      // Soft magnetic pull toward hovered button/toggle center for effortless pinching
      displayX = rawLocalX * 0.45 + controlHit.snapX * 0.55;
      displayZ = rawLocalZ * 0.45 + controlHit.snapZ * 0.55;
      this.telemetry.rightHoverTarget = `${controlHit.label}（捏合触发）`;
    } else if (chamberX >= -1.65 && chamberX <= 1.65 && Math.abs(chamberZ) <= 2.38) {
      let nearest = 0;
      let minDist = Infinity;
      for (let i = 0; i < 6; i++) {
        const d = Math.abs(chamberX - this.hardware.acousticStrings.stringXs[i]);
        if (d < minDist) {
          minDist = d;
          nearest = i;
        }
      }
      this.telemetry.rightHoverTarget = `琴弦 #${nearest + 1}（左右划过或捏合发声）`;
    } else {
      this.telemetry.rightHoverTarget = null;
    }

    this.telemetry.rightHasWorldPos = true;
    this.telemetry.rightWorldX = displayX;
    this.telemetry.rightWorldZ = displayZ;

    if (this.prevAirRightValid) {
      const crossed = this.hardware.acousticStrings.detectCrossedStrings(
        this.prevAirLocalX,
        this.prevAirLocalZ,
        chamberX,
        chamberZ
      );
      const velocity = Math.min(1, Math.abs(chamberX - this.prevAirLocalX) * 6.0 + 0.58);
      for (let i = 0; i < crossed.length; i++) {
        const idx = crossed[i];
        if (this.hardware.acousticStrings.triggerPluck(idx, velocity, this.telemetry)) {
          this.callbacks.onStringPluck(idx, velocity);
        }
      }
    }

    this.prevAirLocalX = chamberX;
    this.prevAirLocalZ = chamberZ;
    this.prevAirRightValid = true;

    const pinchJustStarted = rh.pinching && !this.prevAirPinch;
    this.prevAirPinch = rh.pinching;

    if (pinchJustStarted) {
      if (controlHit) {
        if (controlHit.kind === 'pad') {
          this.callbacks.onPadClick(controlHit.id);
        } else if (controlHit.id === 'overdub') {
          this.callbacks.onOverdubToggle();
        } else if (controlHit.id === 'power') {
          this.callbacks.onPowerToggle();
        }
      } else if (chamberX >= -1.65 && chamberX <= 1.65 && Math.abs(chamberZ) <= 2.38) {
        let nearest = 0;
        let minDist = Infinity;
        for (let i = 0; i < 6; i++) {
          const d = Math.abs(chamberX - this.hardware.acousticStrings.stringXs[i]);
          if (d < minDist) {
            minDist = d;
            nearest = i;
          }
        }
        if (minDist < 0.46 && this.hardware.acousticStrings.triggerPluck(nearest, 0.92, this.telemetry)) {
          this.callbacks.onStringPluck(nearest, 0.92);
        }
      }
    }
  }

  public triggerVisualPluck(stringIndex: number, velocity: number): void {
    this.hardware.acousticStrings.triggerPluck(stringIndex, velocity, this.telemetry);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.fov = width / height < 1.15 ? 44 : 31;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = window.requestAnimationFrame(this.loop);

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    this.callbacks.onFrameTick(dt);
    this.processAirRightHand();

    const state = this.getState();

    // Sync live string cooldown & 3D render preferences
    this.hardware.acousticStrings.setCooldownMs(state.calibration.stringCooldownMs);
    this.bloomPass.enabled = state.renderPrefs.bloomEnabled;

    if (state.renderPrefs.pixelRatioCap !== this.lastPixelRatioCap) {
      this.lastPixelRatioCap = state.renderPrefs.pixelRatioCap;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.lastPixelRatioCap));
      this.handleResize();
    }

    if (state.renderPrefs.lightingMood !== this.lastLightingMood) {
      this.lastLightingMood = state.renderPrefs.lightingMood;
      if (state.renderPrefs.lightingMood === 'tungsten') {
        this.keyLight.color.set('#ffecd2');
        this.keyLight.intensity = 2.85;
        this.rimLight.color.set('#cad8ea');
        this.rimLight.intensity = 1.15;
        this.rearLamp.color.set('#f2a544');
        this.rearLamp.intensity = 3.4;
        this.renderer.toneMappingExposure = 1.14;
      } else if (state.renderPrefs.lightingMood === 'midnight') {
        this.keyLight.color.set('#f7c98e');
        this.keyLight.intensity = 1.8;
        this.rimLight.color.set('#8aa4c8');
        this.rimLight.intensity = 0.85;
        this.rearLamp.color.set('#e88a30');
        this.rearLamp.intensity = 4.6;
        this.renderer.toneMappingExposure = 0.98;
      } else {
        this.keyLight.color.set('#fffaf2');
        this.keyLight.intensity = 3.25;
        this.rimLight.color.set('#e0eaf6');
        this.rimLight.intensity = 1.5;
        this.rearLamp.color.set('#ffe2ba');
        this.rearLamp.intensity = 2.0;
        this.renderer.toneMappingExposure = 1.24;
      }
    }

    const view: CameraViewMode = state.viewMode;

    // Trigger smooth preset flight whenever user selects a new preset button
    if (view !== this.lastPresetMode) {
      this.lastPresetMode = view;
      if (view !== 'free') {
        const preset = CAMERA_PRESETS[view];
        this.transitionGoalPos.copy(preset.pos);
        this.transitionGoalTarget.copy(preset.target);
        this.isTransitioningCamera = true;
      }
    }

    if (this.isTransitioningCamera) {
      const camAlpha = 1 - Math.exp(-6.5 * dt);
      this.camera.position.lerp(this.transitionGoalPos, camAlpha);
      this.controls.target.lerp(this.transitionGoalTarget, camAlpha);
      if (
        this.camera.position.distanceToSquared(this.transitionGoalPos) < 0.001 &&
        this.controls.target.distanceToSquared(this.transitionGoalTarget) < 0.001
      ) {
        this.camera.position.copy(this.transitionGoalPos);
        this.controls.target.copy(this.transitionGoalTarget);
        this.isTransitioningCamera = false;
      }
    }

    this.controls.update();

    this.hardware.update(dt, state, this.telemetry);
    this.reticles.update(dt, this.telemetry, state.fx.filterNorm, state.fx.beatDrop);

    this.composer.render();
  };

  dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver.disconnect();
    this.unbindEvents();
    this.controls.removeEventListener('start', this.onControlsStart);
    this.controls.dispose();
    this.hardware.dispose();
    this.reticles.dispose();
    this.roomGeos.forEach((g) => g.dispose());
    this.roomMats.forEach((m) => m.dispose());
    this.mats.dispose();
    this.envTexture.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
