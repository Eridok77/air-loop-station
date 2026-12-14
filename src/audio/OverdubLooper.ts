export interface OverdubNote {
  id: number;
  step: number; // 0..63 (4 bars * 16 sixteenth-notes)
  stringIndex: number; // 0..5
  velocity: number;
  batchId: number;
}

const TOTAL_STEPS = 64;

/**
 * 64-step (4-bar) quantized lead overdub looper with batch-level Undo, Clear,
 * and direct Piano-Roll step editing.
 */
export class OverdubLooper {
  private notes: OverdubNote[] = [];
  private nextId = 1;
  private currentBatchId = 1;
  private lastRecordTime = 0;

  recordNote(
    stringIndex: number,
    continuousStep: number,
    velocity: number,
    quantizeEnabled: boolean
  ): OverdubNote {
    const now = performance.now();
    if (now - this.lastRecordTime > 950) {
      this.currentBatchId += 1;
    }
    this.lastRecordTime = now;

    const rawStep = quantizeEnabled
      ? Math.round(continuousStep)
      : Math.floor(continuousStep);
    const step = ((rawStep % TOTAL_STEPS) + TOTAL_STEPS) % TOTAL_STEPS;

    const existingIdx = this.notes.findIndex(
      (n) => n.step === step && n.stringIndex === stringIndex
    );

    const entry: OverdubNote = {
      id: this.nextId++,
      step,
      stringIndex,
      velocity: Math.max(0.25, Math.min(1, velocity)),
      batchId: this.currentBatchId,
    };

    if (existingIdx >= 0) {
      this.notes[existingIdx] = entry;
    } else {
      this.notes.push(entry);
    }

    return entry;
  }

  /**
   * Direct toggle used by the 64-step Piano Roll in PATCH & SEQ page.
   * Returns true if a note was added, false if removed.
   */
  toggleStepNote(step: number, stringIndex: number, velocity = 0.85): boolean {
    const normalizedStep = ((step % TOTAL_STEPS) + TOTAL_STEPS) % TOTAL_STEPS;
    const idx = this.notes.findIndex(
      (n) => n.step === normalizedStep && n.stringIndex === stringIndex
    );

    if (idx >= 0) {
      this.notes.splice(idx, 1);
      return false;
    }

    this.currentBatchId += 1;
    this.notes.push({
      id: this.nextId++,
      step: normalizedStep,
      stringIndex,
      velocity,
      batchId: this.currentBatchId,
    });
    return true;
  }

  getNotesAtStep(step: number): OverdubNote[] {
    const normalized = ((step % TOTAL_STEPS) + TOTAL_STEPS) % TOTAL_STEPS;
    return this.notes.filter((n) => n.step === normalized);
  }

  getAllNotes(): readonly OverdubNote[] {
    return this.notes;
  }

  undo(): boolean {
    if (this.notes.length === 0) return false;
    const latestBatch = this.notes[this.notes.length - 1].batchId;
    this.notes = this.notes.filter((n) => n.batchId !== latestBatch);
    return true;
  }

  clear(): void {
    this.notes = [];
  }

  loadPresetNotes(items: { step: number; stringIndex: number; velocity: number }[]): void {
    this.notes = [];
    this.currentBatchId += 1;
    items.forEach((item) => {
      this.notes.push({
        id: this.nextId++,
        step: ((item.step % TOTAL_STEPS) + TOTAL_STEPS) % TOTAL_STEPS,
        stringIndex: Math.max(0, Math.min(7, item.stringIndex)),
        velocity: Math.max(0.25, Math.min(1, item.velocity)),
        batchId: this.currentBatchId,
      });
    });
  }

  getCount(): number {
    return this.notes.length;
  }

  canUndo(): boolean {
    return this.notes.length > 0;
  }
}
