import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import {
  DEFAULT_CALIBRATION,
  GestureCalibration,
  HandFrameState,
  createEmptyHandState,
} from '../store/types';
import { GestureClassifier, LandmarkPoint } from './GestureClassifier';

export interface HandTrackerCallbacks {
  onHandsUpdated: (left: HandFrameState, right: HandFrameState, fps: number) => void;
  onStatusChange: (
    status: 'loading' | 'active' | 'off' | 'denied' | 'unsupported',
    error?: string
  ) => void;
  getCalibration: () => GestureCalibration;
}

const LOCAL_WASM_DIR = './mediapipe/wasm';
const LOCAL_MODEL_URL = './mediapipe/hand_landmarker.task';
const FALLBACK_WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const FALLBACK_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const HAND_BONES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

/**
 * Low-latency MediaPipe HandLandmarker tracker supporting dual simultaneous video/canvas sinks
 * (the corner PiP monitor + the full-size Gesture Lab calibration monitor) without restarting the webcam.
 */
export class HandTracker {
  private landmarker: HandLandmarker | null = null;
  private stream: MediaStream | null = null;

  private pipVideo: HTMLVideoElement | null = null;
  private pipCanvas: HTMLCanvasElement | null = null;
  private labVideo: HTMLVideoElement | null = null;
  private labCanvas: HTMLCanvasElement | null = null;

  private rafId: number | null = null;
  private lastInferMs = 0;
  private lastVideoTime = -1;
  private fpsEma = 0;
  private running = false;
  private classifier = new GestureClassifier();

  constructor(private callbacks: HandTrackerCallbacks) {}

  attachElements(video: HTMLVideoElement | null, overlayCanvas: HTMLCanvasElement | null): void {
    this.pipVideo = video;
    this.pipCanvas = overlayCanvas;
    this.bindStreamToVideo(this.pipVideo);
  }

  attachLabElements(video: HTMLVideoElement | null, overlayCanvas: HTMLCanvasElement | null): void {
    this.labVideo = video;
    this.labCanvas = overlayCanvas;
    this.bindStreamToVideo(this.labVideo);
  }

  private bindStreamToVideo(el: HTMLVideoElement | null): void {
    if (!el) return;
    if (this.stream) {
      if (el.srcObject !== this.stream) {
        el.srcObject = this.stream;
      }
      void el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }

  async start(): Promise<boolean> {
    if (this.running) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.callbacks.onStatusChange(
        'unsupported',
        '当前浏览器环境不支持摄像头（请使用 HTTPS 或 localhost）'
      );
      return false;
    }

    this.callbacks.onStatusChange('loading');

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 360 },
          frameRate: { ideal: 30, max: 60 },
          facingMode: 'user',
        },
        audio: false,
      });
    } catch {
      this.callbacks.onStatusChange(
        'denied',
        '未获得摄像头权限，已保持鼠标 / 触控双模完整可用'
      );
      return false;
    }

    try {
      if (!this.landmarker) {
        this.landmarker = await this.initLandmarkerWithFallback();
      }
    } catch {
      this.stopStreamOnly();
      this.callbacks.onStatusChange(
        'unsupported',
        '手势模型加载失败（请检查网络连接），鼠标 / 触控模式可继续使用'
      );
      return false;
    }

    this.bindStreamToVideo(this.pipVideo);
    this.bindStreamToVideo(this.labVideo);

    this.classifier.reset();
    this.running = true;
    this.lastInferMs = 0;
    this.lastVideoTime = -1;
    this.fpsEma = 0;
    this.callbacks.onStatusChange('active');
    this.tick();
    return true;
  }

  private async initLandmarkerWithFallback(): Promise<HandLandmarker> {
    const attempts: { wasm: string; model: string; delegate: 'GPU' | 'CPU' }[] = [
      { wasm: LOCAL_WASM_DIR, model: LOCAL_MODEL_URL, delegate: 'GPU' },
      { wasm: LOCAL_WASM_DIR, model: LOCAL_MODEL_URL, delegate: 'CPU' },
      { wasm: FALLBACK_WASM_CDN, model: FALLBACK_MODEL_URL, delegate: 'GPU' },
      { wasm: FALLBACK_WASM_CDN, model: FALLBACK_MODEL_URL, delegate: 'CPU' },
    ];

    let lastErr: unknown = null;
    for (const cfg of attempts) {
      try {
        const vision = await FilesetResolver.forVisionTasks(cfg.wasm);
        return await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: cfg.model,
            delegate: cfg.delegate,
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.38,
          minHandPresenceConfidence: 0.35,
          minTrackingConfidence: 0.35,
        });
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr ?? new Error('HandLandmarker initialization failed');
  }

  private tick = (): void => {
    if (!this.running) return;
    this.rafId = window.requestAnimationFrame(this.tick);

    const now = performance.now();
    if (now - this.lastInferMs < 16) return;

    const video = this.pipVideo?.readyState && this.pipVideo.readyState >= 2
      ? this.pipVideo
      : this.labVideo;

    if (
      !video ||
      !this.landmarker ||
      video.readyState < 2 ||
      video.currentTime === this.lastVideoTime
    ) {
      return;
    }

    const dtMs = this.lastInferMs > 0 ? now - this.lastInferMs : 33;
    const instFps = 1000 / Math.max(10, dtMs);
    this.fpsEma = this.fpsEma === 0 ? instFps : this.fpsEma * 0.85 + instFps * 0.15;

    this.lastInferMs = now;
    this.lastVideoTime = video.currentTime;

    const cal = this.callbacks.getCalibration() ?? DEFAULT_CALIBRATION;
    const result = this.landmarker.detectForVideo(video, now);
    const landmarks = (result.landmarks ?? []) as LandmarkPoint[][];
    const handedness = result.handednesses ?? [];

    const classified = this.classifier.classifyHands(landmarks, handedness, now, cal);
    this.callbacks.onHandsUpdated(classified.left, classified.right, Math.round(this.fpsEma));

    this.drawOverlay(
      this.pipCanvas,
      classified.left,
      classified.right,
      classified.leftLandmarks,
      classified.rightLandmarks,
      cal,
      false
    );
    this.drawOverlay(
      this.labCanvas,
      classified.left,
      classified.right,
      classified.leftLandmarks,
      classified.rightLandmarks,
      cal,
      true
    );
  };

  private drawOverlay(
    canvas: HTMLCanvasElement | null,
    left: HandFrameState,
    right: HandFrameState,
    leftLm: LandmarkPoint[] | null,
    rightLm: LandmarkPoint[] | null,
    cal: GestureCalibration,
    detailed: boolean
  ): void {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Live adjustable active-zone rectangle
    const m = cal.activeMargin;
    ctx.save();
    ctx.strokeStyle = detailed ? 'rgba(240, 165, 69, 0.34)' : 'rgba(232, 225, 213, 0.18)';
    ctx.lineWidth = detailed ? 1.4 : 1;
    ctx.setLineDash([4, 5]);
    ctx.strokeRect(w * m, h * m, w * (1 - m * 2), h * (1 - m * 2));

    if (detailed) {
      // Single-hand left/right split guide line
      const splitX = w * cal.singleHandSplitX;
      ctx.beginPath();
      ctx.moveTo(splitX, h * m);
      ctx.lineTo(splitX, h * (1 - m));
      ctx.strokeStyle = 'rgba(232, 225, 213, 0.25)';
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(232, 225, 213, 0.58)';
      ctx.font = '600 11px "Barlow Condensed", "Noto Sans SC", sans-serif';
      ctx.fillText('L · 1–5 指指挥乐队 / 握拳 DROP', w * m + 6, h * m + 14);
      ctx.fillText('R · 张掌上下选音 / 左右控疏密 / 握拳休止', splitX + 8, h * m + 14);

      // Subtle 8-band pitch ribbon ticks on right edge of active zone
      const zoneTop = h * m;
      const zoneH = h * (1 - m * 2);
      const bandH = zoneH / 8;
      const rightEdge = w * (1 - m);
      for (let b = 0; b < 8; b++) {
        const y = zoneTop + b * bandH;
        const padIdx = 7 - b;
        const isHot = right.visible && right.airPlaying && right.airPadIndex === padIdx;
        ctx.fillStyle = isHot ? 'rgba(235, 166, 74, 0.42)' : 'rgba(232, 225, 213, 0.08)';
        ctx.fillRect(rightEdge - 18, y + 1, 16, bandH - 2);
      }
    }
    ctx.restore();

    const drawHand = (
      hand: HandFrameState,
      lm: LandmarkPoint[] | null,
      tag: 'L' | 'R'
    ) => {
      if (!hand.visible || !lm) return;

      const isDrop = tag === 'L' && hand.fist;
      const isPinch = tag === 'R' && hand.pinching;
      const strokeColor = isDrop
        ? 'rgba(214, 69, 58, 0.9)'
        : isPinch
        ? 'rgba(255, 220, 152, 0.96)'
        : 'rgba(240, 165, 69, 0.72)';

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = detailed ? 1.9 : 1.25;
      ctx.beginPath();
      for (let i = 0; i < HAND_BONES.length; i++) {
        const [a, b] = HAND_BONES[i];
        ctx.moveTo((1 - lm[a].x) * w, lm[a].y * h);
        ctx.lineTo((1 - lm[b].x) * w, lm[b].y * h);
      }
      ctx.stroke();

      if (detailed) {
        // Draw crisp joint nodes; highlight thumb + 4 fingertips on right hand
        for (let i = 0; i < lm.length; i++) {
          const isTapTip =
            tag === 'R' &&
            ((i === 8 && hand.fingerTaps[0]) ||
              (i === 12 && hand.fingerTaps[1]) ||
              (i === 16 && hand.fingerTaps[2]) ||
              (i === 20 && hand.fingerTaps[3]));
          ctx.fillStyle = isTapTip ? '#fff6d8' : '#ffd28a';
          ctx.beginPath();
          ctx.arc(
            (1 - lm[i].x) * w,
            lm[i].y * h,
            isTapTip ? 5.2 : i === 4 || i === 8 || i === 12 || i === 16 || i === 20 ? 3.2 : 1.8,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }

      const pt = lm[9];
      const cx = (1 - pt.x) * w;
      const cy = pt.y * h;

      ctx.beginPath();
      ctx.arc(cx, cy, isDrop || isPinch ? (detailed ? 10 : 6) : detailed ? 12 : 7.5, 0, Math.PI * 2);
      ctx.strokeStyle = isDrop ? '#ff7c70' : '#ffd28a';
      ctx.lineWidth = detailed ? 2.1 : 1.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, detailed ? 3.5 : 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#fff0cb';
      ctx.fill();

      ctx.fillStyle = isDrop ? '#ff8b80' : '#ffd28a';
      ctx.font = `600 ${detailed ? 13 : 11}px "Barlow Condensed", sans-serif`;
      const badgeText =
        tag === 'L'
          ? isDrop
            ? 'L · DROP'
            : `L · ${hand.fingerCount}F`
          : hand.airPlaying
          ? `R · PAD 0${hand.airPadIndex + 1}`
          : detailed
          ? 'R · REST'
          : 'R';
      ctx.fillText(badgeText, cx + 11, cy - 6);
    };

    drawHand(left, leftLm, 'L');
    drawHand(right, rightLm, 'R');
  }

  private stopStreamOnly(): void {
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.pipVideo) this.pipVideo.srcObject = null;
    if (this.labVideo) this.labVideo.srcObject = null;
  }

  stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.stopStreamOnly();
    this.classifier.reset();

    [this.pipCanvas, this.labCanvas].forEach((c) => {
      c?.getContext('2d')?.clearRect(0, 0, c.width, c.height);
    });

    const empty = createEmptyHandState(0.5);
    this.callbacks.onHandsUpdated(empty, empty, 0);
    this.callbacks.onStatusChange('off');
  }

  dispose(): void {
    this.stop();
    if (this.landmarker) {
      this.landmarker.close();
      this.landmarker = null;
    }
  }
}
