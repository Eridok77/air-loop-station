import * as Tone from 'tone';
import {
  DrumRowId,
  FxState,
  GenreId,
  PatternIndex,
  RealtimeTelemetry,
  SynthPatchState,
  WorkstationState,
} from '../store/types';
import { DrumStep, GENRE_PRESETS } from './presets';
import { SCALES } from './scales';
import { OverdubLooper, OverdubNote } from './OverdubLooper';
import { FinishedRecording, MixRecorder } from './MixRecorder';
import { ExternalTrackDeck } from './ExternalTrackDeck';

export interface AudioEngineCallbacks {
  onStepChange: (stepIndex: number, beatIndex: number) => void;
  onOverdubPluckVisual: (stringIndex: number, velocity: number) => void;
  onOverdubMetaChange: (count: number, canUndo: boolean) => void;
  onExternalTrackTime: (currentSec: number, durationSec: number) => void;
  onExternalTrackPlayState: (isPlaying: boolean) => void;
}

const TOTAL_STEPS = 64;

const DEFAULT_ROW_VELOCITY: Record<DrumRowId, number> = {
  kick: 0.94,
  snare: 0.88,
  hat: 0.44,
  openHat: 0.48,
};

/**
 * Pure TypeScript real-time synthesis & 4-bar quantized loop workstation engine.
 * Supports live 16-step drum matrix editing, 64-step lead overdubbing, custom synth patches,
 * real-time waveform oscilloscope tapping, and .webm mix export.
 */
export class AudioEngine {
  private initialized = false;
  private isPlaying = false;
  private currentStep = 0;
  private lastStepTime = 0;
  private stepEventId: number | null = null;

  // Voices
  private kick!: Tone.MembraneSynth;
  private snare!: Tone.NoiseSynth;
  private snareBody!: Tone.MembraneSynth;
  private hat!: Tone.MetalSynth;
  private openHat!: Tone.MetalSynth;
  private bassSynth!: Tone.MonoSynth;
  private chordSynth!: Tone.PolySynth<Tone.Synth>;
  private leadSynth!: Tone.PolySynth<Tone.Synth>;
  private leadDelay!: Tone.FeedbackDelay;

  // Mixing & FX Chain
  private backingBus!: Tone.Gain;
  private beatDropGain!: Tone.Gain;
  private leadBus!: Tone.Gain;
  private inputMeter!: Tone.Meter;
  private masterFilter!: Tone.Filter;
  private driveFx!: Tone.Distortion;
  private reverbFx!: Tone.Reverb;
  private limiter!: Tone.Limiter;
  private masterGain!: Tone.Gain;
  private outputMeter!: Tone.Meter;
  private waveformAnalyzer!: Tone.Waveform;

  private looper = new OverdubLooper();
  private recorder = new MixRecorder();
  private externalDeck: ExternalTrackDeck;
  private getState: () => WorkstationState;
  private callbacks: AudioEngineCallbacks;
  private lastVoiceTime = new Map<string, number>();

  // Editable per-(genre:pattern) 16-step drum grids cloned lazily from GENRE_PRESETS
  private customDrumGrids = new Map<string, (DrumStep | null)[]>();

  constructor(getState: () => WorkstationState, callbacks: AudioEngineCallbacks) {
    this.getState = getState;
    this.callbacks = callbacks;
    this.externalDeck = new ExternalTrackDeck({
      onTimeUpdate: (cur, dur) => this.callbacks.onExternalTrackTime(cur, dur),
      onPlayStateChange: (playing) => this.callbacks.onExternalTrackPlayState(playing),
    });
  }

  private safeTime(voiceKey: string, requestedTime?: number, minGapSec = 0.002): number {
    const base = requestedTime ?? Tone.now();
    const prev = this.lastVoiceTime.get(voiceKey) ?? -1;
    const next = base > prev + minGapSec ? base : prev + minGapSec;
    this.lastVoiceTime.set(voiceKey, next);
    return next;
  }

  private gridKey(genre: GenreId, pattern: PatternIndex): string {
    return `${genre}:${pattern}`;
  }

  getDrumGrid(genre: GenreId, pattern: PatternIndex): (DrumStep | null)[] {
    const key = this.gridKey(genre, pattern);
    let grid = this.customDrumGrids.get(key);
    if (!grid) {
      const base = GENRE_PRESETS[genre].drumPatterns[pattern];
      grid = base.map((cell) => (cell ? { ...cell } : null));
      this.customDrumGrids.set(key, grid);
    }
    return grid;
  }

  toggleDrumStep(genre: GenreId, pattern: PatternIndex, step16: number, row: DrumRowId): boolean {
    const grid = this.getDrumGrid(genre, pattern);
    const idx = ((step16 % 16) + 16) % 16;
    const cell = grid[idx] ? { ...grid[idx]! } : {};
    const wasOn = Boolean(cell[row]);
    if (wasOn) {
      delete cell[row];
    } else {
      cell[row] = DEFAULT_ROW_VELOCITY[row];
    }
    grid[idx] = Object.keys(cell).length > 0 ? cell : null;
    return !wasOn;
  }

  resetDrumGrid(genre: GenreId, pattern: PatternIndex): void {
    this.customDrumGrids.delete(this.gridKey(genre, pattern));
  }

  clearDrumGrid(genre: GenreId, pattern: PatternIndex): void {
    this.customDrumGrids.set(
      this.gridKey(genre, pattern),
      Array.from({ length: 16 }, () => null)
    );
  }

  async ensureStarted(): Promise<void> {
    await Tone.start();
    if (!this.initialized) {
      this.setupGraph();
      const s = this.getState();
      this.applyGenreTimbres(s.genre);
      this.applyPatch(s.patch);
      this.applyFx(s.fx, true);
      this.setBpm(s.bpm);
      this.scheduleMasterLoop();
      this.initialized = true;
    }
  }

  private setupGraph(): void {
    this.backingBus = new Tone.Gain(0.95);
    this.beatDropGain = new Tone.Gain(1);
    this.leadBus = new Tone.Gain(0.92);

    this.inputMeter = new Tone.Meter({ smoothing: 0.72 });
    this.outputMeter = new Tone.Meter({ smoothing: 0.78 });
    this.waveformAnalyzer = new Tone.Waveform(128);

    this.masterFilter = new Tone.Filter({
      type: 'lowpass',
      frequency: 6500,
      Q: 2.2,
      rolloff: -24,
    });

    this.driveFx = new Tone.Distortion({
      distortion: 0.14,
      wet: 0.25,
      oversample: '2x',
    });

    this.reverbFx = new Tone.Reverb({
      decay: 2.6,
      preDelay: 0.02,
      wet: 0.3,
    });

    this.limiter = new Tone.Limiter(-1.5);
    this.masterGain = new Tone.Gain(0.82);

    this.backingBus.connect(this.beatDropGain);
    this.beatDropGain.connect(this.masterFilter);
    this.backingBus.connect(this.inputMeter);

    // Connect External Pop Song Deck right into backingBus so Left-Hand Filter/Drop & VU meters work on ANY pop song!
    this.externalDeck.connectToBus(this.backingBus);

    this.leadBus.connect(this.inputMeter);
    this.leadBus.connect(this.masterFilter);

    this.masterFilter.chain(
      this.driveFx,
      this.reverbFx,
      this.limiter,
      this.masterGain,
      Tone.getDestination()
    );
    this.masterGain.connect(this.outputMeter);
    this.masterGain.connect(this.waveformAnalyzer);
    this.recorder.connectFrom(this.masterGain);

    this.kick = new Tone.MembraneSynth({
      pitchDecay: 0.045,
      octaves: 6.5,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.004, decay: 0.34, sustain: 0.02, release: 0.4 },
      volume: -3,
    }).connect(this.backingBus);

    this.snare = new Tone.NoiseSynth({
      noise: { type: 'pink' },
      envelope: { attack: 0.002, decay: 0.19, sustain: 0 },
      volume: -9,
    }).connect(this.backingBus);

    this.snareBody = new Tone.MembraneSynth({
      pitchDecay: 0.02,
      octaves: 2.4,
      envelope: { attack: 0.002, decay: 0.12, sustain: 0, release: 0.08 },
      volume: -11,
    }).connect(this.backingBus);

    this.hat = new Tone.MetalSynth({
      envelope: { attack: 0.001, decay: 0.055, release: 0.015 },
      harmonicity: 5.1,
      modulationIndex: 28,
      resonance: 3800,
      octaves: 1.3,
      volume: -19,
    }).connect(this.backingBus);

    this.openHat = new Tone.MetalSynth({
      envelope: { attack: 0.002, decay: 0.24, release: 0.08 },
      harmonicity: 5.4,
      modulationIndex: 30,
      resonance: 4200,
      octaves: 1.5,
      volume: -20,
    }).connect(this.backingBus);

    this.bassSynth = new Tone.MonoSynth({
      oscillator: { type: 'sawtooth' },
      filter: { Q: 2.2, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.01, decay: 0.22, sustain: 0.55, release: 0.28 },
      filterEnvelope: {
        attack: 0.012,
        decay: 0.22,
        sustain: 0.3,
        release: 0.3,
        baseFrequency: 110,
        octaves: 2.8,
      },
      volume: -7,
    }).connect(this.backingBus);

    this.chordSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sawtooth' },
      envelope: { attack: 0.035, decay: 0.35, sustain: 0.48, release: 0.85 },
      volume: -13,
    });
    const chordWarmFilter = new Tone.Filter(2200, 'lowpass', -12);
    this.chordSynth.connect(chordWarmFilter);
    chordWarmFilter.connect(this.backingBus);

    this.leadSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.005, decay: 0.48, sustain: 0.12, release: 1.15 },
      volume: -5,
    });
    this.leadDelay = new Tone.FeedbackDelay({
      delayTime: '8n.',
      feedback: 0.24,
      wet: 0.22,
    });
    this.leadSynth.connect(this.leadDelay);
    this.leadDelay.connect(this.leadBus);
  }

  private scheduleMasterLoop(): void {
    const transport = Tone.getTransport();
    if (this.stepEventId !== null) {
      transport.clear(this.stepEventId);
    }

    this.stepEventId = transport.scheduleRepeat((time) => {
      const state = this.getState();
      const preset = GENRE_PRESETS[state.genre];
      const step = this.currentStep;
      this.lastStepTime = Tone.now();

      // 1. Drums (editable 16-step bar repeating across 4 bars)
      if (state.tracks.drums.active) {
        const barStep = step % 16;
        const drumGrid = this.getDrumGrid(state.genre, state.tracks.drums.pattern);
        const hit = drumGrid[barStep];
        if (hit) {
          if (hit.kick) {
            this.kick.triggerAttackRelease('C1', '8n', this.safeTime('kick', time), hit.kick);
          }
          if (hit.snare) {
            this.snare.triggerAttackRelease('16n', this.safeTime('snare', time), hit.snare);
            this.snareBody.triggerAttackRelease(
              'D2',
              '16n',
              this.safeTime('snareBody', time),
              hit.snare * 0.75
            );
          }
          if (hit.hat) {
            this.hat.triggerAttackRelease('32n', this.safeTime('hat', time), hit.hat);
          }
          if (hit.openHat) {
            this.openHat.triggerAttackRelease('8n', this.safeTime('openHat', time), hit.openHat);
          }
        }
        if (step === 62) {
          this.snare.triggerAttackRelease('32n', this.safeTime('snare', time), 0.35);
        } else if (step === 63) {
          this.snare.triggerAttackRelease('16n', this.safeTime('snare', time), 0.55);
        }
      }

      // 2. Bass (64-step 4-bar cycle)
      if (state.tracks.bass.active) {
        const bassPattern = preset.bassPatterns[state.tracks.bass.pattern];
        for (let i = 0; i < bassPattern.length; i++) {
          const ev = bassPattern[i];
          if (ev.step === step) {
            this.bassSynth.triggerAttackRelease(
              ev.note,
              ev.duration,
              this.safeTime('bass', time),
              ev.velocity
            );
          }
        }
      }

      // 3. Chords (64-step 4-bar cycle)
      if (state.tracks.chords.active) {
        const chordPattern = preset.chordPatterns[state.tracks.chords.pattern];
        for (let i = 0; i < chordPattern.length; i++) {
          const ev = chordPattern[i];
          if (ev.step === step) {
            this.chordSynth.triggerAttackRelease(
              ev.notes,
              ev.duration,
              this.safeTime('chords', time),
              ev.velocity
            );
          }
        }
      }

      // 4. Recorded Overdub Lead Strings (64-step cycle)
      if (state.tracks.lead.active) {
        const recorded = this.looper.getNotesAtStep(step);
        const scaleNotes = SCALES[state.scale].stringNotes;
        for (let i = 0; i < recorded.length; i++) {
          const noteEv = recorded[i];
          const noteName = scaleNotes[noteEv.stringIndex] ?? 'C4';
          const triggerAt = this.safeTime(`lead_${noteName}`, time + i * 0.004, 0.004);
          this.leadSynth.triggerAttackRelease(noteName, '4n', triggerAt, noteEv.velocity * 0.85);
          Tone.getDraw().schedule(() => {
            this.callbacks.onOverdubPluckVisual(noteEv.stringIndex, noteEv.velocity * 0.8);
          }, time);
        }
      }

      // Sync step & beat index cleanly to UI (needed for live 16-step & 64-step playhead)
      const beatIndex = Math.floor(step / 4);
      Tone.getDraw().schedule(() => {
        this.callbacks.onStepChange(step, beatIndex);
      }, time);

      this.currentStep = (step + 1) % TOTAL_STEPS;
    }, '16n');
  }

  startPlayback(): void {
    if (!this.initialized || this.isPlaying) return;
    this.currentStep = 0;
    Tone.getTransport().start('+0.02');
    this.isPlaying = true;
  }

  stopPlayback(): void {
    if (!this.initialized || !this.isPlaying) return;
    Tone.getTransport().pause();
    this.isPlaying = false;
  }

  applyGenreTimbres(genre: GenreId): void {
    if (!this.initialized) return;
    const preset = GENRE_PRESETS[genre];
    Tone.getTransport().swing = preset.swing;
    Tone.getTransport().swingSubdivision = '16n';

    this.leadSynth.set({
      oscillator: { type: preset.leadOscType },
      envelope: {
        attack: 0.005,
        decay: preset.leadDecay,
        sustain: 0.14,
        release: preset.leadRelease,
      },
    });

    this.bassSynth.set({
      oscillator: { type: preset.bassOscType },
    });

    this.chordSynth.set({
      oscillator: { type: preset.chordOscType },
    });

    this.reverbFx.decay = preset.reverbDecay;
  }

  applyPatch(partial: Partial<SynthPatchState>): void {
    if (!this.initialized) return;

    if (partial.swing !== undefined) {
      Tone.getTransport().swing = Math.max(0, Math.min(0.35, partial.swing));
      Tone.getTransport().swingSubdivision = '16n';
    }

    if (partial.delayWet !== undefined) {
      this.leadDelay.wet.rampTo(Math.max(0, Math.min(0.65, partial.delayWet)), 0.04);
    }

    const oscUpdate = partial.leadOscType ? { type: partial.leadOscType } : undefined;
    const envUpdate: Partial<{ attack: number; decay: number; release: number }> = {};
    if (partial.leadAttack !== undefined) envUpdate.attack = partial.leadAttack;
    if (partial.leadDecay !== undefined) envUpdate.decay = partial.leadDecay;
    if (partial.leadRelease !== undefined) envUpdate.release = partial.leadRelease;

    if (oscUpdate || Object.keys(envUpdate).length > 0) {
      this.leadSynth.set({
        ...(oscUpdate ? { oscillator: oscUpdate } : {}),
        ...(Object.keys(envUpdate).length > 0 ? { envelope: envUpdate } : {}),
      });
    }
  }

  setBpm(bpm: number): void {
    const clamped = Math.max(70, Math.min(150, bpm));
    Tone.getTransport().bpm.rampTo(clamped, 0.08);
  }

  applyFx(fx: Partial<FxState>, immediate = false): void {
    if (!this.initialized) return;
    const ramp = immediate ? 0.005 : 0.045;

    if (fx.filterNorm !== undefined) {
      const clamped = Math.max(0, Math.min(1, fx.filterNorm));
      const freq = 180 * Math.pow(14000 / 180, clamped);
      this.masterFilter.frequency.rampTo(freq, ramp);
    }

    if (fx.resonanceNorm !== undefined) {
      const clamped = Math.max(0, Math.min(1, fx.resonanceNorm));
      const q = 0.7 + clamped * 9.5;
      this.masterFilter.Q.rampTo(q, ramp);
    }

    if (fx.reverbNorm !== undefined) {
      const clamped = Math.max(0, Math.min(1, fx.reverbNorm));
      this.reverbFx.wet.rampTo(clamped * 0.72, ramp);
    }

    if (fx.driveNorm !== undefined) {
      const clamped = Math.max(0, Math.min(1, fx.driveNorm));
      this.driveFx.distortion = 0.04 + clamped * 0.65;
      this.driveFx.wet.rampTo(clamped * 0.6, ramp);
    }

    if (fx.masterNorm !== undefined) {
      const clamped = Math.max(0, Math.min(1, fx.masterNorm));
      this.masterGain.gain.rampTo(clamped * 0.95, ramp);
    }

    if (fx.beatDrop !== undefined) {
      this.beatDropGain.gain.rampTo(fx.beatDrop ? 0.0 : 1.0, 0.035);
    }
  }

  pluckString(stringIndex: number, velocity = 0.85, recordIfArmed = true): void {
    if (!this.initialized) return;
    const idx = Math.max(0, Math.min(5, stringIndex));
    const state = this.getState();
    const note = SCALES[state.scale].stringNotes[idx];
    const safeVel = Math.max(0.25, Math.min(1, velocity));

    const triggerAt = this.safeTime(`lead_${note}`, undefined, 0.004);
    this.leadSynth.triggerAttackRelease(note, '2n', triggerAt, safeVel);

    if (recordIfArmed && state.isOverdubbing && this.isPlaying) {
      const continuousStep = this.getContinuousStep();
      this.looper.recordNote(idx, continuousStep, safeVel, state.quantizeEnabled);
      this.callbacks.onOverdubMetaChange(this.looper.getCount(), this.looper.canUndo());
    }
  }

  toggleOverdubStepNote(step: number, stringIndex: number): boolean {
    const added = this.looper.toggleStepNote(step, stringIndex, 0.85);
    if (added && this.initialized) {
      const note = SCALES[this.getState().scale].stringNotes[stringIndex];
      const triggerAt = this.safeTime(`lead_${note}`, undefined, 0.004);
      this.leadSynth.triggerAttackRelease(note, '8n', triggerAt, 0.72);
    }
    this.callbacks.onOverdubMetaChange(this.looper.getCount(), this.looper.canUndo());
    return added;
  }

  getOverdubNotes(): readonly OverdubNote[] {
    return this.looper.getAllNotes();
  }

  getContinuousStep(): number {
    if (!this.isPlaying) return this.currentStep;
    const bpm = this.getState().bpm;
    const stepDurationSec = 60 / bpm / 4;
    const elapsed = Math.max(0, Tone.now() - this.lastStepTime);
    const frac = Math.min(0.99, elapsed / Math.max(0.02, stepDurationSec));
    const prevStep = (this.currentStep + TOTAL_STEPS - 1) % TOTAL_STEPS;
    return (prevStep + frac) % TOTAL_STEPS;
  }

  undoOverdub(): boolean {
    const ok = this.looper.undo();
    this.callbacks.onOverdubMetaChange(this.looper.getCount(), this.looper.canUndo());
    return ok;
  }

  clearOverdub(): void {
    this.looper.clear();
    this.callbacks.onOverdubMetaChange(0, false);
  }

  loadDemoLeadNotes(items?: { step: number; stringIndex: number; velocity: number }[]): void {
    if (!items || items.length === 0) {
      this.looper.clear();
      this.callbacks.onOverdubMetaChange(0, false);
      return;
    }
    this.looper.loadPresetNotes(items);
    this.callbacks.onOverdubMetaChange(this.looper.getCount(), this.looper.canUndo());
  }

  async startMixRecording(): Promise<boolean> {
    if (!this.initialized) return false;
    return this.recorder.start();
  }

  async stopMixRecording(): Promise<FinishedRecording | null> {
    return this.recorder.stopAndDownload();
  }

  getMixRecordingSeconds(): number {
    return this.recorder.getElapsedSeconds();
  }

  updateTelemetry(telemetry: RealtimeTelemetry): void {
    if (!this.initialized) {
      telemetry.inputLevelDb = -52;
      telemetry.outputLevelDb = -52;
      telemetry.stepProgress = 0;
      telemetry.waveformSamples.fill(0);
      return;
    }

    const inVal = this.inputMeter.getValue();
    const outVal = this.outputMeter.getValue();
    const inDb = Array.isArray(inVal) ? inVal[0] : inVal;
    const outDb = Array.isArray(outVal) ? outVal[0] : outVal;

    telemetry.inputLevelDb = Number.isFinite(inDb) ? Math.max(-52, Math.min(3, inDb)) : -52;
    telemetry.outputLevelDb = Number.isFinite(outDb) ? Math.max(-52, Math.min(3, outDb)) : -52;
    telemetry.stepProgress = this.getContinuousStep();

    const wave = this.waveformAnalyzer.getValue();
    const target = telemetry.waveformSamples;
    const len = Math.min(target.length, wave.length);
    for (let i = 0; i < len; i++) {
      target[i] = wave[i];
    }
  }

  async loadExternalAudioFile(file: File): Promise<string> {
    await this.ensureStarted();
    const title = await this.externalDeck.loadFile(file);
    this.externalDeck.setVolume(this.getState().externalTrack.volume);
    return title;
  }

  async playExternalTrack(): Promise<void> {
    await this.ensureStarted();
    await this.externalDeck.play();
  }

  pauseExternalTrack(): void {
    this.externalDeck.pause();
  }

  seekExternalTrack(seconds: number): void {
    this.externalDeck.seek(seconds);
  }

  setExternalTrackVolume(norm: number): void {
    this.externalDeck.setVolume(norm);
  }

  unloadExternalTrack(): void {
    this.externalDeck.unload();
  }

  dispose(): void {
    const transport = Tone.getTransport();
    if (this.stepEventId !== null) {
      transport.clear(this.stepEventId);
      this.stepEventId = null;
    }
    transport.stop();
    this.externalDeck.dispose();
    this.recorder.dispose();
    if (this.initialized) {
      this.kick.dispose();
      this.snare.dispose();
      this.snareBody.dispose();
      this.hat.dispose();
      this.openHat.dispose();
      this.bassSynth.dispose();
      this.chordSynth.dispose();
      this.leadSynth.dispose();
      this.leadDelay.dispose();
      this.backingBus.dispose();
      this.beatDropGain.dispose();
      this.leadBus.dispose();
      this.inputMeter.dispose();
      this.masterFilter.dispose();
      this.driveFx.dispose();
      this.reverbFx.dispose();
      this.limiter.dispose();
      this.masterGain.dispose();
      this.outputMeter.dispose();
      this.waveformAnalyzer.dispose();
      this.initialized = false;
    }
    this.isPlaying = false;
  }
}
