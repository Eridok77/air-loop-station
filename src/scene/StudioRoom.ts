import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { WorkstationState } from '../store/types';
import { ProceduralMaterialSet } from './ProceduralMaterials';

function paintOnAirSign(canvas: HTMLCanvasElement, litMode: 'off' | 'standby' | 'live'): void {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d')!;

  if (litMode === 'live') {
    const grad = ctx.createRadialGradient(W / 2, H / 2, 16, W / 2, H / 2, W * 0.56);
    grad.addColorStop(0, '#ff6856');
    grad.addColorStop(0.55, '#c92e22');
    grad.addColorStop(1, '#5c140e');
    ctx.fillStyle = grad;
  } else if (litMode === 'standby') {
    const grad = ctx.createRadialGradient(W / 2, H / 2, 14, W / 2, H / 2, W * 0.56);
    grad.addColorStop(0, '#6a4722');
    grad.addColorStop(0.6, '#382514');
    grad.addColorStop(1, '#1d140c');
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = '#1b1a19';
  }
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle =
    litMode === 'live'
      ? 'rgba(255, 224, 210, 0.55)'
      : 'rgba(232, 225, 213, 0.16)';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, W - 28, H - 28);

  ctx.font = '700 94px "Barlow Condensed", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillStyle =
    litMode === 'live'
      ? '#fff2ec'
      : litMode === 'standby'
      ? 'rgba(255, 210, 146, 0.62)'
      : 'rgba(140, 132, 122, 0.34)';

  const text = 'ON AIR';
  const chars = Array.from(text);
  const tracking = 14;
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth = widths.reduce((sum, w) => sum + w, 0) + tracking * (chars.length - 1);
  let cursor = (W - totalWidth) / 2;
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursor, H / 2 + 4);
    cursor += widths[i] + tracking;
  }
}

function createOnAirSignTexture(litMode: 'off' | 'standby' | 'live'): {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 176;
  paintOnAirSign(canvas, litMode);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas, texture: tex };
}

function createOutboardFaceTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 160;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#191c20';
  ctx.fillRect(0, 0, W, H);

  // Subtle metallic hairline border
  ctx.strokeStyle = 'rgba(232,225,213,0.16)';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, W - 16, H - 16);

  // Miniature warm amber VU window on left
  const vuGrad = ctx.createRadialGradient(84, 80, 6, 84, 80, 56);
  vuGrad.addColorStop(0, '#ffd994');
  vuGrad.addColorStop(0.7, '#c48334');
  vuGrad.addColorStop(1, '#4c2c10');
  ctx.fillStyle = vuGrad;
  ctx.fillRect(34, 42, 100, 66);
  ctx.strokeStyle = '#121315';
  ctx.lineWidth = 4;
  ctx.strokeRect(34, 42, 100, 66);

  // VU needle
  ctx.beginPath();
  ctx.moveTo(84, 108);
  ctx.lineTo(106, 56);
  ctx.strokeStyle = '#1f150c';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Simulated rack dial tick rings
  [190, 260, 330, 400].forEach((cx) => {
    ctx.beginPath();
    ctx.arc(cx, 80, 22, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(232,225,213,0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, 80, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#0f1114';
    ctx.fill();
  });

  // Warm amber pilot LED on right
  ctx.beginPath();
  ctx.arc(466, 80, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#f0a545';
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Immersive 3D Analog Boutique Recording Studio Room wrapping the Air Loop console:
 * - Wide slate & oiled-walnut producer desk with rear riser
 * - Instanced vertical walnut acoustic slat diffuser back wall + charcoal acoustic felt
 * - Pair of angled studio nearfield monitor speakers with warm kevlar woofer cones
 * - Left 19" vintage outboard gear rack with draped red & charcoal patch cables
 * - Right classic Reel-to-Reel tape machine with smoothly spinning aluminum tape reels
 * - Reactive wall-mounted "ON AIR" illuminated light box (lights crimson during REC/OVERDUB!)
 * - Resting studio monitor headphones on the left desk surface + warm practical studio floor lamp
 */
export class StudioRoom {
  public readonly group = new THREE.Group();

  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];
  private texs: THREE.Texture[] = [];

  private reelLeftPivot: THREE.Group | null = null;
  private reelRightPivot: THREE.Group | null = null;

  private onAirMat!: THREE.MeshBasicMaterial;
  private onAirCanvasOff: HTMLCanvasElement;
  private onAirCanvasStandby: HTMLCanvasElement;
  private onAirCanvasLive: HTMLCanvasElement;
  private onAirTexOff: THREE.CanvasTexture;
  private onAirTexStandby: THREE.CanvasTexture;
  private onAirTexLive: THREE.CanvasTexture;
  private onAirPointLight!: THREE.PointLight;
  private currentOnAirMode: 'off' | 'standby' | 'live' = 'off';

  constructor(private sharedMats: ProceduralMaterialSet) {
    this.group.name = 'AnalogRecordingStudioRoom';

    const offBundle = createOnAirSignTexture('off');
    const standbyBundle = createOnAirSignTexture('standby');
    const liveBundle = createOnAirSignTexture('live');
    this.onAirCanvasOff = offBundle.canvas;
    this.onAirCanvasStandby = standbyBundle.canvas;
    this.onAirCanvasLive = liveBundle.canvas;
    this.onAirTexOff = offBundle.texture;
    this.onAirTexStandby = standbyBundle.texture;
    this.onAirTexLive = liveBundle.texture;
    this.texs.push(this.onAirTexOff, this.onAirTexStandby, this.onAirTexLive);

    this.buildProducerDesk();
    this.buildAcousticSlatWalls();
    this.buildOnAirLightBox();
    this.buildMonitorSpeakers();
    this.buildOutboardGearRack();
    this.buildReelToReelMachine();
    this.buildDeskHeadphones();
    this.buildStudioLamp();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  private buildProducerDesk(): void {
    // Wide matte slate console desktop
    const deskGeo = this.trackGeo(new RoundedBoxGeometry(24.5, 0.46, 13.0, 3, 0.06));
    const desk = new THREE.Mesh(deskGeo, this.sharedMats.deskSlate);
    desk.position.set(0, -0.79, 0.2);
    desk.receiveShadow = true;
    this.group.add(desk);

    // Warm oiled-walnut producer front armrest rail along desk edge
    const trimGeo = this.trackGeo(new RoundedBoxGeometry(24.6, 0.52, 0.56, 3, 0.08));
    const frontTrim = new THREE.Mesh(trimGeo, this.sharedMats.walnut);
    frontTrim.position.set(0, -0.78, 6.72);
    frontTrim.receiveShadow = true;
    this.group.add(frontTrim);

    // Rear walnut studio equipment riser bridge behind the workstation
    const riserGeo = this.trackGeo(new RoundedBoxGeometry(23.6, 0.85, 3.6, 3, 0.06));
    const riser = new THREE.Mesh(riserGeo, this.sharedMats.walnutChamber);
    riser.position.set(0, -0.14, -4.7);
    riser.receiveShadow = true;
    this.group.add(riser);

    // Studio floor below
    const floorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#101113'),
        roughness: 0.94,
        metalness: 0.02,
      })
    );
    const floorGeo = this.trackGeo(new THREE.PlaneGeometry(76, 60));
    floorGeo.rotateX(-Math.PI / 2);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(0, -5.2, 0);
    this.group.add(floor);
  }

  private buildAcousticSlatWalls(): void {
    const feltMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#141619'),
        roughness: 0.96,
        metalness: 0.02,
      })
    );

    // Main back acoustic felt wall
    const backWallGeo = this.trackGeo(new THREE.PlaneGeometry(46, 22));
    const backWall = new THREE.Mesh(backWallGeo, feltMat);
    backWall.position.set(0, 5.2, -11.8);
    this.group.add(backWall);

    // Subtle angled left & right acoustic enclosure walls so orbiting feels like a real room
    const sideWallGeo = this.trackGeo(new THREE.PlaneGeometry(28, 22));
    const leftWall = new THREE.Mesh(sideWallGeo, feltMat);
    leftWall.position.set(-20, 5.2, -1.5);
    leftWall.rotation.y = Math.PI / 2.2;
    this.group.add(leftWall);

    const rightWall = new THREE.Mesh(sideWallGeo, feltMat);
    rightWall.position.set(20, 5.2, -1.5);
    rightWall.rotation.y = -Math.PI / 2.2;
    this.group.add(rightWall);

    // 44 Vertical Walnut Acoustic Diffuser Slats via single GPU InstancedMesh (ultra-fast!)
    const slatCount = 44;
    const slatGeo = this.trackGeo(new THREE.BoxGeometry(0.42, 16.5, 0.28));
    const slatMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#4d2e1b'),
        roughness: 0.62,
        metalness: 0.04,
      })
    );
    const slats = new THREE.InstancedMesh(slatGeo, slatMat, slatCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < slatCount; i++) {
      const x = -17.2 + i * 0.8;
      dummy.position.set(x, 4.4, -11.55);
      dummy.updateMatrix();
      slats.setMatrixAt(i, dummy.matrix);
    }
    slats.instanceMatrix.needsUpdate = true;
    this.group.add(slats);

    // Horizontal dark-anodized studio dado rail cutting cleanly across the slats
    const railGeo = this.trackGeo(new THREE.BoxGeometry(38, 0.36, 0.42));
    const dado = new THREE.Mesh(railGeo, this.sharedMats.bezelMetal);
    dado.position.set(0, 1.4, -11.35);
    this.group.add(dado);
  }

  private buildOnAirLightBox(): void {
    const signGroup = new THREE.Group();
    signGroup.position.set(-0.15, 2.55, -11.1);
    this.group.add(signGroup);

    const boxGeo = this.trackGeo(new RoundedBoxGeometry(2.65, 0.92, 0.38, 3, 0.04));
    const housing = new THREE.Mesh(boxGeo, this.sharedMats.bezelMetal);
    signGroup.add(housing);

    const faceGeo = this.trackGeo(new THREE.PlaneGeometry(2.38, 0.72));
    this.onAirMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.onAirTexOff,
      })
    );
    const face = new THREE.Mesh(faceGeo, this.onAirMat);
    face.position.z = 0.2;
    signGroup.add(face);

    this.onAirPointLight = new THREE.PointLight('#ff5644', 0, 13, 2);
    this.onAirPointLight.position.set(-0.15, 2.55, -10.1);
    this.group.add(this.onAirPointLight);
  }

  private buildMonitorSpeakers(): void {
    const cabMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#191b1f'),
        roughness: 0.56,
        metalness: 0.14,
      })
    );
    const kevlarConeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#c89c52'),
        roughness: 0.46,
        metalness: 0.22,
      })
    );
    const foamMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#131417'),
        roughness: 0.96,
      })
    );
    const ledMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#f0a545') })
    );

    const padGeo = this.trackGeo(new THREE.BoxGeometry(2.85, 0.3, 2.75));
    const cabGeo = this.trackGeo(new RoundedBoxGeometry(2.75, 4.15, 2.6, 4, 0.12));
    const ringGeo = this.trackGeo(new THREE.TorusGeometry(0.92, 0.075, 12, 32));
    const coneGeo = this.trackGeo(new THREE.CylinderGeometry(0.88, 0.34, 0.24, 28));
    coneGeo.rotateX(Math.PI / 2);
    const capGeo = this.trackGeo(new THREE.SphereGeometry(0.32, 16, 12));
    const tweeterRingGeo = this.trackGeo(new THREE.TorusGeometry(0.42, 0.05, 10, 24));
    const tweeterDomeGeo = this.trackGeo(new THREE.SphereGeometry(0.28, 16, 12));
    const ledGeo = this.trackGeo(new THREE.CircleGeometry(0.055, 12));

    const buildOne = (x: number, rotY: number) => {
      const g = new THREE.Group();
      g.position.set(x, 0.28, -4.9);
      g.rotation.y = rotY;
      this.group.add(g);

      const pad = new THREE.Mesh(padGeo, foamMat);
      pad.position.y = 0.15;
      g.add(pad);

      const cab = new THREE.Mesh(cabGeo, cabMat);
      cab.position.y = 2.38;
      cab.castShadow = true;
      cab.receiveShadow = true;
      g.add(cab);

      // Woofer
      const wRing = new THREE.Mesh(ringGeo, this.sharedMats.darkChrome);
      wRing.position.set(0, 1.62, 1.31);
      g.add(wRing);

      const cone = new THREE.Mesh(coneGeo, kevlarConeMat);
      cone.position.set(0, 1.62, 1.24);
      g.add(cone);

      const dustCap = new THREE.Mesh(capGeo, this.sharedMats.bakelite);
      dustCap.scale.z = 0.45;
      dustCap.position.set(0, 1.62, 1.28);
      g.add(dustCap);

      // Tweeter
      const tRing = new THREE.Mesh(tweeterRingGeo, this.sharedMats.darkChrome);
      tRing.position.set(0, 3.38, 1.31);
      g.add(tRing);

      const tDome = new THREE.Mesh(tweeterDomeGeo, this.sharedMats.bakelite);
      tDome.scale.z = 0.5;
      tDome.position.set(0, 3.38, 1.3);
      g.add(tDome);

      // Power LED
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(0.95, 3.92, 1.31);
      g.add(led);
    };

    buildOne(-8.55, 0.34);
    buildOne(8.55, -0.34);
  }

  private buildOutboardGearRack(): void {
    const rackGroup = new THREE.Group();
    rackGroup.position.set(-4.35, 0.28, -5.2);
    rackGroup.rotation.y = 0.12;
    this.group.add(rackGroup);

    // Oiled walnut 2U studio rack cabinet
    const shellGeo = this.trackGeo(new RoundedBoxGeometry(5.1, 2.3, 2.3, 3, 0.08));
    const shell = new THREE.Mesh(shellGeo, this.sharedMats.walnut);
    shell.position.y = 1.15;
    shell.castShadow = true;
    rackGroup.add(shell);

    const faceTex = createOutboardFaceTexture();
    this.texs.push(faceTex);
    const faceMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: faceTex,
        roughness: 0.42,
        metalness: 0.55,
      })
    );

    const unitGeo = this.trackGeo(new THREE.BoxGeometry(4.65, 0.92, 0.14));
    [0.64, 1.66].forEach((uy) => {
      const unit = new THREE.Mesh(unitGeo, faceMat);
      unit.position.set(0, uy, 1.12);
      rackGroup.add(unit);
    });

    // Draped vintage red & charcoal studio patch cables hanging cleanly behind desk
    const redCableMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: new THREE.Color('#7a2420'), roughness: 0.65 })
    );
    const curveRed = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-5.4, 1.5, -4.05),
      new THREE.Vector3(-5.8, 0.4, -3.55),
      new THREE.Vector3(-5.3, -0.45, -3.3),
    ]);
    const redGeo = this.trackGeo(new THREE.TubeGeometry(curveRed, 20, 0.048, 8, false));
    this.group.add(new THREE.Mesh(redGeo, redCableMat));

    const curveDark = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.9, 1.5, -4.05),
      new THREE.Vector3(-5.15, 0.55, -3.45),
      new THREE.Vector3(-4.75, -0.45, -3.25),
    ]);
    const darkGeo = this.trackGeo(new THREE.TubeGeometry(curveDark, 20, 0.048, 8, false));
    this.group.add(new THREE.Mesh(darkGeo, this.sharedMats.cableRubber));
  }

  private buildReelToReelMachine(): void {
    const deckGroup = new THREE.Group();
    deckGroup.position.set(4.15, 0.28, -5.45);
    deckGroup.rotation.y = -0.14;
    this.group.add(deckGroup);

    // Walnut & brushed-aluminum upright master tape recorder chassis
    const bodyGeo = this.trackGeo(new RoundedBoxGeometry(4.5, 3.8, 1.85, 3, 0.08));
    const body = new THREE.Mesh(bodyGeo, this.sharedMats.walnut);
    body.position.y = 1.9;
    body.castShadow = true;
    deckGroup.add(body);

    const panelGeo = this.trackGeo(new THREE.BoxGeometry(4.06, 3.35, 0.14));
    const panel = new THREE.Mesh(panelGeo, this.sharedMats.bezelMetal);
    panel.position.set(0, 1.92, 0.9);
    deckGroup.add(panel);

    // Lower brushed chrome headblock cover
    const headGeo = this.trackGeo(new RoundedBoxGeometry(1.7, 0.72, 0.24, 2, 0.04));
    const headBlock = new THREE.Mesh(headGeo, this.sharedMats.darkChrome);
    headBlock.position.set(0, 0.88, 1.02);
    deckGroup.add(headBlock);

    // Twin rotating 10.5" machined aluminum tape reels
    const reelMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#c8cdd4'),
        metalness: 0.88,
        roughness: 0.28,
      })
    );
    const tapePackMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#241c17'),
        roughness: 0.55,
        metalness: 0.2,
      })
    );

    const outerRingGeo = this.trackGeo(new THREE.TorusGeometry(0.84, 0.055, 10, 32));
    const tapePackGeo = this.trackGeo(new THREE.CylinderGeometry(0.68, 0.68, 0.06, 28));
    tapePackGeo.rotateX(Math.PI / 2);
    const hubGeo = this.trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 18));
    hubGeo.rotateX(Math.PI / 2);
    const spokeGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 1.56, 0.04));

    const buildReel = (rx: number): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(rx, 2.52, 1.04);
      deckGroup.add(pivot);

      const tape = new THREE.Mesh(tapePackGeo, tapePackMat);
      tape.position.z = -0.02;
      pivot.add(tape);

      const rim = new THREE.Mesh(outerRingGeo, reelMat);
      pivot.add(rim);

      const hub = new THREE.Mesh(hubGeo, this.sharedMats.brass);
      pivot.add(hub);

      for (let s = 0; s < 3; s++) {
        const spoke = new THREE.Mesh(spokeGeo, reelMat);
        spoke.rotation.z = (s * Math.PI) / 3;
        pivot.add(spoke);
      }
      return pivot;
    };

    this.reelLeftPivot = buildReel(-1.02);
    this.reelRightPivot = buildReel(1.02);
  }

  private buildDeskHeadphones(): void {
    const hpGroup = new THREE.Group();
    hpGroup.position.set(-7.1, -0.5, 1.35);
    hpGroup.rotation.y = 0.48;
    this.group.add(hpGroup);

    const leatherMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#201c1a'),
        roughness: 0.65,
        metalness: 0.06,
      })
    );

    // Headband arch lying flat on the matte slate desk
    const bandGeo = this.trackGeo(new THREE.TorusGeometry(1.12, 0.13, 12, 32, Math.PI * 1.15));
    bandGeo.rotateX(Math.PI / 2);
    bandGeo.rotateZ(-0.2);
    const band = new THREE.Mesh(bandGeo, leatherMat);
    band.position.y = 0.14;
    band.castShadow = true;
    hpGroup.add(band);

    // Left & right over-ear studio cups
    const cupGeo = this.trackGeo(new THREE.CylinderGeometry(0.56, 0.6, 0.34, 24));
    const cushionGeo = this.trackGeo(new THREE.TorusGeometry(0.48, 0.14, 10, 24));
    cushionGeo.rotateX(Math.PI / 2);

    [
      [-1.02, 0.42],
      [1.02, 0.42],
    ].forEach(([cx, cz]) => {
      const cup = new THREE.Mesh(cupGeo, this.sharedMats.bezelMetal);
      cup.position.set(cx, 0.2, cz);
      cup.castShadow = true;
      hpGroup.add(cup);

      const trim = new THREE.Mesh(cushionGeo, leatherMat);
      trim.position.set(cx, 0.36, cz);
      hpGroup.add(trim);
    });
  }

  private buildStudioLamp(): void {
    // Architectural brass & dark-steel studio floor lamp standing off right-rear
    const lampGroup = new THREE.Group();
    lampGroup.position.set(11.6, -1.0, -7.8);
    this.group.add(lampGroup);

    const poleGeo = this.trackGeo(new THREE.CylinderGeometry(0.065, 0.075, 9.2, 12));
    const pole = new THREE.Mesh(poleGeo, this.sharedMats.darkChrome);
    pole.position.y = 4.6;
    lampGroup.add(pole);

    const shadeGeo = this.trackGeo(new THREE.CylinderGeometry(0.55, 1.18, 1.35, 22, 1, true));
    const shadeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#221f1c'),
        roughness: 0.5,
        metalness: 0.4,
        side: THREE.DoubleSide,
      })
    );
    const shade = new THREE.Mesh(shadeGeo, shadeMat);
    shade.position.set(-0.55, 8.2, 0.45);
    shade.rotation.z = 0.22;
    lampGroup.add(shade);

    const bulbGeo = this.trackGeo(new THREE.SphereGeometry(0.24, 14, 12));
    const bulbMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffda96') })
    );
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(-0.55, 7.9, 0.45);
    lampGroup.add(bulb);
  }

  update(dt: number, state: WorkstationState): void {
    // 1. Spin the analog Reel-to-Reel tape machine whenever loop or external pop song is playing!
    const spinning = state.isPlaying || state.externalTrack.isPlaying;
    if (spinning && this.reelLeftPivot && this.reelRightPivot) {
      const speed = (state.bpm / 110) * 1.15;
      this.reelLeftPivot.rotation.z -= dt * speed;
      this.reelRightPivot.rotation.z -= dt * speed * 0.92;
    }

    // 2. Reactive "ON AIR" studio wall light box
    const nextMode: 'off' | 'standby' | 'live' =
      state.isRecordingMix || state.isOverdubbing
        ? 'live'
        : spinning
        ? 'standby'
        : 'off';

    if (nextMode !== this.currentOnAirMode) {
      this.currentOnAirMode = nextMode;
      this.onAirMat.map =
        nextMode === 'live'
          ? this.onAirTexLive
          : nextMode === 'standby'
          ? this.onAirTexStandby
          : this.onAirTexOff;
      this.onAirMat.needsUpdate = true;
      this.onAirPointLight.intensity = nextMode === 'live' ? 3.2 : nextMode === 'standby' ? 0.5 : 0;
    }
  }

  refreshTypography(): void {
    paintOnAirSign(this.onAirCanvasOff, 'off');
    paintOnAirSign(this.onAirCanvasStandby, 'standby');
    paintOnAirSign(this.onAirCanvasLive, 'live');
    this.onAirTexOff.needsUpdate = true;
    this.onAirTexStandby.needsUpdate = true;
    this.onAirTexLive.needsUpdate = true;
  }

  dispose(): void {
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    this.texs.forEach((t) => t.dispose());
  }
}
