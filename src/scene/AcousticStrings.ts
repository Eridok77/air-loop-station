import * as THREE from 'three';
import { RealtimeTelemetry } from '../store/types';

interface StringUnit {
  index: number;
  localX: number;
  baseRadius: number;
  tubeGeo: THREE.BufferGeometry;
  tubeMesh: THREE.Mesh;
  waveA: THREE.Line;
  waveB: THREE.Line;
  waveAGeo: THREE.BufferGeometry;
  waveBGeo: THREE.BufferGeometry;
  waveMat: THREE.LineBasicMaterial;
  shimmerMesh: THREE.Mesh;
  shimmerGeo: THREE.BufferGeometry;
  shimmerMat: THREE.MeshBasicMaterial;
  flareSprite: THREE.Sprite;
  flareMat: THREE.SpriteMaterial;
  naturalFreq: number;
  lastPluckMs: number;
}

const SEGMENTS = 36;
const RADIAL_SEGMENTS = 6;
const STRING_LENGTH = 4.38;
const HALF_LEN = STRING_LENGTH / 2;

function createStarFlareTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const mid = size / 2;

  const grad = ctx.createRadialGradient(mid, mid, 1, mid, mid, mid);
  grad.addColorStop(0, 'rgba(255, 245, 214, 1)');
  grad.addColorStop(0.22, 'rgba(246, 184, 92, 0.7)');
  grad.addColorStop(0.55, 'rgba(240, 165, 69, 0.16)');
  grad.addColorStop(1, 'rgba(240, 165, 69, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle cross optical sparkle
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mid - 34, mid);
  ctx.lineTo(mid + 34, mid);
  ctx.moveTo(mid, mid - 34);
  ctx.lineTo(mid, mid + 34);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 6 razor-fine round metallic bronze/steel tension strings mounted across turned brass
 * bridges and tuning pins inside the recessed oiled walnut acoustic chamber.
 */
export class AcousticStrings {
  public readonly group = new THREE.Group();
  public readonly hitTargets: THREE.Mesh[] = [];
  private strings: StringUnit[] = [];
  private stringMaterials: THREE.MeshPhysicalMaterial[] = [];
  private hardwareGeometries: THREE.BufferGeometry[] = [];
  private sharedHitMat: THREE.MeshBasicMaterial;
  private sharedHitGeo: THREE.BoxGeometry;
  private flareTexture: THREE.CanvasTexture;
  private cooldownMs = 55;

  public readonly stringXs = [-1.25, -0.75, -0.25, 0.25, 0.75, 1.25];

  setCooldownMs(ms: number): void {
    this.cooldownMs = Math.max(25, Math.min(180, ms));
  }

  constructor(
    brassMat: THREE.MeshPhysicalMaterial,
    darkChromeMat: THREE.MeshPhysicalMaterial
  ) {
    this.group.name = 'AcousticStringChamber';
    this.flareTexture = createStarFlareTexture();

    this.sharedHitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.sharedHitGeo = new THREE.BoxGeometry(0.42, 0.38, STRING_LENGTH);

    // Upper & lower precision turned brass bridge bars with end collars
    const bridgeGeo = new THREE.CylinderGeometry(0.044, 0.044, 3.06, 20);
    bridgeGeo.rotateZ(Math.PI / 2);
    const bridgeCollarGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.12, 18);
    bridgeCollarGeo.rotateZ(Math.PI / 2);
    this.hardwareGeometries.push(bridgeGeo, bridgeCollarGeo);

    [-HALF_LEN + 0.16, HALF_LEN - 0.16].forEach((bz) => {
      const bar = new THREE.Mesh(bridgeGeo, brassMat);
      bar.position.set(0, 0.045, bz);
      bar.castShadow = true;
      this.group.add(bar);

      [-1.5, 1.5].forEach((cx) => {
        const collar = new THREE.Mesh(bridgeCollarGeo, darkChromeMat);
        collar.position.set(cx, 0.045, bz);
        collar.castShadow = true;
        this.group.add(collar);
      });
    });

    // Stepped turned brass tuning pegs (top) & anchor pins (bottom)
    const pegFlangeGeo = new THREE.CylinderGeometry(0.088, 0.105, 0.07, 18);
    const pegShaftGeo = new THREE.CylinderGeometry(0.042, 0.048, 0.22, 16);
    const pegCrownGeo = new THREE.SphereGeometry(0.062, 16, 14);
    const pegRingGeo = new THREE.TorusGeometry(0.056, 0.012, 10, 18);
    pegRingGeo.rotateX(Math.PI / 2);
    this.hardwareGeometries.push(pegFlangeGeo, pegShaftGeo, pegCrownGeo, pegRingGeo);

    this.stringXs.forEach((sx, index) => {
      [-HALF_LEN - 0.14, HALF_LEN + 0.14].forEach((pz, sideIdx) => {
        const pegGroup = new THREE.Group();
        pegGroup.position.set(sx, 0.035, pz);

        const flange = new THREE.Mesh(pegFlangeGeo, brassMat);
        flange.castShadow = true;
        pegGroup.add(flange);

        const shaft = new THREE.Mesh(pegShaftGeo, brassMat);
        shaft.position.y = sideIdx === 0 ? 0.12 : 0.095;
        shaft.castShadow = true;
        pegGroup.add(shaft);

        const ring = new THREE.Mesh(pegRingGeo, darkChromeMat);
        ring.position.y = 0.06;
        pegGroup.add(ring);

        const crown = new THREE.Mesh(pegCrownGeo, brassMat);
        crown.position.y = sideIdx === 0 ? 0.23 : 0.19;
        crown.castShadow = true;
        pegGroup.add(crown);

        this.group.add(pegGroup);
      });

      // Fine round bronze/phosphor-bronze metallic string (0.013 -> 0.007 radius: razor crisp!)
      const t = index / 5;
      const strColor = new THREE.Color('#c8924d').lerp(new THREE.Color('#eed8ac'), t);
      const strMat = new THREE.MeshPhysicalMaterial({
        color: strColor,
        metalness: 0.96,
        roughness: 0.18,
        clearcoat: 0.3,
        emissive: new THREE.Color('#f7b552'),
        emissiveIntensity: 0,
        envMapIntensity: 1.9,
      });
      this.stringMaterials.push(strMat);

      const baseRadius = 0.0145 - t * 0.0065;
      const tubeGeo = this.createFineTubeGeometry(baseRadius);
      const tubeMesh = new THREE.Mesh(tubeGeo, strMat);
      tubeMesh.position.set(sx, 0.092, 0);
      tubeMesh.castShadow = true;
      this.group.add(tubeMesh);

      // Luminous golden standing-wave double-filament shimmer (matches concept art plucked string!)
      const waveAGeo = this.createLineGeometry();
      const waveBGeo = this.createLineGeometry();
      const waveMat = new THREE.LineBasicMaterial({
        color: new THREE.Color('#ffd994'),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const waveA = new THREE.Line(waveAGeo, waveMat);
      waveA.position.set(sx, 0.098, 0);
      const waveB = new THREE.Line(waveBGeo, waveMat);
      waveB.position.set(sx, 0.098, 0);
      this.group.add(waveA);
      this.group.add(waveB);

      // Soft translucent golden envelope glow inside standing-wave nodes
      const shimmerGeo = this.createShimmerRibbonGeometry();
      const shimmerMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#f7b455'),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const shimmerMesh = new THREE.Mesh(shimmerGeo, shimmerMat);
      shimmerMesh.position.set(sx, 0.095, 0);
      this.group.add(shimmerMesh);

      // Delicate pinpoint warm flare at the vibrating node
      const flareMat = new THREE.SpriteMaterial({
        map: this.flareTexture,
        color: new THREE.Color('#ffe0a2'),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const flareSprite = new THREE.Sprite(flareMat);
      flareSprite.position.set(sx, 0.12, 0);
      flareSprite.scale.set(0.55, 0.55, 1);
      this.group.add(flareSprite);

      // Invisible generous hit box for responsive mouse/touch plucking
      const hitMesh = new THREE.Mesh(this.sharedHitGeo, this.sharedHitMat);
      hitMesh.position.set(sx, 0.1, 0);
      hitMesh.userData = { kind: 'string', index };
      this.group.add(hitMesh);
      this.hitTargets.push(hitMesh);

      this.strings.push({
        index,
        localX: sx,
        baseRadius,
        tubeGeo,
        tubeMesh,
        waveA,
        waveB,
        waveAGeo,
        waveBGeo,
        waveMat,
        shimmerMesh,
        shimmerGeo,
        shimmerMat,
        flareSprite,
        flareMat,
        naturalFreq: 42 + index * 9,
        lastPluckMs: 0,
      });
    });
  }

  private createFineTubeGeometry(radius: number): THREE.BufferGeometry {
    const vertCount = (SEGMENTS + 1) * RADIAL_SEGMENTS;
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const indices: number[] = [];

    for (let s = 0; s <= SEGMENTS; s++) {
      const z = -HALF_LEN + (s / SEGMENTS) * STRING_LENGTH;
      for (let r = 0; r < RADIAL_SEGMENTS; r++) {
        const theta = (r / RADIAL_SEGMENTS) * Math.PI * 2;
        const nx = Math.cos(theta);
        const ny = Math.sin(theta);
        const vi = (s * RADIAL_SEGMENTS + r) * 3;
        positions[vi] = nx * radius;
        positions[vi + 1] = ny * radius;
        positions[vi + 2] = z;
        normals[vi] = nx;
        normals[vi + 1] = ny;
        normals[vi + 2] = 0;
      }

      if (s < SEGMENTS) {
        const rowA = s * RADIAL_SEGMENTS;
        const rowB = (s + 1) * RADIAL_SEGMENTS;
        for (let r = 0; r < RADIAL_SEGMENTS; r++) {
          const rNext = (r + 1) % RADIAL_SEGMENTS;
          indices.push(rowA + r, rowB + r, rowA + rNext);
          indices.push(rowA + rNext, rowB + r, rowB + rNext);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setIndex(indices);
    return geo;
  }

  private createLineGeometry(): THREE.BufferGeometry {
    const pos = new Float32Array((SEGMENTS + 1) * 3);
    for (let s = 0; s <= SEGMENTS; s++) {
      pos[s * 3 + 2] = -HALF_LEN + (s / SEGMENTS) * STRING_LENGTH;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return geo;
  }

  private createShimmerRibbonGeometry(): THREE.BufferGeometry {
    const positions = new Float32Array((SEGMENTS + 1) * 2 * 3);
    const indices: number[] = [];
    for (let i = 0; i <= SEGMENTS; i++) {
      const z = -HALF_LEN + (i / SEGMENTS) * STRING_LENGTH;
      const base = i * 6;
      positions[base + 2] = z;
      positions[base + 5] = z;
      if (i < SEGMENTS) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setIndex(indices);
    return geo;
  }

  triggerPluck(index: number, velocity: number, telemetry: RealtimeTelemetry): boolean {
    const unit = this.strings[index];
    if (!unit) return false;
    const now = performance.now();
    if (now - unit.lastPluckMs < this.cooldownMs) return false;
    unit.lastPluckMs = now;

    telemetry.stringAmplitudes[index] = Math.min(
      1,
      Math.max(telemetry.stringAmplitudes[index], 0.5 + velocity * 0.5)
    );
    telemetry.stringGlows[index] = Math.min(1, 0.6 + velocity * 0.4);
    telemetry.activeStringIndex = index;
    return true;
  }

  detectCrossedStrings(
    prevLocalX: number,
    prevLocalZ: number,
    currLocalX: number,
    currLocalZ: number
  ): number[] {
    if (
      (prevLocalZ < -HALF_LEN && currLocalZ < -HALF_LEN) ||
      (prevLocalZ > HALF_LEN && currLocalZ > HALF_LEN)
    ) {
      return [];
    }

    const crossed: number[] = [];
    const minX = Math.min(prevLocalX, currLocalX);
    const maxX = Math.max(prevLocalX, currLocalX);

    for (let i = 0; i < this.strings.length; i++) {
      const sx = this.strings[i].localX;
      if (sx >= minX - 0.08 && sx <= maxX + 0.08 && Math.abs(currLocalX - prevLocalX) > 0.002) {
        crossed.push(i);
      }
    }
    return crossed;
  }

  update(dt: number, telemetry: RealtimeTelemetry): void {
    const damping = Math.exp(-2.8 * dt);
    const glowDamping = Math.exp(-2.4 * dt);

    for (let i = 0; i < this.strings.length; i++) {
      const unit = this.strings[i];
      let amp = telemetry.stringAmplitudes[i];
      let glow = telemetry.stringGlows[i];

      if (amp > 0.001 || glow > 0.001) {
        amp *= damping;
        glow *= glowDamping;
        if (amp < 0.001) amp = 0;
        if (glow < 0.001) glow = 0;

        telemetry.stringAmplitudes[i] = amp;
        telemetry.stringGlows[i] = glow;
        telemetry.stringPhases[i] += unit.naturalFreq * dt;

        const phase = telemetry.stringPhases[i];
        const maxDisp = 0.13 * amp;
        const tubePos = unit.tubeGeo.getAttribute('position') as THREE.BufferAttribute;
        const waveAPos = unit.waveAGeo.getAttribute('position') as THREE.BufferAttribute;
        const waveBPos = unit.waveBGeo.getAttribute('position') as THREE.BufferAttribute;
        const shimPos = unit.shimmerGeo.getAttribute('position') as THREE.BufferAttribute;

        for (let s = 0; s <= SEGMENTS; s++) {
          const frac = s / SEGMENTS;
          const env = Math.sin(Math.PI * frac);
          const harmonic = Math.sin(Math.PI * 2 * frac) * 0.22;
          const centerX = env * maxDisp * Math.sin(phase) + harmonic * maxDisp * 0.5 * Math.cos(phase * 1.9);

          // Update fine 3D round wire tube cross-section
          for (let r = 0; r < RADIAL_SEGMENTS; r++) {
            const theta = (r / RADIAL_SEGMENTS) * Math.PI * 2;
            const vi = s * RADIAL_SEGMENTS + r;
            tubePos.setX(vi, centerX + Math.cos(theta) * unit.baseRadius);
          }

          // Dual standing-wave harmonic filaments (recreates concept art golden vibrating aura)
          const envWidth = env * (0.19 * amp);
          waveAPos.setX(s, envWidth * Math.sin(frac * Math.PI * 2.5 + phase * 0.25));
          waveBPos.setX(s, -envWidth * Math.sin(frac * Math.PI * 2.5 - phase * 0.22));

          const base = s * 2;
          shimPos.setX(base, -envWidth * 0.85);
          shimPos.setX(base + 1, envWidth * 0.85);
        }

        tubePos.needsUpdate = true;
        waveAPos.needsUpdate = true;
        waveBPos.needsUpdate = true;
        shimPos.needsUpdate = true;

        this.stringMaterials[i].emissiveIntensity = glow * 1.15;
        unit.waveMat.opacity = glow * 0.78;
        unit.shimmerMat.opacity = glow * 0.2;
        unit.flareMat.opacity = glow * 0.85;
        const fScale = 0.35 + glow * 0.45;
        unit.flareSprite.scale.set(fScale, fScale, 1);
      } else {
        this.stringMaterials[i].emissiveIntensity = 0;
        unit.waveMat.opacity = 0;
        unit.shimmerMat.opacity = 0;
        unit.flareMat.opacity = 0;
      }
    }
  }

  dispose(): void {
    this.strings.forEach((u) => {
      u.tubeGeo.dispose();
      u.waveAGeo.dispose();
      u.waveBGeo.dispose();
      u.waveMat.dispose();
      u.shimmerGeo.dispose();
      u.shimmerMat.dispose();
      u.flareMat.dispose();
    });
    this.stringMaterials.forEach((m) => m.dispose());
    this.hardwareGeometries.forEach((g) => g.dispose());
    this.sharedHitMat.dispose();
    this.sharedHitGeo.dispose();
    this.flareTexture.dispose();
  }
}
