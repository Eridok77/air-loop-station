import * as THREE from 'three';
import { RealtimeTelemetry } from '../store/types';

/**
 * Gossamer warm-amber optical focus halo & spatial depth crosshair reticle.
 * Faithfully echoes the refined optical focus rings in docs/assets/style2_vintage_analog_concept.jpg.
 */
export class SpatialReticles {
  public readonly group = new THREE.Group();

  private filterHaloMesh: THREE.Mesh;
  private filterHaloMat: THREE.MeshBasicMaterial;
  private filterArcCanvas: HTMLCanvasElement;
  private filterArcCtx: CanvasRenderingContext2D;
  private filterArcTex: THREE.CanvasTexture;

  private reticleGroup = new THREE.Group();
  private reticleRingMesh: THREE.Mesh;
  private reticleRingMat: THREE.MeshBasicMaterial;
  private reticleShadowMesh: THREE.Mesh;
  private reticleShadowMat: THREE.MeshBasicMaterial;

  private lastHaloNorm = -1;
  private lastHaloFist = false;
  private ownedGeos: THREE.BufferGeometry[] = [];
  private ownedMats: THREE.Material[] = [];
  private ownedTexs: THREE.Texture[] = [];

  constructor(filterKnobLocalPos: THREE.Vector3) {
    // 1. Hero FILTER Optical Focus Halo (gossamer warm-amber double ring hovering over the knob)
    this.filterArcCanvas = document.createElement('canvas');
    this.filterArcCanvas.width = 512;
    this.filterArcCanvas.height = 512;
    this.filterArcCtx = this.filterArcCanvas.getContext('2d')!;
    this.filterArcTex = new THREE.CanvasTexture(this.filterArcCanvas);
    this.filterArcTex.colorSpace = THREE.SRGBColorSpace;
    this.ownedTexs.push(this.filterArcTex);

    const haloGeo = new THREE.PlaneGeometry(2.05, 2.05);
    haloGeo.rotateX(-Math.PI / 2);
    this.ownedGeos.push(haloGeo);

    this.filterHaloMat = new THREE.MeshBasicMaterial({
      map: this.filterArcTex,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ownedMats.push(this.filterHaloMat);

    this.filterHaloMesh = new THREE.Mesh(haloGeo, this.filterHaloMat);
    this.filterHaloMesh.position.set(
      filterKnobLocalPos.x,
      filterKnobLocalPos.y + 0.36,
      filterKnobLocalPos.z
    );
    this.group.add(this.filterHaloMesh);
    this.drawFilterHalo(0.82, false);

    // 2. Right-Hand Spatial Optical Reticle (fine golden crosshair + soft surface focus dot)
    const reticleTex = this.createReticleTexture();
    this.ownedTexs.push(reticleTex);

    const reticleGeo = new THREE.PlaneGeometry(0.92, 0.92);
    reticleGeo.rotateX(-Math.PI / 2);
    this.ownedGeos.push(reticleGeo);

    this.reticleRingMat = new THREE.MeshBasicMaterial({
      map: reticleTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ownedMats.push(this.reticleRingMat);

    this.reticleRingMesh = new THREE.Mesh(reticleGeo, this.reticleRingMat);
    this.reticleRingMesh.position.y = 0.24;
    this.reticleGroup.add(this.reticleRingMesh);

    const shadowGeo = new THREE.CircleGeometry(0.12, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    this.ownedGeos.push(shadowGeo);

    this.reticleShadowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffd58c'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ownedMats.push(this.reticleShadowMat);

    this.reticleShadowMesh = new THREE.Mesh(shadowGeo, this.reticleShadowMat);
    this.reticleShadowMesh.position.y = 0.02;
    this.reticleGroup.add(this.reticleShadowMesh);

    this.reticleGroup.position.set(3.48, 0.65, 0);
    this.group.add(this.reticleGroup);
  }

  private createReticleTexture(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const c = size / 2;

    // Warm optical focal glow at crosshair center
    const grad = ctx.createRadialGradient(c, c, 1, c, c, 48);
    grad.addColorStop(0, 'rgba(255, 240, 204, 1)');
    grad.addColorStop(0.24, 'rgba(246, 180, 82, 0.45)');
    grad.addColorStop(1, 'rgba(240, 165, 69, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(c, c, 48, 0, Math.PI * 2);
    ctx.fill();

    // Ultra-crisp outer fine ring
    ctx.beginPath();
    ctx.arc(c, c, 64, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 224, 168, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Inner precision circle
    ctx.beginPath();
    ctx.arc(c, c, 28, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(246, 184, 92, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Long slender optical crosshairs
    ctx.strokeStyle = 'rgba(255, 232, 184, 0.75)';
    ctx.lineWidth = 1.6;
    [
      [c - 108, c, c - 44, c],
      [c + 44, c, c + 108, c],
      [c, c - 108, c, c - 44],
      [c, c + 44, c, c + 108],
    ].forEach(([x0, y0, x1, y1]) => {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private drawFilterHalo(levelNorm: number, fistDrop: boolean): void {
    const ctx = this.filterArcCtx;
    const size = 512;
    const c = size / 2;
    ctx.clearRect(0, 0, size, size);

    const startA = (135 * Math.PI) / 180;
    const sweep = (270 * Math.PI) / 180;

    // Soft gossamer optical bloom ring
    const ringGrad = ctx.createRadialGradient(c, c, 152, c, c, 212);
    ringGrad.addColorStop(0, 'rgba(240, 165, 69, 0)');
    ringGrad.addColorStop(
      0.5,
      fistDrop ? 'rgba(214, 69, 58, 0.28)' : 'rgba(246, 184, 92, 0.24)'
    );
    ringGrad.addColorStop(1, 'rgba(240, 165, 69, 0)');
    ctx.fillStyle = ringGrad;
    ctx.beginPath();
    ctx.arc(c, c, 212, 0, Math.PI * 2);
    ctx.fill();

    // Fine outer continuous optical ring (signature concept art detail)
    ctx.beginPath();
    ctx.arc(c, c, 194, 0, Math.PI * 2);
    ctx.strokeStyle = fistDrop ? 'rgba(224, 92, 78, 0.65)' : 'rgba(255, 224, 168, 0.56)';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Active optical frequency arc with gentle luminous head dot
    const endA = startA + sweep * Math.max(0.03, levelNorm);
    ctx.beginPath();
    ctx.arc(c, c, 180, startA, endA);
    ctx.strokeStyle = fistDrop ? 'rgba(224, 82, 68, 0.92)' : 'rgba(255, 222, 160, 0.92)';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Crisp luminous indicator pip at arc head
    const hx = c + Math.cos(endA) * 180;
    const hy = c + Math.sin(endA) * 180;
    ctx.beginPath();
    ctx.arc(hx, hy, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = fistDrop ? '#ff968a' : '#fff0cb';
    ctx.fill();

    // Delicate inner concentric hairline ring
    ctx.beginPath();
    ctx.arc(c, c, 162, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 218, 150, 0.28)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    this.filterArcTex.needsUpdate = true;
  }

  update(dt: number, telemetry: RealtimeTelemetry, filterNorm: number, beatDrop: boolean): void {
    const smooth = 1 - Math.exp(-12 * dt);

    const haloTargetOpacity = telemetry.filterHaloActive
      ? 0.98
      : beatDrop
      ? 0.85
      : 0.52;
    this.filterHaloMat.opacity += (haloTargetOpacity - this.filterHaloMat.opacity) * smooth;

    const targetScale = beatDrop ? 0.84 : telemetry.filterHaloActive ? 1.05 : 0.98;
    const curScale = this.filterHaloMesh.scale.x;
    const nextScale = curScale + (targetScale - curScale) * smooth;
    this.filterHaloMesh.scale.set(nextScale, nextScale, nextScale);

    if (
      Math.abs(filterNorm - this.lastHaloNorm) > 0.005 ||
      beatDrop !== this.lastHaloFist
    ) {
      this.drawFilterHalo(filterNorm, beatDrop);
      this.lastHaloNorm = filterNorm;
      this.lastHaloFist = beatDrop;
    }

    const showReticle = telemetry.rightHasWorldPos;
    const targetReticleOpacity = showReticle ? (telemetry.rightHand.pinching ? 1.0 : 0.88) : 0;
    this.reticleRingMat.opacity += (targetReticleOpacity - this.reticleRingMat.opacity) * smooth;
    this.reticleShadowMat.opacity +=
      ((showReticle ? 0.3 : 0) - this.reticleShadowMat.opacity) * smooth;

    if (showReticle) {
      const snappy = 1 - Math.exp(-42 * dt);
      this.reticleGroup.position.x += (telemetry.rightWorldX - this.reticleGroup.position.x) * snappy;
      this.reticleGroup.position.z += (telemetry.rightWorldZ - this.reticleGroup.position.z) * snappy;

      const ringScaleTarget = telemetry.rightHand.pinching
        ? 0.62
        : telemetry.rightHoverTarget
        ? 1.12
        : 0.96;
      const rs =
        this.reticleRingMesh.scale.x + (ringScaleTarget - this.reticleRingMesh.scale.x) * smooth;
      this.reticleRingMesh.scale.set(rs, rs, rs);
      this.reticleRingMesh.rotation.y += dt * 0.45;
    }
  }

  dispose(): void {
    this.ownedGeos.forEach((g) => g.dispose());
    this.ownedMats.forEach((m) => m.dispose());
    this.ownedTexs.forEach((t) => t.dispose());
  }
}
