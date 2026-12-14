import {
  DEFAULT_CALIBRATION,
  GestureCalibration,
  HandFrameState,
  createEmptyHandState,
} from '../store/types';
import { OneEuroFilter } from './filters';

export interface LandmarkPoint {
  x: number;
  y: number;
  z: number;
}

export interface ClassifiedHandsResult {
  left: HandFrameState;
  right: HandFrameState;
  leftLandmarks: LandmarkPoint[] | null;
  rightLandmarks: LandmarkPoint[] | null;
}

interface HysteresisHandMemory {
  pinching: boolean;
  fist: boolean;
  fistCandidateSince: number | null;
  fingerTaps: [boolean, boolean, boolean, boolean];
  fingerLastTriggerMs: [number, number, number, number];
  stableFingerCount: number;
  fingerCountCandidate: number;
  fingerCountCandidateSince: number | null;
  registerHigh: boolean;
  airPadIndex: number;
  airPlaying: boolean;
  xFilter: OneEuroFilter;
  yFilter: OneEuroFilter;
}

function dist2D(a: LandmarkPoint, b: LandmarkPoint): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function remapActiveZone(raw: number, margin: number): number {
  const safeMargin = Math.max(0.02, Math.min(0.3, margin));
  return Math.max(0, Math.min(1, (raw - safeMargin) / (1 - safeMargin * 2)));
}

/**
 * Rotation-invariant extended finger count (0..5) using wrist-to-tip vs wrist-to-PIP ratios.
 */
function countExtendedFingers(lm: LandmarkPoint[], palmScale: number): number {
  const wrist = lm[0];
  let count = 0;

  // Thumb: compare tip(4) vs IP(3) distance from pinky MCP(17) and index MCP(5)
  const thumbOut =
    dist2D(lm[4], lm[17]) > dist2D(lm[3], lm[17]) * 1.1 &&
    dist2D(lm[4], lm[5]) > palmScale * 0.48;
  if (thumbOut) count++;

  // Index(8/6/5), Middle(12/10/9), Ring(16/14/13), Pinky(20/18/17)
  const fingers: [number, number, number][] = [
    [8, 6, 5],
    [12, 10, 9],
    [16, 14, 13],
    [20, 18, 17],
  ];
  for (let i = 0; i < fingers.length; i++) {
    const [tip, pip, mcp] = fingers[i];
    if (
      dist2D(lm[tip], wrist) > dist2D(lm[pip], wrist) * 1.13 &&
      dist2D(lm[tip], lm[mcp]) > palmScale * 0.4
    ) {
      count++;
    }
  }
  return count;
}

/**
 * Zero-Pinch Dual-Hand Ensemble Classifier:
 * - Left Hand: 1..5 extended fingers = Ensemble layer conductor, Fist (0) = Beat Drop, Height = Air Brightness
 * - Right Hand: Relaxed Open Palm = Air Ribbon / Quantized Auto-Arp (Height = 8 harmonic pads 0..7,
 *   Horizontal = expression density Slow / Flow / Shimmer), Closed Fist = Instant Rest.
 */
export class GestureClassifier {
  private leftMem: HysteresisHandMemory = this.createMemory();
  private rightMem: HysteresisHandMemory = this.createMemory();

  private createMemory(): HysteresisHandMemory {
    return {
      pinching: false,
      fist: false,
      fistCandidateSince: null,
      fingerTaps: [false, false, false, false],
      fingerLastTriggerMs: [0, 0, 0, 0],
      stableFingerCount: 5,
      fingerCountCandidate: 5,
      fingerCountCandidateSince: null,
      registerHigh: false,
      airPadIndex: 2,
      airPlaying: false,
      xFilter: new OneEuroFilter(DEFAULT_CALIBRATION.minCutoff, DEFAULT_CALIBRATION.beta, 1.5),
      yFilter: new OneEuroFilter(DEFAULT_CALIBRATION.minCutoff, DEFAULT_CALIBRATION.beta, 1.5),
    };
  }

  reset(): void {
    this.leftMem = this.createMemory();
    this.rightMem = this.createMemory();
  }

  classifyHands(
    landmarksList: LandmarkPoint[][],
    handednessList: { categoryName?: string; score?: number }[][],
    nowMs: number,
    cal: GestureCalibration = DEFAULT_CALIBRATION
  ): ClassifiedHandsResult {
    this.leftMem.xFilter.setParams(cal.minCutoff, cal.beta);
    this.leftMem.yFilter.setParams(cal.minCutoff, cal.beta);
    this.rightMem.xFilter.setParams(cal.minCutoff, cal.beta);
    this.rightMem.yFilter.setParams(cal.minCutoff, cal.beta);

    const emptyLeft = createEmptyHandState(0.2);
    const emptyRight = createEmptyHandState(0.8);

    if (!landmarksList || landmarksList.length === 0) {
      this.clearLeftTransient();
      this.clearRightTransient();
      return {
        left: emptyLeft,
        right: emptyRight,
        leftLandmarks: null,
        rightLandmarks: null,
      };
    }

    let leftLandmarks: LandmarkPoint[] | null = null;
    let rightLandmarks: LandmarkPoint[] | null = null;

    if (landmarksList.length === 1) {
      const lm = landmarksList[0];
      const hInfo = handednessList?.[0]?.[0];
      const score = hInfo?.score ?? 0;
      const cat = hInfo?.categoryName;

      // In raw un-mirrored webcam frames, MediaPipe labels physical Right hand as "Left"
      // and physical Left hand as "Right". Use true handedness when confident, else screen split.
      if (score >= 0.65 && (cat === 'Left' || cat === 'Right')) {
        if (cat === 'Right') {
          leftLandmarks = lm;
        } else {
          rightLandmarks = lm;
        }
      } else {
        const mirroredPalmX = 1 - lm[9].x;
        if (mirroredPalmX < cal.singleHandSplitX) {
          leftLandmarks = lm;
        } else {
          rightLandmarks = lm;
        }
      }
    } else {
      const firstX = 1 - landmarksList[0][9].x;
      const secondX = 1 - landmarksList[1][9].x;
      if (firstX <= secondX) {
        leftLandmarks = landmarksList[0];
        rightLandmarks = landmarksList[1];
      } else {
        leftLandmarks = landmarksList[1];
        rightLandmarks = landmarksList[0];
      }
    }

    const left = leftLandmarks
      ? this.evaluateHand(leftLandmarks, this.leftMem, 'left', nowMs, cal)
      : (() => {
          this.clearLeftTransient();
          return emptyLeft;
        })();

    const right = rightLandmarks
      ? this.evaluateHand(rightLandmarks, this.rightMem, 'right', nowMs, cal)
      : (() => {
          this.clearRightTransient();
          return emptyRight;
        })();

    return { left, right, leftLandmarks, rightLandmarks };
  }

  private clearLeftTransient(): void {
    this.leftMem.fist = false;
    this.leftMem.fistCandidateSince = null;
    this.leftMem.fingerCountCandidateSince = null;
  }

  private clearRightTransient(): void {
    this.rightMem.pinching = false;
    this.rightMem.fist = false;
    this.rightMem.fistCandidateSince = null;
    this.rightMem.airPlaying = false;
    this.rightMem.fingerTaps = [false, false, false, false];
  }

  private evaluateHand(
    lm: LandmarkPoint[],
    mem: HysteresisHandMemory,
    role: 'left' | 'right',
    nowMs: number,
    cal: GestureCalibration
  ): HandFrameState {
    const wrist = lm[0];
    const indexTip = lm[8];
    const middleMcp = lm[9];
    const middleTip = lm[12];
    const ringTip = lm[16];
    const pinkyTip = lm[20];

    const palmScale = Math.max(0.035, dist2D(wrist, middleMcp));

    // 1. Fist hysteresis + debounce (Left = Beat Drop, Right = Instant Rest)
    const avgTipDist =
      (dist2D(indexTip, wrist) +
        dist2D(middleTip, wrist) +
        dist2D(ringTip, wrist) +
        dist2D(pinkyTip, wrist)) /
      4;
    const opennessRatio = avgTipDist / palmScale;
    const openness = Math.max(0, Math.min(1, (opennessRatio - 1.0) / 0.9));

    const fistExit = cal.fistEnter + 0.16;
    if (!mem.fist) {
      if (opennessRatio < cal.fistEnter) {
        if (mem.fistCandidateSince === null) {
          mem.fistCandidateSince = nowMs;
        } else if (nowMs - mem.fistCandidateSince >= cal.fistHoldMs) {
          mem.fist = true;
        }
      } else {
        mem.fistCandidateSince = null;
      }
    } else if (opennessRatio > fistExit) {
      mem.fist = false;
      mem.fistCandidateSince = null;
    }

    // 2. Extended Finger Count (0..5) with stability debounce (primary control for Left Hand)
    const rawCount = mem.fist ? 0 : countExtendedFingers(lm, palmScale);
    if (rawCount !== mem.fingerCountCandidate) {
      mem.fingerCountCandidate = rawCount;
      mem.fingerCountCandidateSince = nowMs;
    } else if (
      mem.fingerCountCandidateSince !== null &&
      mem.stableFingerCount !== rawCount
    ) {
      const holdTarget = rawCount === 0 ? 40 : 145;
      if (nowMs - mem.fingerCountCandidateSince >= holdTarget) {
        mem.stableFingerCount = rawCount;
      }
    }

    // 3. Palm anchor position & One-Euro smoothing
    const anchor = middleMcp;
    const mirroredRawX = 1 - anchor.x;
    const mappedX = remapActiveZone(mirroredRawX, cal.activeMargin);
    const mappedY = remapActiveZone(anchor.y, cal.activeMargin);

    const smoothX = mem.xFilter.filter(mappedX, nowMs);
    const smoothY = mem.yFilter.filter(mappedY, nowMs);

    // 4. Right-hand Zero-Pinch Air Ribbon (Height -> 8 harmonic pads 0..7 with anti-jitter hysteresis)
    const heightNorm = Math.max(0, Math.min(1, 1 - smoothY));
    const continuousPad = heightNorm * 7.99;
    const prevPad = mem.airPadIndex;
    const padCenter = prevPad + 0.5;
    if (Math.abs(continuousPad - padCenter) > 0.62) {
      mem.airPadIndex = Math.max(0, Math.min(7, Math.floor(continuousPad)));
    }
    mem.registerHigh = mem.airPadIndex >= 4;

    // Horizontal motion across right half (0.35..0.95) smoothly controls arp density 0..1
    const airDensity =
      role === 'right'
        ? Math.max(0, Math.min(1, (smoothX - 0.35) / 0.58))
        : 0.5;

    // Open palm plays smoothly; closing hand to fist rests immediately
    mem.airPlaying = role === 'right' ? !mem.fist && openness > 0.32 : false;

    return {
      visible: true,
      x: smoothX,
      y: smoothY,
      z: anchor.z,
      pinching: mem.airPlaying,
      fist: mem.fist,
      openness,
      pinchRatio: opennessRatio,
      opennessRatio,
      fingerCount: mem.stableFingerCount,
      rawFingerCount: rawCount,
      fingerTaps: [false, false, false, false],
      fingerTapRatios: [1, 1, 1, 1],
      registerHigh: mem.registerHigh,
      airPadIndex: mem.airPadIndex,
      airDensity,
      airPlaying: mem.airPlaying,
    };
  }
}
