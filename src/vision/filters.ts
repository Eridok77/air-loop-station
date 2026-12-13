/**
 * Snappy One Euro Filter tuned for responsive air-gesture strumming & knob control:
 * eliminates stationary micro-jitter while keeping fast hand swings immediate.
 */
export class OneEuroFilter {
  private prevValue: number | null = null;
  private prevDeriv = 0;
  private prevTimeSec: number | null = null;

  constructor(
    private minCutoff = 3.4,
    private beta = 0.42,
    private dCutoff = 1.5
  ) {}

  setParams(minCutoff: number, beta: number): void {
    this.minCutoff = minCutoff;
    this.beta = beta;
  }

  private alpha(cutoff: number, dt: number): number {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }

  filter(value: number, timestampMs: number): number {
    const tSec = timestampMs / 1000;
    if (this.prevValue === null || this.prevTimeSec === null) {
      this.prevValue = value;
      this.prevTimeSec = tSec;
      this.prevDeriv = 0;
      return value;
    }

    const dt = Math.max(0.004, tSec - this.prevTimeSec);
    this.prevTimeSec = tSec;

    const rawDeriv = (value - this.prevValue) / dt;
    const edAlpha = this.alpha(this.dCutoff, dt);
    const smoothedDeriv = this.prevDeriv + edAlpha * (rawDeriv - this.prevDeriv);
    this.prevDeriv = smoothedDeriv;

    const adaptiveCutoff = this.minCutoff + this.beta * Math.abs(smoothedDeriv);
    const xAlpha = this.alpha(adaptiveCutoff, dt);
    const filtered = this.prevValue + xAlpha * (value - this.prevValue);
    this.prevValue = filtered;
    return filtered;
  }

  reset(): void {
    this.prevValue = null;
    this.prevDeriv = 0;
    this.prevTimeSec = null;
  }
}

export class EmaFilter {
  private value: number | null = null;

  constructor(private alpha = 0.35) {}

  next(input: number): number {
    if (this.value === null) {
      this.value = input;
      return input;
    }
    this.value += (input - this.value) * this.alpha;
    return this.value;
  }

  reset(): void {
    this.value = null;
  }
}
