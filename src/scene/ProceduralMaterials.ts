import * as THREE from 'three';

export interface ProceduralMaterialSet {
  walnut: THREE.MeshPhysicalMaterial;
  walnutChamber: THREE.MeshPhysicalMaterial;
  brushedAluminum: THREE.MeshPhysicalMaterial;
  knobTopAluminum: THREE.MeshPhysicalMaterial;
  silkscreenMaterial: THREE.MeshBasicMaterial;
  deskSlate: THREE.MeshStandardMaterial;
  brass: THREE.MeshPhysicalMaterial;
  brassNameplate: THREE.MeshPhysicalMaterial;
  bakelite: THREE.MeshPhysicalMaterial;
  darkChrome: THREE.MeshPhysicalMaterial;
  bezelMetal: THREE.MeshPhysicalMaterial;
  glassLens: THREE.MeshPhysicalMaterial;
  cableRubber: THREE.MeshStandardMaterial;
  refreshTypography: () => void;
  dispose: () => void;
}

/**
 * Generates high-resolution oiled American walnut grain + roughness + bump maps
 * with realistic cathedral grain arcs and deep pore richness.
 */
function createWalnutTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const width = 1024;
  const height = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const ctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rctx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bctx = bumpCanvas.getContext('2d')!;

  // Rich warm walnut heartwood gradient
  const grad = ctx.createLinearGradient(0, 0, width, height * 0.6);
  grad.addColorStop(0, '#4a2b18');
  grad.addColorStop(0.32, '#623a22');
  grad.addColorStop(0.65, '#4e2d19');
  grad.addColorStop(1, '#3f2313');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  rctx.fillStyle = '#787878';
  rctx.fillRect(0, 0, width, height);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, width, height);

  // Flowing walnut wood fibers & subtle cathedral rings
  for (let i = 0; i < 320; i++) {
    const yBase = (i / 320) * height;
    const amp1 = 2.5 + ((i * 19) % 14);
    const amp2 = 1.2 + ((i * 7) % 6);
    const freq1 = 0.0032 + ((i * 11) % 7) * 0.0007;
    const phase = (i * 0.77) % (Math.PI * 2);
    const darkBand = i % 5 === 0 || i % 3 === 0;

    ctx.beginPath();
    bctx.beginPath();
    rctx.beginPath();

    for (let x = 0; x <= width; x += 12) {
      const y =
        yBase +
        Math.sin(x * freq1 + phase) * amp1 +
        Math.cos(x * freq1 * 2.4 + phase * 1.6) * amp2;
      if (x === 0) {
        ctx.moveTo(x, y);
        bctx.moveTo(x, y);
        rctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
        bctx.lineTo(x, y);
        rctx.lineTo(x, y);
      }
    }

    if (darkBand) {
      const alpha = 0.16 + ((i * 13) % 9) * 0.024;
      ctx.strokeStyle = `rgba(26, 13, 6, ${alpha})`;
      ctx.lineWidth = 1.2 + (i % 4) * 0.85;
      bctx.strokeStyle = 'rgba(55, 55, 55, 0.35)';
      rctx.strokeStyle = 'rgba(155, 155, 155, 0.3)';
    } else {
      const alpha = 0.1 + ((i * 17) % 8) * 0.018;
      ctx.strokeStyle = `rgba(138, 86, 48, ${alpha})`;
      ctx.lineWidth = 1.0 + (i % 3) * 0.65;
      bctx.strokeStyle = 'rgba(175, 175, 175, 0.22)';
      rctx.strokeStyle = 'rgba(95, 95, 95, 0.25)';
    }

    ctx.stroke();
    bctx.lineWidth = 1.1;
    bctx.stroke();
    rctx.lineWidth = 1.2;
    rctx.stroke();
  }

  // Fine open-pore wood grain flecks
  for (let i = 0; i < 1600; i++) {
    const x = (i * 211) % width;
    const y = (i * 97) % height;
    const len = 6 + (i % 26);
    ctx.fillStyle = 'rgba(20, 9, 4, 0.26)';
    ctx.fillRect(x, y, len, 1.0);
    bctx.fillStyle = 'rgba(42, 42, 42, 0.4)';
    bctx.fillRect(x, y, len, 1.0);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 8;

  return { map, roughnessMap, bumpMap };
}

/**
 * Generates crisp directional brushed anodized black aluminum maps with subtle studio sheen variation.
 */
function createBrushedAluminumMaps(): {
  colorMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const width = 1024;
  const height = 512;

  const colCanvas = document.createElement('canvas');
  colCanvas.width = width;
  colCanvas.height = height;
  const cctx = colCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rctx = roughCanvas.getContext('2d')!;

  // Diagonal subtle brushed anodized base (prevents flat pitch-black void!)
  const baseGrad = cctx.createLinearGradient(0, 0, width, height);
  baseGrad.addColorStop(0, '#22262b');
  baseGrad.addColorStop(0.45, '#2d3238');
  baseGrad.addColorStop(0.75, '#24282e');
  baseGrad.addColorStop(1, '#1b1e22');
  cctx.fillStyle = baseGrad;
  cctx.fillRect(0, 0, width, height);

  rctx.fillStyle = '#626262';
  rctx.fillRect(0, 0, width, height);

  // Fine horizontal brushed hairline striations
  for (let y = 0; y < height; y++) {
    const streak = Math.sin(y * 2.3) * 6 + ((y * 67) % 13) - 6;
    const alpha = Math.abs(streak) * 0.011;
    cctx.fillStyle = streak > 0 ? `rgba(255,250,242,${alpha})` : `rgba(0,0,0,${alpha * 1.15})`;
    cctx.fillRect(0, y, width, 1);

    const rv = Math.max(55, Math.min(145, Math.round(92 + streak * 2.6)));
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(0, y, width, 1);
  }

  for (let i = 0; i < 1200; i++) {
    const x = (i * 137) % width;
    const y = (i * 83) % height;
    const len = 40 + (i % 180);
    cctx.fillStyle = i % 2 === 0 ? 'rgba(255,252,245,0.032)' : 'rgba(0,0,0,0.045)';
    cctx.fillRect(x, y, len, 1);
  }

  const colorMap = new THREE.CanvasTexture(colCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 8;

  return { colorMap, roughnessMap, bumpMap: roughnessMap };
}

function createSlateDeskTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const col = document.createElement('canvas');
  col.width = size;
  col.height = size;
  const ctx = col.getContext('2d')!;

  const rough = document.createElement('canvas');
  rough.width = size;
  rough.height = size;
  const rctx = rough.getContext('2d')!;

  const grad = ctx.createRadialGradient(size * 0.52, size * 0.45, 60, size * 0.5, size * 0.5, size * 0.65);
  grad.addColorStop(0, '#1e2125');
  grad.addColorStop(0.55, '#16181b');
  grad.addColorStop(1, '#101214');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, size, size);

  // Subtle architectural stone / matte slate texture clouds
  for (let i = 0; i < 240; i++) {
    const x = (i * 313) % size;
    const y = (i * 197) % size;
    const r = 18 + (i % 60);
    const v = 28 + (i % 20);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.06)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const rv = 170 + (i % 65);
    rctx.fillStyle = `rgba(${rv},${rv},${rv},0.1)`;
    rctx.beginPath();
    rctx.arc(x, y, r, 0, Math.PI * 2);
    rctx.fill();
  }

  for (let i = 0; i < 7000; i++) {
    const x = (i * 227) % size;
    const y = (i * 379) % size;
    const shade = 24 + (i % 24);
    ctx.fillStyle = `rgba(${shade},${shade + 1},${shade + 3},0.22)`;
    ctx.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(col);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(rough);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);

  return { map, roughnessMap };
}

function drawTrackedCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  trackingPx: number
): void {
  const chars = Array.from(text);
  if (chars.length <= 1 || trackingPx === 0) {
    ctx.textAlign = 'center';
    ctx.fillText(text, cx, cy);
    return;
  }
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((sum, w) => sum + w, 0) + trackingPx * (chars.length - 1);
  let cursor = cx - totalWidth / 2;
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursor, cy);
    cursor += widths[i] + trackingPx;
  }
}

function paintBrassNameplate(canvas: HTMLCanvasElement): void {
  const width = canvas.width;
  const height = canvas.height;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#c69e5e');
  grad.addColorStop(0.42, '#ebd09a');
  grad.addColorStop(0.68, '#d4b072');
  grad.addColorStop(1, '#a98043');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  for (let y = 0; y < height; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,248,228,0.11)' : 'rgba(55,36,12,0.065)';
    ctx.fillRect(0, y, width, 1);
  }

  // Double etched heritage brass border
  ctx.strokeStyle = 'rgba(38, 22, 8, 0.45)';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(10, 10, width - 20, height - 20);
  ctx.strokeStyle = 'rgba(255, 244, 212, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(16, 16, width - 32, height - 32);

  // Subtle engraved highlight underneath then dark etched heritage serif mark
  ctx.font = '700 62px "Cormorant Garamond", Georgia, serif';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 244, 214, 0.42)';
  drawTrackedCenteredText(ctx, 'AIR LOOP', width / 2, height / 2 + 1, 7);
  ctx.fillStyle = '#1e1409';
  drawTrackedCenteredText(ctx, 'AIR LOOP', width / 2, height / 2 - 1, 7);

  // Micro model designation below main mark
  ctx.font = '600 15px "Barlow Condensed", sans-serif';
  ctx.fillStyle = 'rgba(34, 21, 9, 0.72)';
  drawTrackedCenteredText(ctx, 'ANALOG SPATIAL CONSOLE · MK II', width / 2, height - 26, 3.5);

  const drawScrew = (cx: number) => {
    ctx.beginPath();
    ctx.arc(cx, height / 2, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#6f5023';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - 1.5, height / 2 - 1.5, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = '#eed5a2';
    ctx.fill();
    // Slotted brass screw groove
    ctx.beginPath();
    ctx.moveTo(cx - 7, height / 2 - 4);
    ctx.lineTo(cx + 7, height / 2 + 4);
    ctx.strokeStyle = '#3d280e';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  };
  drawScrew(38);
  drawScrew(width - 38);
}

function createBrassNameplateTexture(): {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 148;
  paintBrassNameplate(canvas);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { canvas, texture: tex };
}

/**
 * High-resolution silkscreen markings flush on the left brushed black aluminum faceplate.
 * Faceplate coordinate system: width = 6.55 units, depth = 5.25 units.
 */
function paintFaceplateSilkscreen(canvas: HTMLCanvasElement): void {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, W, H);

  const px = (localX: number) => ((localX + 3.275) / 6.55) * W;
  const py = (localZ: number) => ((localZ + 2.625) / 5.25) * H;

  const inkPrimary = 'rgba(241, 234, 222, 0.93)';
  const inkSubtle = 'rgba(222, 214, 200, 0.66)';
  const inkBrass = 'rgba(228, 194, 134, 0.9)';

  const drawLabel = (
    text: string,
    localX: number,
    localZ: number,
    size = 34,
    color = inkPrimary,
    tracking = 4.5
  ) => {
    ctx.fillStyle = color;
    ctx.font = `600 ${size}px "Barlow Condensed", "Noto Sans SC", sans-serif`;
    ctx.textBaseline = 'middle';
    drawTrackedCenteredText(ctx, text, px(localX), py(localZ), tracking);
  };

  const drawDialTicks = (
    localX: number,
    localZ: number,
    radiusPx: number,
    tickCount = 11,
    accentTicks = false
  ) => {
    const cx = px(localX);
    const cy = py(localZ);
    const startAngle = (135 * Math.PI) / 180;
    const endAngle = (405 * Math.PI) / 180;

    // Subtle hairline arc connecting dial ticks
    ctx.beginPath();
    ctx.arc(cx, cy, radiusPx + 4, startAngle, endAngle);
    ctx.strokeStyle = 'rgba(232, 225, 213, 0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();

    for (let i = 0; i < tickCount; i++) {
      const t = i / (tickCount - 1);
      const a = startAngle + t * (endAngle - startAngle);
      const isMajor = i === 0 || i === tickCount - 1 || i === Math.floor(tickCount / 2);
      const r0 = radiusPx;
      const r1 = radiusPx + (isMajor ? 22 : 12);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.strokeStyle = accentTicks && isMajor ? inkBrass : inkSubtle;
      ctx.lineWidth = isMajor ? 3.5 : 2.2;
      ctx.stroke();
    }
  };

  // Perimeter etched silkscreen frame with subtle corner registration hairlines
  ctx.strokeStyle = 'rgba(232, 225, 213, 0.16)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(46, 46, W - 92, H - 92);

  // Top Toggle & VU Labels (placed cleanly clear of toggle stems in FRONT perspective)
  drawLabel('POWER', -2.62, -2.26, 29, inkPrimary, 4);
  drawLabel('PLAY', -2.62, -1.04, 25, inkSubtle, 3.5);

  drawLabel('INPUT LEVEL', -1.25, -0.74, 30, inkBrass, 4.5);

  drawLabel('DROP', 0.0, -2.26, 29, inkPrimary, 4);
  drawLabel('BYPASS', 0.0, -1.04, 25, inkSubtle, 3.5);

  drawLabel('OUTPUT LEVEL', 1.25, -0.74, 30, inkBrass, 4.5);

  drawLabel('OVERDUB', 2.62, -2.26, 29, inkPrimary, 4);
  drawLabel('LOOP', 2.62, -1.04, 25, inkSubtle, 3.5);

  // Center Hero FILTER Knob Dial & Labels
  drawDialTicks(0.0, 0.22, 236, 17, true);
  drawLabel('FILTER', 0.0, 1.13, 42, inkPrimary, 6.5);
  drawLabel('FREQUENCY', -0.94, 0.96, 24, inkSubtle, 3);
  drawLabel('CUTOFF', 0.94, 0.96, 24, inkSubtle, 3);

  // Secondary Knobs (RES shifted clear of TEMPO knob silhouette)
  drawDialTicks(-2.52, 0.18, 134, 9);
  drawLabel('RES', -2.52, 0.78, 30, inkPrimary, 4);

  drawDialTicks(-1.46, 0.18, 134, 9);
  drawLabel('REVERB', -1.46, 0.78, 30, inkPrimary, 4);

  drawDialTicks(1.46, 0.18, 134, 9);
  drawLabel('DRIVE', 1.46, 0.78, 30, inkPrimary, 4);

  drawDialTicks(2.52, 0.18, 134, 9);
  drawLabel('MASTER', 2.52, 0.78, 30, inkPrimary, 4);

  drawDialTicks(-2.62, 1.84, 122, 9);
  drawLabel('TEMPO', -2.62, 2.41, 29, inkPrimary, 4);

  // All 6 Loop Tracks Channel Labels placed IN FRONT of buttons (zero occlusion!)
  const padXs = [-1.62, -1.06, -0.5, 0.06, 0.62, 1.18];
  const padLabels = ['1·DRM', '2·BAS', '3·CHD', '4·ARP', '5·PRC', '6·LED'];
  padXs.forEach((x, idx) => {
    drawLabel(padLabels[idx], x, 2.13, 25, inkPrimary, 2);
  });

  ctx.strokeStyle = 'rgba(232, 225, 213, 0.26)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(px(-1.82), py(2.39));
  ctx.lineTo(px(-0.84), py(2.39));
  ctx.moveTo(px(0.4), py(2.39));
  ctx.lineTo(px(1.38), py(2.39));
  ctx.stroke();

  drawLabel('LOOP TRACKS', -0.22, 2.39, 28, inkBrass, 5);
}

function createFaceplateSilkscreenTexture(): {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1640;
  paintFaceplateSilkscreen(canvas);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { canvas, texture: tex };
}

/**
 * Rich multi-softbox photography studio PMREM dome.
 * Gives brushed black anodized aluminum, glossy fluted bakelite knobs, brass toggles,
 * glass VU lenses, and fine bronze strings genuine product-photography specular sweeps.
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#1d2024');

  const panels: {
    pos: [number, number, number];
    size: [number, number];
    color: string;
    intensity: number;
  }[] = [
    // Large overhead studio scrim (creates the iconic soft diagonal sheen on the faceplate & knob tops)
    { pos: [2, 11, 3], size: [22, 14], color: '#fff3e0', intensity: 2.3 },
    // Right-front warm key softbox (lights up bronze strings, walnut bevels, brass toggles)
    { pos: [12, 7, 9], size: [14, 10], color: '#ffe6c2', intensity: 2.8 },
    // Left cool-silver architectural reflector (gives bakelite knob flutes sharp crisp rim edges!)
    { pos: [-13, 6, 4], size: [16, 10], color: '#d4dfee', intensity: 1.7 },
    // Rear-left warm studio lamp bounce (recreates warm studio rack atmosphere behind desk)
    { pos: [-8, 5, -12], size: [14, 8], color: '#f2b870', intensity: 1.65 },
    // Front low bounce strip (prevents front edges of knobs & pads from crushing to black)
    { pos: [0, 3.5, 13], size: [20, 5], color: '#c8c4bc', intensity: 1.15 },
    // Overhead specular highlight strip specifically to catch VU glass & FILTER knob bevel
    { pos: [-2, 12, -4], size: [18, 4], color: '#ffffff', intensity: 2.6 },
  ];

  const tempMeshes: THREE.Mesh[] = [];
  panels.forEach((p) => {
    const geo = new THREE.PlaneGeometry(p.size[0], p.size[1]);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(p.color).multiplyScalar(p.intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
    tempMeshes.push(mesh);
  });

  const envRT = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();

  tempMeshes.forEach((m) => {
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
  });

  return envRT.texture;
}

export function createProceduralMaterials(): ProceduralMaterialSet {
  const walnutTex = createWalnutTextures();
  const brushedMaps = createBrushedAluminumMaps();
  const deskMaps = createSlateDeskTextures();
  const silkscreenBundle = createFaceplateSilkscreenTexture();
  const nameplateBundle = createBrassNameplateTexture();
  const silkscreenTex = silkscreenBundle.texture;
  const nameplateTex = nameplateBundle.texture;

  const walnut = new THREE.MeshPhysicalMaterial({
    map: walnutTex.map,
    roughnessMap: walnutTex.roughnessMap,
    bumpMap: walnutTex.bumpMap,
    bumpScale: 0.02,
    roughness: 0.44,
    metalness: 0.03,
    clearcoat: 0.34,
    clearcoatRoughness: 0.38,
    envMapIntensity: 1.0,
  });

  const walnutChamber = new THREE.MeshPhysicalMaterial({
    map: walnutTex.map,
    roughnessMap: walnutTex.roughnessMap,
    bumpMap: walnutTex.bumpMap,
    bumpScale: 0.022,
    color: new THREE.Color('#7f604b'),
    roughness: 0.52,
    metalness: 0.04,
    clearcoat: 0.22,
    clearcoatRoughness: 0.48,
    envMapIntensity: 0.9,
  });

  const brushedAluminum = new THREE.MeshPhysicalMaterial({
    map: brushedMaps.colorMap,
    roughnessMap: brushedMaps.roughnessMap,
    bumpMap: brushedMaps.bumpMap,
    bumpScale: 0.008,
    color: new THREE.Color('#c8cdd4'),
    metalness: 0.72,
    roughness: 0.34,
    clearcoat: 0.14,
    clearcoatRoughness: 0.42,
    envMapIntensity: 1.45,
  });

  const knobTopAluminum = new THREE.MeshPhysicalMaterial({
    map: brushedMaps.colorMap,
    roughnessMap: brushedMaps.roughnessMap,
    color: new THREE.Color('#7c848e'),
    metalness: 0.88,
    roughness: 0.22,
    clearcoat: 0.2,
    clearcoatRoughness: 0.24,
    envMapIntensity: 1.7,
  });

  const silkscreenMaterial = new THREE.MeshBasicMaterial({
    map: silkscreenTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const deskSlate = new THREE.MeshStandardMaterial({
    map: deskMaps.map,
    roughnessMap: deskMaps.roughnessMap,
    roughness: 0.9,
    metalness: 0.04,
    envMapIntensity: 0.45,
  });

  const brass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d4ad6b'),
    metalness: 0.94,
    roughness: 0.22,
    clearcoat: 0.2,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.65,
  });

  const brassNameplate = new THREE.MeshPhysicalMaterial({
    map: nameplateTex,
    metalness: 0.84,
    roughness: 0.28,
    clearcoat: 0.18,
    clearcoatRoughness: 0.28,
    envMapIntensity: 1.4,
  });

  // Glossy sculpted vintage bakelite with high clearcoat for unmistakable knob flute edges
  const bakelite = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1c1f24'),
    metalness: 0.18,
    roughness: 0.26,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.65,
  });

  const darkChrome = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#3b4048'),
    metalness: 0.9,
    roughness: 0.24,
    envMapIntensity: 1.5,
  });

  const bezelMetal = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#23272d'),
    metalness: 0.62,
    roughness: 0.34,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
    envMapIntensity: 1.35,
  });

  const glassLens = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#fff9ee'),
    transparent: true,
    opacity: 0.16,
    roughness: 0.05,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 1.0,
    envMapIntensity: 2.0,
  });

  const cableRubber = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#191b1e'),
    roughness: 0.72,
    metalness: 0.08,
  });

  return {
    walnut,
    walnutChamber,
    brushedAluminum,
    knobTopAluminum,
    silkscreenMaterial,
    deskSlate,
    brass,
    brassNameplate,
    bakelite,
    darkChrome,
    bezelMetal,
    glassLens,
    cableRubber,
    refreshTypography() {
      paintFaceplateSilkscreen(silkscreenBundle.canvas);
      silkscreenTex.needsUpdate = true;
      paintBrassNameplate(nameplateBundle.canvas);
      nameplateTex.needsUpdate = true;
    },
    dispose() {
      walnutTex.map.dispose();
      walnutTex.roughnessMap.dispose();
      walnutTex.bumpMap.dispose();
      brushedMaps.colorMap.dispose();
      brushedMaps.roughnessMap.dispose();
      deskMaps.map.dispose();
      deskMaps.roughnessMap.dispose();
      silkscreenTex.dispose();
      nameplateTex.dispose();
      walnut.dispose();
      walnutChamber.dispose();
      brushedAluminum.dispose();
      knobTopAluminum.dispose();
      silkscreenMaterial.dispose();
      deskSlate.dispose();
      brass.dispose();
      brassNameplate.dispose();
      bakelite.dispose();
      darkChrome.dispose();
      bezelMetal.dispose();
      glassLens.dispose();
      cableRubber.dispose();
    },
  };
}
