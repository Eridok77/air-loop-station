import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SCALES } from '../audio/scales';
import { RealtimeTelemetry, ScaleId } from '../store/types';

interface PadCellRig {
  index: number;
  localX: number;
  localZ: number;
  capGroup: THREE.Group;
  skirtMat: THREE.MeshStandardMaterial;
  topMat: THREE.MeshStandardMaterial;
  bounceMat: THREE.MeshBasicMaterial;
  labelCanvas: HTMLCanvasElement;
  labelTexture: THREE.CanvasTexture;
  hitMesh: THREE.Mesh;
  pressAmount: number;
  flashEnergy: number;
  lastTriggerMs: number;
}

const KEY_HINTS = ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K'];

// Bottom-to-top ascending pitch (Row 3 = Pads 0,1; Row 0 = Pads 6,7)
const PAD_COORDS: [number, number][] = [
  [-0.78, 1.66], // 0: bottom-left
  [0.78, 1.66],  // 1: bottom-right
  [-0.78, 0.58], // 2
  [0.78, 0.58],  // 3
  [-0.78, -0.5], // 4
  [0.78, -0.5],  // 5
  [-0.78, -1.58], // 6: top-left
  [0.78, -1.58],  // 7: top-right
];

function createSoftBounceTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const mid = size / 2;
  const grad = ctx.createRadialGradient(mid, mid, 12, mid, mid, mid);
  grad.addColorStop(0, 'rgba(255, 198, 108, 0.95)');
  grad.addColorStop(0.5, 'rgba(235, 166, 74, 0.32)');
  grad.addColorStop(1, 'rgba(235, 166, 74, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function paintPadLegend(
  canvas: HTMLCanvasElement,
  index: number,
  noteName: string
): void {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, W, H);

  // Subtle etched inner border
  ctx.strokeStyle = 'rgba(232, 224, 210, 0.14)';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, W - 28, H - 28);

  // Top-left pad number (01..08)
  ctx.font = '600 28px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(210, 178, 124, 0.72)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(String(index + 1).padStart(2, '0'), 26, 22);

  // Top-right subtle keyboard shortcut hint
  ctx.font = '600 26px "Barlow Condensed", sans-serif';
  ctx.fillStyle = 'rgba(180, 170, 155, 0.55)';
  ctx.textAlign = 'right';
  ctx.fillText(`KEY ${KEY_HINTS[index]}`, W - 26, 22);

  // Center bold note label
  ctx.font = '700 72px "Barlow Condensed", sans-serif';
  ctx.fillStyle = 'rgba(245, 238, 226, 0.92)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(noteName, W / 2, H / 2 + 12);

  // Register micro-bar at bottom (warm low vs bright high)
  ctx.fillStyle = index >= 4 ? 'rgba(255, 214, 148, 0.5)' : 'rgba(210, 178, 124, 0.3)';
  ctx.fillRect(W / 2 - 34, H - 28, 68, 4);
}

function paintHeaderPlaque(canvas: HTMLCanvasElement): void {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(226, 194, 138, 0.88)';
  ctx.font = '600 32px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = 'HARMONIC PAD DECK · 01–08';
  const chars = Array.from(text);
  const tracking = 4;
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + tracking * (chars.length - 1);
  let x = (W - total) / 2;
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], x, H / 2);
    x += widths[i] + tracking;
  }
}

/**
 * 8-Pad Vintage Analog Performance Deck (2x4 MPC / SP-404 inspired backlit pads)
 * embedded inside the right oiled-walnut chamber of the AIR LOOP hardware console.
 */
export class PerformancePads {
  public readonly group = new THREE.Group();
  public readonly hitTargets: THREE.Mesh[] = [];
  public readonly padCoords: readonly [number, number][] = PAD_COORDS;

  private pads: PadCellRig[] = [];
  private ownedGeos: THREE.BufferGeometry[] = [];
  private ownedMats: THREE.Material[] = [];
  private ownedTexs: THREE.Texture[] = [];
  private bounceTex: THREE.CanvasTexture;
  private headerCanvas: HTMLCanvasElement;
  private headerTex: THREE.CanvasTexture;
  private currentScale: ScaleId = 'c_pentatonic';
  private cooldownMs = 55;

  constructor(
    brushedAluminumMat: THREE.MeshPhysicalMaterial,
    brassMat: THREE.MeshPhysicalMaterial,
    bakeliteMat: THREE.MeshPhysicalMaterial
  ) {
    this.group.name = 'VintagePerformancePadDeck';
    this.bounceTex = createSoftBounceTexture();
    this.ownedTexs.push(this.bounceTex);

    // Anodized brushed aluminum deck plate inset into the walnut chamber
    const deckPlateGeo = this.trackGeo(new RoundedBoxGeometry(3.26, 0.08, 4.94, 3, 0.025));
    const deckPlate = new THREE.Mesh(deckPlateGeo, brushedAluminumMat);
    deckPlate.position.set(0, -0.02, 0.02);
    deckPlate.receiveShadow = true;
    this.group.add(deckPlate);

    // Top silkscreened header strip ("HARMONIC PAD DECK · 01–08")
    this.headerCanvas = document.createElement('canvas');
    this.headerCanvas.width = 512;
    this.headerCanvas.height = 64;
    paintHeaderPlaque(this.headerCanvas);
    this.headerTex = new THREE.CanvasTexture(this.headerCanvas);
    this.headerTex.colorSpace = THREE.SRGBColorSpace;
    this.headerTex.anisotropy = 8;
    this.ownedTexs.push(this.headerTex);

    const headerMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.headerTex,
        transparent: true,
        depthWrite: false,
      })
    );
    const headerGeo = this.trackGeo(new THREE.PlaneGeometry(2.6, 0.3));
    headerGeo.rotateX(-Math.PI / 2);
    const headerMesh = new THREE.Mesh(headerGeo, headerMat);
    headerMesh.position.set(0, 0.025, -2.23);
    this.group.add(headerMesh);

    // 4 turned brass corner mounting screws on the pad deck
    const screwGeo = this.trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.04, 14));
    [
      [-1.46, -2.24],
      [1.46, -2.24],
      [-1.46, 2.3],
      [1.46, 2.3],
    ].forEach(([sx, sz]) => {
      const screw = new THREE.Mesh(screwGeo, brassMat);
      screw.position.set(sx, 0.03, sz);
      this.group.add(screw);
    });

    // Shared pad geometries
    const wellGeo = this.trackGeo(new RoundedBoxGeometry(1.36, 0.05, 0.96, 2, 0.02));
    const wellMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#0c0e10'),
        roughness: 0.9,
        metalness: 0.1,
      })
    );
    const skirtGeo = this.trackGeo(new RoundedBoxGeometry(1.26, 0.09, 0.86, 3, 0.025));
    const capGeo = this.trackGeo(new RoundedBoxGeometry(1.2, 0.14, 0.8, 3, 0.04));
    const legendGeo = this.trackGeo(new THREE.PlaneGeometry(1.12, 0.72));
    legendGeo.rotateX(-Math.PI / 2);
    const bounceGeo = this.trackGeo(new THREE.PlaneGeometry(1.85, 1.38));
    bounceGeo.rotateX(-Math.PI / 2);
    const hitGeo = this.trackGeo(new THREE.BoxGeometry(1.42, 0.36, 0.98));
    const hitMat = this.trackMat(new THREE.MeshBasicMaterial({ visible: false }));

    const initNotes = SCALES[this.currentScale].padNotes;

    PAD_COORDS.forEach(([px, pz], index) => {
      const cellRoot = new THREE.Group();
      cellRoot.position.set(px, 0.02, pz);
      this.group.add(cellRoot);

      // Recessed dark well surround
      const well = new THREE.Mesh(wellGeo, wellMat);
      well.position.y = 0.0;
      well.receiveShadow = true;
      cellRoot.add(well);

      // Soft warm amber light bounce onto the brushed deck around the pad
      const bounceMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          map: this.bounceTex,
          transparent: true,
          opacity: 0.06,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const bounce = new THREE.Mesh(bounceGeo, bounceMat);
      bounce.position.y = 0.03;
      cellRoot.add(bounce);

      // Movable physical pad cap assembly
      const capGroup = new THREE.Group();
      capGroup.position.y = 0.08;
      cellRoot.add(capGroup);

      // Translucent warm tungsten backlight skirt
      const skirtMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color('#3b2916'),
          emissive: new THREE.Color('#f0a545'),
          emissiveIntensity: 0.22,
          roughness: 0.35,
          metalness: 0.05,
        })
      );
      const skirt = new THREE.Mesh(skirtGeo, skirtMat);
      skirt.position.y = 0.01;
      capGroup.add(skirt);

      // Sculpted smoked rubber/bakelite pad cap
      const topMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: bakeliteMat.color.clone().offsetHSL(0, 0, 0.04),
          roughness: 0.42,
          metalness: 0.14,
          emissive: new THREE.Color('#e8a449'),
          emissiveIntensity: 0.04,
        })
      );
      const cap = new THREE.Mesh(capGeo, topMat);
      cap.position.y = 0.08;
      cap.castShadow = true;
      cap.receiveShadow = true;
      capGroup.add(cap);

      // Crisp dynamic legend plane on top of cap
      const labelCanvas = document.createElement('canvas');
      labelCanvas.width = 256;
      labelCanvas.height = 172;
      paintPadLegend(labelCanvas, index, initNotes[index]);

      const labelTexture = new THREE.CanvasTexture(labelCanvas);
      labelTexture.colorSpace = THREE.SRGBColorSpace;
      labelTexture.anisotropy = 8;
      this.ownedTexs.push(labelTexture);

      const legendMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          map: labelTexture,
          transparent: true,
          depthWrite: false,
        })
      );
      const legend = new THREE.Mesh(legendGeo, legendMat);
      legend.position.y = 0.153;
      capGroup.add(legend);

      // Generous invisible pointer hit target
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.y = 0.14;
      hitMesh.userData = { kind: 'melodyPad', index };
      cellRoot.add(hitMesh);
      this.hitTargets.push(hitMesh);

      this.pads.push({
        index,
        localX: px,
        localZ: pz,
        capGroup,
        skirtMat,
        topMat,
        bounceMat,
        labelCanvas,
        labelTexture,
        hitMesh,
        pressAmount: 0,
        flashEnergy: 0,
        lastTriggerMs: 0,
      });
    });
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.ownedGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.ownedMats.push(m);
    return m;
  }

  setCooldownMs(ms: number): void {
    this.cooldownMs = Math.max(25, Math.min(180, ms));
  }

  syncScale(scaleId: ScaleId): void {
    if (scaleId === this.currentScale) return;
    this.currentScale = scaleId;
    this.repaintLegends();
  }

  refreshTypography(): void {
    paintHeaderPlaque(this.headerCanvas);
    this.headerTex.needsUpdate = true;
    this.repaintLegends();
  }

  private repaintLegends(): void {
    const notes = SCALES[this.currentScale].padNotes;
    for (let i = 0; i < this.pads.length; i++) {
      paintPadLegend(this.pads[i].labelCanvas, i, notes[i]);
      this.pads[i].labelTexture.needsUpdate = true;
    }
  }

  triggerPad(index: number, velocity: number, telemetry: RealtimeTelemetry): boolean {
    const pad = this.pads[index];
    if (!pad) return false;
    const now = performance.now();
    if (now - pad.lastTriggerMs < this.cooldownMs) return false;

    pad.lastTriggerMs = now;
    const v = Math.max(0.3, Math.min(1, velocity));
    pad.flashEnergy = Math.max(pad.flashEnergy, 0.72 + v * 0.45);
    pad.pressAmount = 1.0;

    telemetry.stringAmplitudes[index] = v;
    telemetry.stringGlows[index] = 1.0;
    telemetry.activeStringIndex = index;
    return true;
  }

  update(dt: number, poweredOn: boolean, telemetry: RealtimeTelemetry): void {
    const decay = Math.exp(-5.6 * dt);
    const pressDecay = Math.exp(-14 * dt);
    const airTargetIdx =
      telemetry.rightHand.visible && telemetry.rightHand.airPlaying
        ? telemetry.rightHand.airPadIndex
        : -1;
    const hoverIdx = telemetry.hoveredPadIndex;

    for (let i = 0; i < this.pads.length; i++) {
      const pad = this.pads[i];
      pad.flashEnergy *= decay;
      if (pad.flashEnergy < 0.004) pad.flashEnergy = 0;

      pad.pressAmount *= pressDecay;
      if (pad.pressAmount < 0.004) pad.pressAmount = 0;

      telemetry.stringAmplitudes[i] = pad.flashEnergy;
      telemetry.stringGlows[i] = pad.flashEnergy;

      const isFocused = i === airTargetIdx || i === hoverIdx;
      const idleSkirt = poweredOn ? (isFocused ? 0.85 : 0.24) : 0.03;
      const skirtEmissive = idleSkirt + pad.flashEnergy * 2.4;

      pad.skirtMat.emissiveIntensity = skirtEmissive;
      pad.topMat.emissiveIntensity =
        (poweredOn && isFocused ? 0.14 : 0.02) + pad.flashEnergy * 0.45;
      pad.bounceMat.opacity =
        (poweredOn ? (isFocused ? 0.24 : 0.05) : 0) + pad.flashEnergy * 0.52;

      const focusDip = isFocused ? 0.012 : 0;
      pad.capGroup.position.y = 0.08 - pad.pressAmount * 0.052 - focusDip;
    }
  }

  dispose(): void {
    this.ownedGeos.forEach((g) => g.dispose());
    this.ownedMats.forEach((m) => m.dispose());
    this.ownedTexs.forEach((t) => t.dispose());
  }
}
