import * as Tone from 'tone';

export interface FinishedRecording {
  filename: string;
  url: string;
  durationSec: number;
}

/**
 * Records the live master mix from Tone.js into a downloadable .webm audio file
 * while also returning an object URL for instant in-app playback inside the Vault page.
 */
export class MixRecorder {
  private recorder: Tone.Recorder | null = null;
  private isRecording = false;
  private startTimestamp = 0;

  connectFrom(sourceNode: Tone.ToneAudioNode): void {
    this.dispose();
    this.recorder = new Tone.Recorder();
    sourceNode.connect(this.recorder);
  }

  async start(): Promise<boolean> {
    if (!this.recorder || this.isRecording) return false;
    try {
      await this.recorder.start();
      this.isRecording = true;
      this.startTimestamp = performance.now();
      return true;
    } catch {
      return false;
    }
  }

  async stopAndDownload(): Promise<FinishedRecording | null> {
    if (!this.recorder || !this.isRecording) return null;
    const durationSec = Math.max(1, Math.round((performance.now() - this.startTimestamp) / 1000));
    this.isRecording = false;
    try {
      const blob = await this.recorder.stop();
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
      const filename = `air-loop-mix-${stamp}.webm`;

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      return { filename, url, durationSec };
    } catch {
      return null;
    }
  }

  getElapsedSeconds(): number {
    if (!this.isRecording) return 0;
    return Math.floor((performance.now() - this.startTimestamp) / 1000);
  }

  getIsRecording(): boolean {
    return this.isRecording;
  }

  dispose(): void {
    if (this.recorder) {
      this.recorder.dispose();
      this.recorder = null;
    }
    this.isRecording = false;
  }
}
