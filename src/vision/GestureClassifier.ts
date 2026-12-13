import { DEFAULT_CALIBRATION, GestureCalibration, HandFrameState } from '../store/types';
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
 * Live-calibratable MediaPipe 21-point hand classifier.
 * Exposes raw pinchRatio & opennessRatio for real-time visual calibration bars in Gesture Lab.
 */
export class GestureClassifier {
  private leftMem: HysteresisHandMemory = this.createMemory();
  private rightMem: HysteresisHandMemory = this.createMemory();

  private createMemory(): HysteresisHandMemory {
    return {
      pinching: false,
      fist: false,
      fistCandidateSince: null,
      xFilter: new OneEuroFilter(
        DEFAULT_CALIBRATION.minCutoff,
        DEFAULT_CALIBRATION.beta,
        1.5
      ),
      yFilter: new OneEuroFilter(
        DEFAULT_CALIBRATION.minCutoff,
        DEFAULT_CALIBRATION.beta,
        1.5
      ),
    };
  }

  reset(): void {
    this.leftMem = this.createMemory();
    this.rightMem = this.createMemory();
  }

  classifyHands(
    landmarksList: LandmarkPoint[][],
    _handednessList: { categoryName?: string }[][],
    nowMs: number,
    cal: GestureCalibration = DEFAULT_CALIBRATION
  ): ClassifiedHandsResult {
    this.leftMem.xFilter.setParams(cal.minCutoff, cal.beta);
    this.leftMem.yFilter.setParams(cal.minCutoff, cal.beta);
    this.rightMem.xFilter.setParams(cal.minCutoff, cal.beta);
    this.rightMem.yFilter.setParams(cal.minCutoff, cal.beta);

    const emptyLeft: HandFrameState = {
      visible: false,
      x: 0.2,
      y: 0.5,
      z: 0,
      pinching: false,
      fist: false,
      openness: 1,
      pinchRatio: 1,
      opennessRatio: 1.85,
    };
    const emptyRight: HandFrameState = {
      visible: false,
      x: 0.8,
      y: 0.5,
      z: 0,
      pinching: false,
      fist: false,
      openness: 1,
      pinchRatio: 1,
      opennessRatio: 1.85,
    };

    if (!landmarksList || landmarksList.length === 0) {
      this.leftMem.fist = false;
      this.leftMem.fistCandidateSince = null;
      this.rightMem.pinching = false;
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
      const mirroredPalmX = 1 - lm[9].x;
      if (mirroredPalmX < cal.singleHandSplitX) {
        leftLandmarks = lm;
      } else {
        rightLandmarks = lm;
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
          this.leftMem.fist = false;
          this.leftMem.fistCandidateSince = null;
          return emptyLeft;
        })();

    const right = rightLandmarks
      ? this.evaluateHand(rightLandmarks, this.rightMem, 'right', nowMs, cal)
      : (() => {
          this.rightMem.pinching = false;
          return emptyRight;
        })();

    return { left, right, leftLandmarks, rightLandmarks };
  }

  private evaluateHand(
    lm: LandmarkPoint[],
    mem: HysteresisHandMemory,
    role: 'left' | 'right',
    nowMs: number,
    cal: GestureCalibration
  ): HandFrameState {
    const wrist = lm[0];
    const thumbTip = lm[4];
    const indexTip = lm[8];
    const middleMcp = lm[9];
    const middleTip = lm[12];
    const ringTip = lm[16];
    const pinkyTip = lm[20];

    const palmScale = Math.max(0.035, dist2D(wrist, middleMcp));

    // 1. Live-calibrated Pinch hysteresis
    const pinchRatio = dist2D(thumbTip, indexTip) / palmScale;
    const pinchExit = cal.pinchEnter + 0.16;
    if (!mem.pinching && pinchRatio < cal.pinchEnter) {
      mem.pinching = true;
    } else if (mem.pinching && pinchRatio > pinchExit) {
      mem.pinching = false;
    }

    // 2. Live-calibrated Fist hysteresis + debounce
    const avgTipDist =
      (dist2D(indexTip, wrist) +
        dist2D(middleTip, wrist) +
        dist2D(ringTip, wrist) +
        dist2D(pinkyTip, wrist)) /
      4;
    const opennessRatio = avgTipDist / palmScale;
    const openness = Math.max(0, Math.min(1, (opennessRatio - 1.0) / 0.9));

    const fistExit = cal.fistEnter + 0.18;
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

    const anchor = role === 'left' ? middleMcp : indexTip;
    const mirroredRawX = 1 - anchor.x;
    const mappedX = remapActiveZone(mirroredRawX, cal.activeMargin);
    const mappedY = remapActiveZone(anchor.y, cal.activeMargin);

    const smoothX = mem.xFilter.filter(mappedX, nowMs);
    const smoothY = mem.yFilter.filter(mappedY, nowMs);

    return {
      visible: true,
      x: smoothX,
      y: smoothY,
      z: anchor.z,
      pinching: mem.pinching,
      fist: mem.fist,
      openness,
      pinchRatio,
      opennessRatio,
    };
  }
}
