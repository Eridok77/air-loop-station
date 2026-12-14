import * as THREE from 'three';

/**
 * Photorealistic vintage warm-amber backlit analog VU meter with arched aperture cutout,
 * warm tungsten filament vignette, glass reflection sheen, and ballistically damped needle.
 */
export class VuMeterCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  public texture: THREE.CanvasTexture;
  private displayedNorm = 0;
  private lastDrawnNorm = -1;
  private lastPowered = false;

  constructor(private subtitle = 'VU') {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 360;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.draw(0, false);
  }

  update(levelDb: number, poweredOn: boolean, dt: number): void {
    const target = poweredOn
      ? Math.max(0.04, Math.min(1, (levelDb + 42) / 45))
      : 0;

    const rate = target > this.displayedNorm ? 16 : 5.2;
    const alpha = 1 - Math.exp(-rate * dt);
    this.displayedNorm += (target - this.displayedNorm) * alpha;

    if (
      Math.abs(this.displayedNorm - this.lastDrawnNorm) > 0.0022 ||
      poweredOn !== this.lastPowered
    ) {
      this.draw(this.displayedNorm, poweredOn);
      this.lastDrawnNorm = this.displayedNorm;
      this.lastPowered = poweredOn;
      this.texture.needsUpdate = true;
    }
  }

  private draw(norm: number, poweredOn: boolean): void {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;

    ctx.clearRect(0, 0, W, H);

    // Outer cast-metal recessed housing surround
    ctx.fillStyle = '#141619';
    ctx.fillRect(0, 0, W, H);

    // Arched classic audiophile VU aperture clip (matches style2_vintage_analog_concept.jpg)
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(W * 0.5, H * 0.86, W * 0.45, H * 0.78, 0, Math.PI, 0, false);
    ctx.lineTo(W * 0.95, H * 0.94);
    ctx.lineTo(W * 0.05, H * 0.94);
    ctx.closePath();
    ctx.clip();

    // Warm filament paper dial with realistic lamp hot-spot at top-center
    const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.36, 18, W * 0.5, H * 0.52, W * 0.55);
    if (poweredOn) {
      bgGrad.addColorStop(0, '#fff0c4');
      bgGrad.addColorStop(0.38, '#f5c774');
      bgGrad.addColorStop(0.76, '#c7893a');
      bgGrad.addColorStop(1, '#6c4118');
    } else {
      bgGrad.addColorStop(0, '#6a5d4a');
      bgGrad.addColorStop(0.6, '#43392c');
      bgGrad.addColorStop(1, '#1e1913');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const pivotX = W * 0.5;
    const pivotY = H * 1.16;
    const arcRadius = H * 0.84;
    const minAngle = -Math.PI * 0.71;
    const maxAngle = -Math.PI * 0.29;
    const zeroAngle = minAngle + (maxAngle - minAngle) * 0.72;

    // Fine main dB arc
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, arcRadius, minAngle, zeroAngle);
    ctx.strokeStyle = '#26180c';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Overload red arc (0 to +3 dB)
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, arcRadius, zeroAngle, maxAngle);
    ctx.strokeStyle = poweredOn ? '#b92a1e' : '#6b2822';
    ctx.lineWidth = 7;
    ctx.stroke();

    // Inner secondary percentage arc
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, arcRadius - 22, minAngle + 0.03, zeroAngle);
    ctx.strokeStyle = 'rgba(38, 24, 12, 0.35)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    const marks: { t: number; label: string; red?: boolean }[] = [
      { t: 0.0, label: '-20' },
      { t: 0.2, label: '-10' },
      { t: 0.35, label: '-7' },
      { t: 0.49, label: '-5' },
      { t: 0.61, label: '-3' },
      { t: 0.72, label: '0', red: true },
      { t: 0.86, label: '+1', red: true },
      { t: 1.0, label: '+3', red: true },
    ];

    ctx.font = '600 24px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    marks.forEach((m) => {
      const a = minAngle + m.t * (maxAngle - minAngle);
      const x0 = pivotX + Math.cos(a) * (arcRadius - 8);
      const y0 = pivotY + Math.sin(a) * (arcRadius - 8);
      const x1 = pivotX + Math.cos(a) * (arcRadius + 15);
      const y1 = pivotY + Math.sin(a) * (arcRadius + 15);

      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.strokeStyle = m.red ? '#b92a1e' : '#26180c';
      ctx.lineWidth = m.red ? 3.5 : 2.6;
      ctx.stroke();

      const lx = pivotX + Math.cos(a) * (arcRadius + 36);
      const ly = pivotY + Math.sin(a) * (arcRadius + 36);
      ctx.fillStyle = m.red ? '#b92a1e' : '#26180c';
      ctx.fillText(m.label, lx, ly);
    });

    // Classic vintage audiophile serif VU center stamp
    ctx.fillStyle = '#26180c';
    ctx.font = 'italic 700 44px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(this.subtitle, W * 0.5, H * 0.67);

    // Needle soft cast shadow + crisp tapered needle
    const needleAngle = minAngle + norm * (maxAngle - minAngle);
    const tipX = pivotX + Math.cos(needleAngle) * (arcRadius + 14);
    const tipY = pivotY + Math.sin(needleAngle) * (arcRadius + 14);

    ctx.beginPath();
    ctx.moveTo(pivotX + 5, pivotY + 5);
    ctx.lineTo(tipX + 5, tipY + 5);
    ctx.strokeStyle = 'rgba(34, 18, 6, 0.24)';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(tipX, tipY);
    ctx.strokeStyle = '#18110a';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Lower black pivot cap dome
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 0.96, 66, Math.PI, 0);
    ctx.fillStyle = '#16181b';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 224, 165, 0.2)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Subtle diagonal glass specular highlight across top-left of curved lens
    const sheenGrad = ctx.createLinearGradient(0, 0, W * 0.7, H * 0.65);
    sheenGrad.addColorStop(0, 'rgba(255, 252, 244, 0.16)');
    sheenGrad.addColorStop(0.35, 'rgba(255, 252, 244, 0.04)');
    sheenGrad.addColorStop(0.5, 'rgba(255, 252, 244, 0)');
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(0, 0, W, H);

    // Deep inner shadow around the arched housing rim
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.ellipse(W * 0.5, H * 0.86, W * 0.45, H * 0.78, 0, Math.PI, 0, false);
    ctx.stroke();

    ctx.restore();

    // Crisp rim outline around the arched aperture
    ctx.beginPath();
    ctx.ellipse(W * 0.5, H * 0.86, W * 0.45, H * 0.78, 0, Math.PI, 0, false);
    ctx.strokeStyle = 'rgba(255, 232, 190, 0.14)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  refreshTypography(): void {
    this.draw(this.displayedNorm, this.lastPowered);
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
