import * as Tone from 'tone';

export interface ExternalDeckCallbacks {
  onTimeUpdate: (currentSec: number, durationSec: number) => void;
  onPlayStateChange: (isPlaying: boolean) => void;
}

/**
 * External Pop Music Deck: decodes & streams user-imported MP3/WAV/M4A/OGG tracks
 * directly through Tone.js's analog BeatDrop -> MasterFilter -> Drive -> Reverb -> VU Meters bus.
 */
export class ExternalTrackDeck {
  private audioEl: HTMLAudioElement;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private gainNode: Tone.Gain | null = null;
  private objectUrl: string | null = null;
  private connected = false;

  constructor(private callbacks: ExternalDeckCallbacks) {
    this.audioEl = document.createElement('audio');
    this.audioEl.crossOrigin = 'anonymous';
    this.audioEl.loop = true;
    this.audioEl.preload = 'auto';

    this.audioEl.addEventListener('timeupdate', () => {
      const dur = Number.isFinite(this.audioEl.duration) ? this.audioEl.duration : 0;
      this.callbacks.onTimeUpdate(this.audioEl.currentTime || 0, dur);
    });
    this.audioEl.addEventListener('loadedmetadata', () => {
      const dur = Number.isFinite(this.audioEl.duration) ? this.audioEl.duration : 0;
      this.callbacks.onTimeUpdate(this.audioEl.currentTime || 0, dur);
    });
    this.audioEl.addEventListener('play', () => this.callbacks.onPlayStateChange(true));
    this.audioEl.addEventListener('pause', () => this.callbacks.onPlayStateChange(false));
  }

  connectToBus(destinationNode: Tone.ToneAudioNode): void {
    if (this.connected) return;
    const rawCtx = Tone.getContext().rawContext as AudioContext;
    this.sourceNode = rawCtx.createMediaElementSource(this.audioEl);
    this.gainNode = new Tone.Gain(0.85);
    this.sourceNode.connect(this.gainNode.input as unknown as AudioNode);
    this.gainNode.connect(destinationNode);
    this.connected = true;
  }

  async loadFile(file: File): Promise<string> {
    this.revokeObjectUrl();
    this.objectUrl = URL.createObjectURL(file);
    this.audioEl.src = this.objectUrl;
    this.audioEl.load();
    await this.audioEl.play().catch(() => {});
    return file.name.replace(/\.[^/.]+$/, '');
  }

  async play(): Promise<void> {
    if (!this.audioEl.src) return;
    await this.audioEl.play().catch(() => {});
  }

  pause(): void {
    this.audioEl.pause();
  }

  seek(seconds: number): void {
    if (!Number.isFinite(this.audioEl.duration) || this.audioEl.duration <= 0) return;
    this.audioEl.currentTime = Math.max(0, Math.min(this.audioEl.duration, seconds));
  }

  setVolume(norm: number): void {
    const v = Math.max(0, Math.min(1, norm));
    if (this.gainNode) {
      this.gainNode.gain.rampTo(v, 0.04);
    }
  }

  unload(): void {
    this.audioEl.pause();
    this.audioEl.removeAttribute('src');
    this.audioEl.load();
    this.revokeObjectUrl();
    this.callbacks.onPlayStateChange(false);
    this.callbacks.onTimeUpdate(0, 0);
  }

  private revokeObjectUrl(): void {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
  }

  dispose(): void {
    this.unload();
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // ignore
      }
      this.sourceNode = null;
    }
    if (this.gainNode) {
      this.gainNode.dispose();
      this.gainNode = null;
    }
    this.connected = false;
  }
}
