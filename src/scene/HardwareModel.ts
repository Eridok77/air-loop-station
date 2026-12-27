import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { KnobId, RealtimeTelemetry, TrackId, WorkstationState } from '../store/types';
import { ProceduralMaterialSet } from './ProceduralMaterials';
import { VuMeterCanvas } from './VuMeterCanvas';
import { PerformancePads } from './PerformancePads';

export type ToggleId = 'power' | 'bypass' | 'overdub';

interface KnobRig {
  id: KnobId;
  pivot: THREE.Group;
  hitMesh: THREE.Mesh;
  currentAngle: number;
}

interface ToggleRig {
  id: ToggleId;
  leverPivot: THREE.Group;
  ledMat: THREE.MeshStandardMaterial;
  hitMesh: THREE.Mesh;
  currentTilt: number;
}

interface PadRig {
  id: TrackId;
  capGroup: THREE.Group;
  glowMat: THREE.MeshStandardMaterial;
  bounceMat: THREE.MeshBasicMaterial;
  patternDotMats: THREE.MeshBasicMaterial[];
  hitMesh: THREE.Mesh;
  pressOffset: number;
  worldCenterLocal: THREE.Vector3;
}

function createSoftAmberBounceTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const mid = size / 2;
  const grad = ctx.createRadialGradient(mid, mid, 10, mid, mid, mid);
  grad.addColorStop(0, 'rgba(248, 174, 72, 0.9)');
  grad.addColorStop(0.45, 'rgba(240, 155, 58, 0.35)');
  grad.addColorStop(1, 'rgba(240, 155, 58, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Museum-grade beveled 3D Vintage Analog Walnut & Brushed Black Aluminum Workstation.
 * Features a grounded wedge walnut enclosure, rear power cable, rounded cast-metal VU meters,
 * sculpted glossy fluted bakelite knobs, beveled backlit loop pads with soft faceplate bounce glow,
 * and 6 razor-fine vibrating bronze strings.
 */
export class HardwareModel {
  public readonly root = new THREE.Group();
  public readonly consoleTopGroup = new THREE.Group();
  public readonly performancePads: PerformancePads;
  public readonly interactiveMeshes: THREE.Mesh[] = [];

  private inputVu: VuMeterCanvas;
  private outputVu: VuMeterCanvas;

  private knobs = new Map<KnobId, KnobRig>();
  private toggles = new Map<ToggleId, ToggleRig>();
  private pads = new Map<TrackId, PadRig>();

  private ownedGeometries: THREE.BufferGeometry[] = [];
  private ownedMaterials: THREE.Material[] = [];
  private ownedTextures: THREE.Texture[] = [];
  private padBounceTex: THREE.CanvasTexture;

  /** Position of the big FILTER knob in consoleTopGroup local space */
  public readonly filterKnobLocalPos = new THREE.Vector3(-1.72, 0.74, 0.22);

  /** Position of the AcousticStrings group inside consoleTopGroup */
  public readonly stringChamberOffset = new THREE.Vector3(3.48, 0.44, 0.0);

  constructor(private mats: ProceduralMaterialSet) {
    this.root.name = 'AirLoopWorkstationRoot';
    this.padBounceTex = createSoftAmberBounceTexture();
    this.ownedTextures.push(this.padBounceTex);

    // The top console surface tilts gently toward the player while the lower walnut wedge sits FLUSH on the desk
    this.consoleTopGroup.position.set(0, 0.42, 0);
    this.consoleTopGroup.rotation.x = 0.14;
    this.root.add(this.consoleTopGroup);

    this.inputVu = new VuMeterCanvas('VU');
    this.outputVu = new VuMeterCanvas('VU');
    this.performancePads = new PerformancePads(
      mats.brushedAluminum,
      mats.brass,
      mats.bakelite
    );

    this.buildGroundedWedgeBaseAndCable();
    this.buildBeveledWalnutFrame();
    this.buildLeftControlFaceplate();
    this.buildRightAcousticChamber();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.ownedGeometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.ownedMaterials.push(m);
    return m;
  }

  /**
   * Solid wedge chassis plinth sitting flush on the matte slate desk (y = -0.56),
   * plus a realistic braided black power cord exiting the rear into the studio shadows.
   */
  private buildGroundedWedgeBaseAndCable(): void {
    const W = 10.96;
    const D = 5.88;
    // Exact heights above desk (y = -0.54) staying flush beneath the tilted consoleTopGroup
    const frontH = 0.68;
    const backH = 1.48;

    // Extruded trapezoid side profile: x = -D/2 (back, tall) to +D/2 (front, low)
    const shape = new THREE.Shape();
    shape.moveTo(-D / 2, 0);
    shape.lineTo(D / 2, 0);
    shape.lineTo(D / 2, frontH);
    shape.lineTo(-D / 2, backH);
    shape.closePath();

    const wedgeGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(shape, {
        depth: W,
        bevelEnabled: true,
        bevelThickness: 0.055,
        bevelSize: 0.045,
        bevelSegments: 3,
      })
    );
    // rotateY(-PI/2) maps (x, y, z) -> (-z, y, x):
    // shape x=+D/2 (frontH) -> world z=+D/2 (FRONT), shape x=-D/2 (backH) -> world z=-D/2 (BACK)
    wedgeGeo.rotateY(-Math.PI / 2);
    wedgeGeo.translate(W / 2, -0.54, 0);

    const wedgeMesh = new THREE.Mesh(wedgeGeo, this.mats.walnut);
    wedgeMesh.castShadow = true;
    wedgeMesh.receiveShadow = true;
    this.root.add(wedgeMesh);

    // Subtle dark rubber underside shadow skirt flush on desk
    const skirtGeo = this.trackGeo(new RoundedBoxGeometry(W - 0.25, 0.1, D - 0.25, 2, 0.03));
    const skirt = new THREE.Mesh(skirtGeo, this.mats.cableRubber);
    skirt.position.set(0, -0.51, 0);
    skirt.receiveShadow = true;
    this.root.add(skirt);

    // Rear power cord strain relief + smoothly curving studio cable exiting the back
    const strainGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.26, 14));
    strainGeo.rotateX(Math.PI / 2);
    const strain = new THREE.Mesh(strainGeo, this.mats.cableRubber);
    strain.position.set(-2.4, 0.02, -D / 2 - 0.12);
    strain.castShadow = true;
    this.root.add(strain);

    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.4, 0.02, -D / 2 - 0.18),
      new THREE.Vector3(-2.7, -0.22, -D / 2 - 0.9),
      new THREE.Vector3(-3.3, -0.45, -D / 2 - 2.2),
      new THREE.Vector3(-4.1, -0.46, -D / 2 - 4.4),
    ]);
    const cableGeo = this.trackGeo(new THREE.TubeGeometry(cableCurve, 28, 0.075, 10, false));
    const cableMesh = new THREE.Mesh(cableGeo, this.mats.cableRubber);
    cableMesh.castShadow = true;
    this.root.add(cableMesh);
  }

  /**
   * Precision mitered & rounded-bevel American walnut upper frame rails.
   */
  private buildBeveledWalnutFrame(): void {
    const W = 11.16;
    const D = 6.02;
    const H = 0.72;
    const wallT = 0.44;
    const bevel = 0.075;

    const sideGeo = this.trackGeo(new RoundedBoxGeometry(wallT, H, D, 4, bevel));
    const leftSide = new THREE.Mesh(sideGeo, this.mats.walnut);
    leftSide.position.set(-W / 2 + wallT / 2, 0.36, 0);
    leftSide.castShadow = true;
    leftSide.receiveShadow = true;
    this.consoleTopGroup.add(leftSide);

    const rightSide = new THREE.Mesh(sideGeo, this.mats.walnut);
    rightSide.position.set(W / 2 - wallT / 2, 0.36, 0);
    rightSide.castShadow = true;
    rightSide.receiveShadow = true;
    this.consoleTopGroup.add(rightSide);

    const railGeo = this.trackGeo(new RoundedBoxGeometry(W - wallT * 1.4, H, wallT, 4, bevel));
    const backRail = new THREE.Mesh(railGeo, this.mats.walnut);
    backRail.position.set(0, 0.36, -D / 2 + wallT / 2);
    backRail.castShadow = true;
    backRail.receiveShadow = true;
    this.consoleTopGroup.add(backRail);

    const frontRail = new THREE.Mesh(railGeo, this.mats.walnut);
    frontRail.position.set(0, 0.36, D / 2 - wallT / 2);
    frontRail.castShadow = true;
    frontRail.receiveShadow = true;
    this.consoleTopGroup.add(frontRail);

    // Center vertical walnut divider beam with clean beveled edge
    const divGeo = this.trackGeo(new RoundedBoxGeometry(0.34, H - 0.04, D - wallT * 1.5, 4, 0.055));
    const divider = new THREE.Mesh(divGeo, this.mats.walnut);
    divider.position.set(1.72, 0.34, 0);
    divider.castShadow = true;
    divider.receiveShadow = true;
    this.consoleTopGroup.add(divider);
  }

  private buildLeftControlFaceplate(): void {
    const fpGroup = new THREE.Group();
    fpGroup.position.set(-1.72, 0.56, 0);
    this.consoleTopGroup.add(fpGroup);

    // Main brushed black anodized aluminum faceplate with micro-beveled perimeter
    const plateW = 6.55;
    const plateD = 5.25;
    const plateGeo = this.trackGeo(new RoundedBoxGeometry(plateW, 0.16, plateD, 3, 0.025));
    const plateMesh = new THREE.Mesh(plateGeo, this.mats.brushedAluminum);
    plateMesh.receiveShadow = true;
    plateMesh.castShadow = true;
    fpGroup.add(plateMesh);

    // Silkscreen graphic overlay
    const silkGeo = this.trackGeo(new THREE.PlaneGeometry(plateW, plateD));
    silkGeo.rotateX(-Math.PI / 2);
    const silkMesh = new THREE.Mesh(silkGeo, this.mats.silkscreenMaterial);
    silkMesh.position.y = 0.083;
    fpGroup.add(silkMesh);

    // 4 machined dark-chrome corner socket screws
    const screwHeadGeo = this.trackGeo(new THREE.CylinderGeometry(0.074, 0.074, 0.036, 16));
    const screwSlotGeo = this.trackGeo(new THREE.BoxGeometry(0.09, 0.015, 0.018));
    [
      [-3.08, -2.44],
      [3.08, -2.44],
      [-3.08, 2.44],
      [3.08, 2.44],
    ].forEach(([sx, sz]) => {
      const s = new THREE.Mesh(screwHeadGeo, this.mats.darkChrome);
      s.position.set(sx, 0.09, sz);
      fpGroup.add(s);
      const slot = new THREE.Mesh(screwSlotGeo, this.mats.bakelite);
      slot.position.set(sx, 0.106, sz);
      slot.rotation.y = 0.6;
      fpGroup.add(slot);
    });

    // Dual Arched Cast-Metal Analog VU Meters
    this.addVuMeter(fpGroup, -1.25, -1.52, this.inputVu);
    this.addVuMeter(fpGroup, 1.25, -1.52, this.outputVu);

    // 3 Machined Brass Toggle Switches (moved slightly forward so top labels stay clear)
    this.addBrassToggle(fpGroup, 'power', -2.62, -1.62, '#f0a545');
    this.addBrassToggle(fpGroup, 'bypass', 0.0, -1.62, '#f0a545');
    this.addBrassToggle(fpGroup, 'overdub', 2.62, -1.62, '#d6453a');

    // Hero Center FILTER Knob (with brushed machined aluminum chamfered top cap!)
    this.addBakeliteKnob(fpGroup, 'filter', 0.0, 0.22, 0.56, 0.48, true);

    // 5 Secondary Sculpted Fluted Bakelite Knobs (TEMPO shifted left/down so RES stays 100% visible)
    this.addBakeliteKnob(fpGroup, 'resonance', -2.52, 0.18, 0.3, 0.34, false);
    this.addBakeliteKnob(fpGroup, 'reverb', -1.46, 0.18, 0.3, 0.34, false);
    this.addBakeliteKnob(fpGroup, 'drive', 1.46, 0.18, 0.3, 0.34, false);
    this.addBakeliteKnob(fpGroup, 'master', 2.52, 0.18, 0.3, 0.34, false);
    this.addBakeliteKnob(fpGroup, 'tempo', -2.62, 1.84, 0.27, 0.3, false);

    // All 6 Beveled Backlit Tactile Loop Track Pushbuttons (1:1 synced with 6 audio tracks!)
    const padConfigs: { id: TrackId; x: number }[] = [
      { id: 'drums', x: -1.62 },
      { id: 'bass', x: -1.06 },
      { id: 'chords', x: -0.5 },
      { id: 'arp', x: 0.06 },
      { id: 'perc', x: 0.62 },
      { id: 'lead', x: 1.18 },
    ];
    padConfigs.forEach((cfg) => this.addLoopPad(fpGroup, cfg.id, cfg.x, 1.7));

    // Beveled Brushed Brass "AIR LOOP" Nameplate
    const npGeo = this.trackGeo(new RoundedBoxGeometry(1.36, 0.055, 0.38, 3, 0.015));
    const nameplate = new THREE.Mesh(npGeo, this.mats.brassNameplate);
    nameplate.position.set(2.36, 0.1, 1.92);
    nameplate.castShadow = true;
    fpGroup.add(nameplate);
  }

  private addVuMeter(
    parent: THREE.Group,
    x: number,
    z: number,
    vuCanvas: VuMeterCanvas
  ): void {
    const meterGroup = new THREE.Group();
    meterGroup.position.set(x, 0.08, z);
    parent.add(meterGroup);

    // Rounded cast-metal bezel frame (matches concept art rounded corners!)
    const bezelGeo = this.trackGeo(new RoundedBoxGeometry(1.82, 0.2, 1.24, 4, 0.075));
    const bezel = new THREE.Mesh(bezelGeo, this.mats.bezelMetal);
    bezel.position.y = 0.06;
    bezel.castShadow = true;
    bezel.receiveShadow = true;
    meterGroup.add(bezel);

    // 4 recessed corner screws on bezel
    const screwGeo = this.trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 12));
    [
      [-0.78, -0.49],
      [0.78, -0.49],
      [-0.78, 0.49],
      [0.78, 0.49],
    ].forEach(([sx, sz]) => {
      const s = new THREE.Mesh(screwGeo, this.mats.darkChrome);
      s.position.set(sx, 0.16, sz);
      meterGroup.add(s);
    });

    // Live warm-amber arched VU dial canvas
    const dialGeo = this.trackGeo(new THREE.PlaneGeometry(1.52, 1.0));
    dialGeo.rotateX(-Math.PI / 2);
    const dialMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: vuCanvas.texture,
      })
    );
    const dialMesh = new THREE.Mesh(dialGeo, dialMat);
    dialMesh.position.y = 0.164;
    meterGroup.add(dialMesh);

    // Slightly raised protective clear glass lens catching overhead softbox sheen
    const glassGeo = this.trackGeo(new RoundedBoxGeometry(1.54, 0.035, 1.02, 3, 0.015));
    const glassMesh = new THREE.Mesh(glassGeo, this.mats.glassLens);
    glassMesh.position.y = 0.18;
    meterGroup.add(glassMesh);
  }

  private addBrassToggle(
    parent: THREE.Group,
    id: ToggleId,
    x: number,
    z: number,
    ledHex: string
  ): void {
    const g = new THREE.Group();
    g.position.set(x, 0.08, z);
    parent.add(g);

    const washerGeo = this.trackGeo(new THREE.CylinderGeometry(0.18, 0.195, 0.035, 22));
    const washer = new THREE.Mesh(washerGeo, this.mats.brass);
    washer.position.y = 0.02;
    g.add(washer);

    const nutGeo = this.trackGeo(new THREE.CylinderGeometry(0.135, 0.135, 0.095, 6));
    const nut = new THREE.Mesh(nutGeo, this.mats.brass);
    nut.position.y = 0.065;
    nut.castShadow = true;
    g.add(nut);

    const collarGeo = this.trackGeo(new THREE.CylinderGeometry(0.075, 0.09, 0.055, 16));
    const collar = new THREE.Mesh(collarGeo, this.mats.brass);
    collar.position.y = 0.12;
    g.add(collar);

    const leverPivot = new THREE.Group();
    leverPivot.position.y = 0.13;
    g.add(leverPivot);

    const stemGeo = this.trackGeo(new THREE.CylinderGeometry(0.052, 0.028, 0.26, 16));
    const stem = new THREE.Mesh(stemGeo, this.mats.brass);
    stem.position.y = 0.13;
    stem.castShadow = true;
    leverPivot.add(stem);

    const tipGeo = this.trackGeo(new THREE.SphereGeometry(0.056, 16, 14));
    const tip = new THREE.Mesh(tipGeo, this.mats.brass);
    tip.position.y = 0.26;
    leverPivot.add(tip);

    // Chrome bezel + warm glowing jewel LED
    const bezelGeo = this.trackGeo(new THREE.TorusGeometry(0.058, 0.016, 10, 18));
    bezelGeo.rotateX(Math.PI / 2);
    const ledBezel = new THREE.Mesh(bezelGeo, this.mats.darkChrome);
    ledBezel.position.set(0, 0.02, 0.31);
    g.add(ledBezel);

    const ledMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#2c241c'),
        emissive: new THREE.Color(ledHex),
        emissiveIntensity: 0,
        roughness: 0.2,
      })
    );
    const ledGeo = this.trackGeo(new THREE.SphereGeometry(0.048, 14, 12));
    const led = new THREE.Mesh(ledGeo, ledMat);
    led.position.set(0, 0.032, 0.31);
    g.add(led);

    const hitGeo = this.trackGeo(new THREE.CylinderGeometry(0.34, 0.34, 0.55, 12));
    const hitMat = this.trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.y = 0.24;
    hitMesh.userData = { kind: 'toggle', id };
    g.add(hitMesh);
    this.interactiveMeshes.push(hitMesh);

    this.toggles.set(id, {
      id,
      leverPivot,
      ledMat,
      hitMesh,
      currentTilt: 0.36,
    });
  }

  private addBakeliteKnob(
    parent: THREE.Group,
    id: KnobId,
    x: number,
    z: number,
    radius: number,
    height: number,
    isHeroFilter: boolean
  ): void {
    const baseGroup = new THREE.Group();
    baseGroup.position.set(x, 0.08, z);
    parent.add(baseGroup);

    // Machined metallic tapered base skirt collar
    const skirtGeo = this.trackGeo(
      new THREE.CylinderGeometry(radius * 1.06, radius * 1.18, 0.09, 32)
    );
    const skirt = new THREE.Mesh(skirtGeo, this.mats.darkChrome);
    skirt.position.y = 0.045;
    skirt.receiveShadow = true;
    baseGroup.add(skirt);

    const pivot = new THREE.Group();
    pivot.position.y = 0.085;
    baseGroup.add(pivot);

    // Sculpted vintage bakelite tapered core
    const bodyGeo = this.trackGeo(
      new THREE.CylinderGeometry(radius * 0.84, radius * 1.02, height, 32)
    );
    const body = new THREE.Mesh(bodyGeo, this.mats.bakelite);
    body.position.y = height / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    pivot.add(body);

    // Smooth chamfered flutes around the circumference (catching clearcoat studio highlights!)
    const fluteCount = isHeroFilter ? 10 : 8;
    const fluteGeo = this.trackGeo(
      new THREE.CylinderGeometry(radius * 0.11, radius * 0.145, height * 0.9, 12)
    );
    for (let i = 0; i < fluteCount; i++) {
      const angle = (i / fluteCount) * Math.PI * 2;
      const flute = new THREE.Mesh(fluteGeo, this.mats.bakelite);
      flute.position.set(
        Math.cos(angle) * radius * 0.88,
        height * 0.48,
        Math.sin(angle) * radius * 0.88
      );
      flute.castShadow = true;
      pivot.add(flute);
    }

    // Chamfered metallic top bevel ring + brushed top disc (distinctive Moog/studio look!)
    const bevelRingGeo = this.trackGeo(
      new THREE.TorusGeometry(radius * 0.78, radius * 0.055, 12, 32)
    );
    bevelRingGeo.rotateX(Math.PI / 2);
    const bevelRing = new THREE.Mesh(
      bevelRingGeo,
      isHeroFilter ? this.mats.knobTopAluminum : this.mats.darkChrome
    );
    bevelRing.position.y = height - 0.01;
    pivot.add(bevelRing);

    const capGeo = this.trackGeo(
      new THREE.CylinderGeometry(radius * 0.74, radius * 0.78, 0.048, 32)
    );
    const cap = new THREE.Mesh(
      capGeo,
      isHeroFilter ? this.mats.knobTopAluminum : this.mats.bakelite
    );
    cap.position.y = height + 0.01;
    pivot.add(cap);

    // Crisp engraved silkscreen white pointer line on knob cap
    const pointerGeo = this.trackGeo(
      new THREE.BoxGeometry(radius * 0.085, 0.022, radius * 0.54)
    );
    const pointerMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#f5efe2') })
    );
    const pointer = new THREE.Mesh(pointerGeo, pointerMat);
    pointer.position.set(0, height + 0.036, -radius * 0.34);
    pivot.add(pointer);

    const hitGeo = this.trackGeo(
      new THREE.CylinderGeometry(radius * 1.24, radius * 1.24, height + 0.28, 16)
    );
    const hitMat = this.trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.y = height * 0.55;
    hitMesh.userData = { kind: 'knob', id };
    baseGroup.add(hitMesh);
    this.interactiveMeshes.push(hitMesh);

    this.knobs.set(id, {
      id,
      pivot,
      hitMesh,
      currentAngle: 0,
    });
  }

  private addLoopPad(parent: THREE.Group, id: TrackId, x: number, z: number): void {
    const padRoot = new THREE.Group();
    padRoot.position.set(x, 0.08, z);
    parent.add(padRoot);

    // Soft warm amber reflection decal glowing directly on the brushed faceplate around each active button
    const bounceGeo = this.trackGeo(new THREE.PlaneGeometry(0.76, 0.78));
    bounceGeo.rotateX(-Math.PI / 2);
    const bounceMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.padBounceTex,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const bouncePlane = new THREE.Mesh(bounceGeo, bounceMat);
    bouncePlane.position.y = 0.008;
    padRoot.add(bouncePlane);

    // Beveled dark-metal recessed socket frame (proportioned cleanly for 6-channel bank)
    const frameGeo = this.trackGeo(new RoundedBoxGeometry(0.48, 0.06, 0.48, 3, 0.016));
    const frame = new THREE.Mesh(frameGeo, this.mats.bezelMetal);
    frame.position.y = 0.03;
    padRoot.add(frame);

    const capGroup = new THREE.Group();
    capGroup.position.y = 0.06;
    padRoot.add(capGroup);

    // Translucent warm amber glowing acrylic base skirt
    const glowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#473524'),
        emissive: new THREE.Color('#f4aa46'),
        emissiveIntensity: 1.2,
        roughness: 0.25,
      })
    );
    const skirtGeo = this.trackGeo(new RoundedBoxGeometry(0.4, 0.09, 0.4, 3, 0.022));
    const skirt = new THREE.Mesh(skirtGeo, glowMat);
    skirt.position.y = 0.045;
    capGroup.add(skirt);

    // Smooth beveled matte-gloss dark bakelite keycap
    const capGeo = this.trackGeo(new RoundedBoxGeometry(0.36, 0.09, 0.36, 4, 0.028));
    const cap = new THREE.Mesh(capGeo, this.mats.bakelite);
    cap.position.y = 0.11;
    cap.castShadow = true;
    cap.receiveShadow = true;
    capGroup.add(cap);

    // 3 subtle pattern micro-dots (A / B / C)
    const dotGeo = this.trackGeo(new THREE.CircleGeometry(0.017, 12));
    dotGeo.rotateX(-Math.PI / 2);
    const patternDotMats: THREE.MeshBasicMaterial[] = [];
    for (let p = 0; p < 3; p++) {
      const dm = this.trackMat(
        new THREE.MeshBasicMaterial({ color: new THREE.Color('#4a4540') })
      );
      patternDotMats.push(dm);
      const dot = new THREE.Mesh(dotGeo, dm);
      dot.position.set((p - 1) * 0.072, 0.158, 0.085);
      capGroup.add(dot);
    }

    const hitGeo = this.trackGeo(new THREE.BoxGeometry(0.52, 0.34, 0.54));
    const hitMat = this.trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.y = 0.14;
    hitMesh.userData = { kind: 'pad', id };
    padRoot.add(hitMesh);
    this.interactiveMeshes.push(hitMesh);

    this.pads.set(id, {
      id,
      capGroup,
      glowMat,
      bounceMat,
      patternDotMats,
      hitMesh,
      pressOffset: 0,
      worldCenterLocal: new THREE.Vector3(-1.72 + x, 0.66, z),
    });
  }

  private buildRightAcousticChamber(): void {
    const floorGeo = this.trackGeo(new THREE.BoxGeometry(3.46, 0.18, 5.18));
    const floor = new THREE.Mesh(floorGeo, this.mats.walnutChamber);
    floor.position.set(3.48, 0.3, 0);
    floor.receiveShadow = true;
    this.consoleTopGroup.add(floor);

    this.performancePads.group.position.copy(this.stringChamberOffset);
    this.consoleTopGroup.add(this.performancePads.group);
    this.performancePads.hitTargets.forEach((m) => this.interactiveMeshes.push(m));
  }

  hitTestAirControl(
    localX: number,
    localZ: number
  ):
    | { kind: 'pad'; id: TrackId; snapX: number; snapZ: number; label: string }
    | { kind: 'toggle'; id: ToggleId; snapX: number; snapZ: number; label: string }
    | null {
    const padLabels: Record<TrackId, string> = {
      drums: '1 · DRUMS 鼓组',
      bass: '2 · BASS 贝斯',
      chords: '3 · CHORDS 和弦',
      arp: '4 · ARP 琶音',
      perc: '5 · PERC 打击乐',
      lead: '6 · LEAD 主音轨',
    };

    // Find closest pad within generous magnetic air-pinch capture zone
    let bestPad: { id: TrackId; dist: number; snapX: number; snapZ: number } | null = null;
    for (const [id, pad] of this.pads.entries()) {
      const dx = Math.abs(localX - pad.worldCenterLocal.x);
      const dz = Math.abs(localZ - pad.worldCenterLocal.z);
      if (dx < 0.44 && dz < 0.58) {
        const d = Math.hypot(dx, dz);
        if (!bestPad || d < bestPad.dist) {
          bestPad = { id, dist: d, snapX: pad.worldCenterLocal.x, snapZ: pad.worldCenterLocal.z };
        }
      }
    }
    if (bestPad) {
      return {
        kind: 'pad',
        id: bestPad.id,
        snapX: bestPad.snapX,
        snapZ: bestPad.snapZ,
        label: padLabels[bestPad.id],
      };
    }

    if (Math.abs(localX - 0.9) < 0.62 && Math.abs(localZ - -1.68) < 0.62) {
      return { kind: 'toggle', id: 'overdub', snapX: 0.9, snapZ: -1.68, label: 'OVERDUB 叠录开关' };
    }
    if (Math.abs(localX - -4.34) < 0.65 && Math.abs(localZ - -1.68) < 0.65) {
      return { kind: 'toggle', id: 'power', snapX: -4.34, snapZ: -1.68, label: 'POWER 播放/暂停' };
    }

    return null;
  }

  update(dt: number, state: WorkstationState, telemetry: RealtimeTelemetry): void {
    this.inputVu.update(telemetry.inputLevelDb, state.poweredOn, dt);
    this.outputVu.update(telemetry.outputLevelDb, state.poweredOn, dt);

    const bpmNorm = (state.bpm - 70) / 80;
    const knobTargets: Record<KnobId, number> = {
      filter: state.fx.filterNorm,
      resonance: state.fx.resonanceNorm,
      reverb: state.fx.reverbNorm,
      drive: state.fx.driveNorm,
      master: state.fx.masterNorm,
      tempo: bpmNorm,
    };

    const smooth = 1 - Math.exp(-16 * dt);
    this.knobs.forEach((rig, id) => {
      const norm = knobTargets[id];
      const targetAngle = (0.5 - norm) * (Math.PI * 1.5);
      rig.currentAngle += (targetAngle - rig.currentAngle) * smooth;
      rig.pivot.rotation.y = rig.currentAngle;
    });

    const toggleStates: Record<ToggleId, { on: boolean; glow: number }> = {
      power: { on: state.isPlaying, glow: state.poweredOn ? (state.isPlaying ? 2.4 : 0.8) : 0 },
      bypass: { on: state.fx.beatDrop, glow: state.fx.beatDrop ? 2.6 : 0 },
      overdub: {
        on: state.isOverdubbing,
        glow: state.isOverdubbing ? 1.8 + Math.sin(performance.now() * 0.008) * 1.0 : 0,
      },
    };

    this.toggles.forEach((rig, id) => {
      const cfg = toggleStates[id];
      const targetTilt = cfg.on ? -0.42 : 0.42;
      rig.currentTilt += (targetTilt - rig.currentTilt) * smooth;
      rig.leverPivot.rotation.x = rig.currentTilt;
      rig.ledMat.emissiveIntensity = cfg.glow;
    });

    const beatPulse = state.isPlaying ? Math.max(0, 1 - (telemetry.stepProgress % 4) * 0.65) : 0;
    this.pads.forEach((rig, id) => {
      const tr = state.tracks[id];
      const isLit = state.poweredOn && tr.active && !(state.fx.beatDrop && id !== 'lead');
      const targetPress = tr.active ? -0.025 : 0;
      rig.pressOffset += (targetPress - rig.pressOffset) * smooth;
      rig.capGroup.position.y = 0.06 + rig.pressOffset;

      rig.glowMat.emissiveIntensity = isLit ? 1.45 + beatPulse * 0.45 : state.poweredOn ? 0.08 : 0;
      rig.bounceMat.opacity = isLit ? 0.42 + beatPulse * 0.14 : 0;

      for (let p = 0; p < 3; p++) {
        if (id === 'lead') {
          rig.patternDotMats[p].color.set(
            state.overdubNoteCount > p * 2 ? '#ffd28a' : '#3a3530'
          );
        } else {
          rig.patternDotMats[p].color.set(
            p === tr.pattern && tr.active ? '#ffd28a' : '#3a3530'
          );
        }
      }
    });

    this.performancePads.syncScale(state.scale);
    this.performancePads.update(dt, state.poweredOn, telemetry);
  }

  refreshTypography(): void {
    this.inputVu.refreshTypography();
    this.outputVu.refreshTypography();
    this.performancePads.refreshTypography();
  }

  dispose(): void {
    this.inputVu.dispose();
    this.outputVu.dispose();
    this.performancePads.dispose();
    this.ownedGeometries.forEach((g) => g.dispose());
    this.ownedMaterials.forEach((m) => m.dispose());
    this.ownedTextures.forEach((t) => t.dispose());
  }
}
