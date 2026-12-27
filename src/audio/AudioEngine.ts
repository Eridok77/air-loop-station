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
import { ARP_PATTERNS, PERC_PATTERNS } from './extraTracks';
import { resolveLeadInstrument } from './instruments';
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
  // Studio Percussion Kit (PERC track)
  private clap!: Tone.NoiseSynth;
  private rimshot!: Tone.MembraneSynth;
  private congaHi!: Tone.MembraneSynth;
  private congaLo!: Tone.MembraneSynth;
  private shaker!: Tone.NoiseSynth;
  // Melodic & Stereo Layers
  private bassSynth!: Tone.MonoSynth;
  private chordSynth!: Tone.PolySynth<Tone.Synth>;
  private chordChorus!: Tone.Chorus;
  private arpSynth!: Tone.PolySynth<Tone.FMSynth>;
  private arpPanner!: Tone.AutoPanner;
  // Dual-Engine Playable String Instruments (8 studio timbres)
  private leadAnalogSynth!: Tone.PolySynth<Tone.Synth>;
  private leadAnalogFilter!: Tone.Filter;
  private leadFmSynth!: Tone.PolySynth<Tone.FMSynth>;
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
  private getTelemetry: () => RealtimeTelemetry;
  private callbacks: AudioEngineCallbacks;
  private lastVoiceTime = new Map<string, number>();
  private airArpCycle = 0;

  // Editable per-(genre:pattern) 16-step drum grids cloned lazily from GENRE_PRESETS
  private customDrumGrids = new Map<string, (DrumStep | null)[]>();

  constructor(
    getState: () => WorkstationState,
    getTelemetry: () => RealtimeTelemetry,
    callbacks: AudioEngineCallbacks
  ) {
    this.getState = getState;
    this.getTelemetry = getTelemetry;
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

  /**
   * Generates a musically tasteful groove mutation for the active 16-step drum pattern:
   * anchors kick on beat 1 and snare on 5/13 while introducing fresh syncopated ghost notes and hats.
   */
  mutateDrumGrid(genre: GenreId, pattern: PatternIndex): void {
    const next: (DrumStep | null)[] = Array.from({ length: 16 }, () => null);
    const put = (step: number, row: DrumRowId, vel: number) => {
      const existing = next[step] ?? {};
      existing[row] = vel;
      next[step] = existing;
    };

    const isFourOnFloor = genre === 'deephouse' || genre === 'synthwave';
    for (let s = 0; s < 16; s++) {
      // Kick anchor + tasteful syncopation
      if (s === 0 || (isFourOnFloor && s % 4 === 0)) {
        put(s, 'kick', 0.94);
      } else if ((s === 6 || s === 8 || s === 10 || s === 14) && Math.random() < 0.42) {
        put(s, 'kick', s === 8 ? 0.9 : 0.72);
      }

      // Snare backbeat + rare ghost hit
      if (s === 4 || s === 12) {
        put(s, 'snare', 0.88);
      } else if ((s === 7 || s === 9 || s === 15) && Math.random() < 0.22) {
        put(s, 'snare', 0.46);
      }

      // Closed / open hats groove
      if (s % 2 === 0 && Math.random() < 0.78) {
        put(s, 'hat', s % 4 === 0 ? 0.5 : 0.36);
      } else if (s % 2 === 1 && Math.random() < 0.36) {
        put(s, 'hat', 0.28);
      }

      if ((s === 2 || s === 10 || s === 14) && Math.random() < 0.38) {
        put(s, 'openHat', 0.46);
      }
    }

    this.customDrumGrids.set(this.gridKey(genre, pattern), next);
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
    this.waveformAnalyzer = new Tone.Waveform(1024);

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

    // Studio Percussion Kit (PERC Track: Clap, Wood Rimshot, Tuned Congas, Bandpass Shaker)
    const clapFilter = new Tone.Filter(1450, 'bandpass', -12);
    this.clap = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.004, decay: 0.14, sustain: 0 },
      volume: -11,
    });
    this.clap.connect(clapFilter);
    clapFilter.connect(this.backingBus);

    this.rimshot = new Tone.MembraneSynth({
      pitchDecay: 0.008,
      octaves: 1.8,
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.001, decay: 0.055, sustain: 0, release: 0.03 },
      volume: -12,
    }).connect(this.backingBus);

    this.congaHi = new Tone.MembraneSynth({
      pitchDecay: 0.03,
      octaves: 2.2,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.003, decay: 0.16, sustain: 0, release: 0.08 },
      volume: -12,
    }).connect(this.backingBus);

    this.congaLo = new Tone.MembraneSynth({
      pitchDecay: 0.035,
      octaves: 2.4,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.003, decay: 0.2, sustain: 0, release: 0.1 },
      volume: -11,
    }).connect(this.backingBus);

    const shakerFilter = new Tone.Filter(5800, 'highpass', -12);
    this.shaker = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.004, decay: 0.045, sustain: 0 },
      volume: -21,
    });
    this.shaker.connect(shakerFilter);
    shakerFilter.connect(this.backingBus);

    // Bass voice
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

    // Wide Stereo Analog Chorus Chord Pad
    this.chordSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sawtooth' },
      envelope: { attack: 0.035, decay: 0.35, sustain: 0.48, release: 0.85 },
      volume: -13,
    });
    const chordWarmFilter = new Tone.Filter(2400, 'lowpass', -12);
    this.chordChorus = new Tone.Chorus({
      frequency: 1.4,
      delayTime: 3.8,
      depth: 0.55,
      wet: 0.42,
    }).start();
    this.chordSynth.chain(chordWarmFilter, this.chordChorus, this.backingBus);

    // Stereo Shimmering Arpeggiator Synth (ARP track)
    this.arpSynth = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 3.0,
      modulationIndex: 2.8,
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.004, decay: 0.24, sustain: 0.08, release: 0.42 },
      modulation: { type: 'sine' },
      modulationEnvelope: { attack: 0.002, decay: 0.14, sustain: 0, release: 0.12 },
      volume: -13,
    });
    this.arpPanner = new Tone.AutoPanner({ frequency: 0.45, depth: 0.52 }).start();
    this.arpSynth.chain(this.arpPanner, this.backingBus);

    // Dual-Engine Playable Lead String Instruments (FM + Analog -> shared Tape Delay)
    this.leadDelay = new Tone.FeedbackDelay({
      delayTime: '8n.',
      feedback: 0.25,
      wet: 0.24,
    });
    this.leadDelay.connect(this.leadBus);

    this.leadAnalogFilter = new Tone.Filter(2600, 'lowpass', -12);
    this.leadAnalogSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.005, decay: 0.48, sustain: 0.14, release: 1.15 },
      volume: -5,
    });
    this.leadAnalogSynth.chain(this.leadAnalogFilter, this.leadDelay);

    this.leadFmSynth = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 2.0,
      modulationIndex: 3.4,
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.004, decay: 0.62, sustain: 0.08, release: 1.45 },
      modulation: { type: 'sine' },
      modulationEnvelope: { attack: 0.002, decay: 0.22, sustain: 0.05, release: 0.25 },
      volume: -5,
    });
    this.leadFmSynth.connect(this.leadDelay);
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

      // 4. Stereo Arpeggiator / Counter-Melody (ARP track, 64-step cycle)
      if (state.tracks.arp?.active) {
        const arpPattern = ARP_PATTERNS[state.genre][state.tracks.arp.pattern];
        for (let i = 0; i < arpPattern.length; i++) {
          const ev = arpPattern[i];
          if (ev.step === step) {
            this.arpSynth.triggerAttackRelease(
              ev.note,
              ev.duration,
              this.safeTime(`arp_${ev.note}`, time + i * 0.002),
              ev.velocity
            );
          }
        }
      }

      // 5. Studio Percussion Groove (PERC track, 16-step repeating bar)
      if (state.tracks.perc?.active) {
        const barStep = step % 16;
        const percHit = PERC_PATTERNS[state.genre][state.tracks.perc.pattern][barStep];
        if (percHit) {
          if (percHit.clap) {
            this.clap.triggerAttackRelease('16n', this.safeTime('clap', time), percHit.clap);
          }
          if (percHit.rim) {
            this.rimshot.triggerAttackRelease('G4', '32n', this.safeTime('rim', time), percHit.rim);
          }
          if (percHit.congaHi) {
            this.congaHi.triggerAttackRelease('D3', '16n', this.safeTime('congaHi', time), percHit.congaHi);
          }
          if (percHit.congaLo) {
            this.congaLo.triggerAttackRelease('A2', '16n', this.safeTime('congaLo', time), percHit.congaLo);
          }
          if (percHit.shaker) {
            this.shaker.triggerAttackRelease('32n', this.safeTime('shaker', time), percHit.shaker);
          }
        }
      }

      // 6. Recorded Overdub Lead Pads (64-step cycle across 8 harmonic pads)
      if (state.tracks.lead.active) {
        const recorded = this.looper.getNotesAtStep(step);
        const padNotes = SCALES[state.scale].padNotes;
        for (let i = 0; i < recorded.length; i++) {
          const noteEv = recorded[i];
          const noteName = padNotes[noteEv.stringIndex] ?? 'C4';
          const triggerAt = this.safeTime(`lead_${noteName}`, time + i * 0.004, 0.004);
          this.triggerActiveLeadVoice(noteName, '4n', triggerAt, noteEv.velocity * 0.85);
          Tone.getDraw().schedule(() => {
            this.callbacks.onOverdubPluckVisual(noteEv.stringIndex, noteEv.velocity * 0.8);
          }, time);
        }
      }

      // 7. Hardware-Clocked Right-Hand AUTO-ARP Air Ribbon (sample-accurate WebAudio scheduling!)
      const telemetry = this.getTelemetry();
      const rh = telemetry.rightHand;
      if (state.airPlayMode === 'arp' && rh.visible && rh.airPlaying) {
        const density = rh.airDensity;
        const stride = density < 0.35 ? 4 : density < 0.72 ? 2 : 1;
        if (step % stride === 0) {
          const offsets =
            density < 0.35
              ? [0, 0, 2, 0]
              : density < 0.72
              ? [0, 1, 0, 2]
              : [0, 1, 2, 1];
          const offset = offsets[this.airArpCycle % offsets.length];
          this.airArpCycle = (this.airArpCycle + 1) % 64;

          const targetPad = Math.max(0, Math.min(7, rh.airPadIndex + offset));
          const noteName = SCALES[state.scale].padNotes[targetPad] ?? 'C4';
          const vel = Math.max(0.35, Math.min(1, 0.64 + density * 0.28));
          const triggerAt = this.safeTime(`lead_${noteName}`, time + 0.002, 0.004);
          this.triggerActiveLeadVoice(noteName, stride >= 4 ? '4n' : '8n', triggerAt, vel);

          if (state.isOverdubbing) {
            this.looper.recordNote(targetPad, step, vel, true);
          }

          const feel = density < 0.35 ? '舒缓' : density < 0.72 ? '流畅' : '流光琶音';
          Tone.getDraw().schedule(() => {
            telemetry.activeStringIndex = targetPad;
            telemetry.rightHoverTarget = `PAD 0${targetPad + 1} · ${noteName}（${feel}）`;
            this.callbacks.onOverdubPluckVisual(targetPad, vel);
            if (state.isOverdubbing) {
              this.callbacks.onOverdubMetaChange(this.looper.getCount(), this.looper.canUndo());
            }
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

  private triggerActiveLeadVoice(
    note: string,
    duration: string,
    time: number,
    velocity: number
  ): void {
    const inst = resolveLeadInstrument(this.getState().patch.leadInstrument);
    if (inst.engine === 'fm') {
      this.leadFmSynth.triggerAttackRelease(note, duration, time, velocity);
    } else {
      this.leadAnalogSynth.triggerAttackRelease(note, duration, time, velocity);
    }
  }

  applyGenreTimbres(genre: GenreId): void {
    if (!this.initialized) return;
    const preset = GENRE_PRESETS[genre];
    Tone.getTransport().swing = preset.swing;
    Tone.getTransport().swingSubdivision = '16n';

    this.bassSynth.set({
      oscillator: { type: preset.bassOscType },
    });

    this.chordSynth.set({
      oscillator: { type: preset.chordOscType },
    });

    this.reverbFx.decay = preset.reverbDecay;
    this.applyPatch(this.getState().patch);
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

    const fullPatch = { ...this.getState().patch, ...partial };
    const inst = resolveLeadInstrument(fullPatch.leadInstrument);

    if (inst.engine === 'fm') {
      this.leadFmSynth.set({
        harmonicity: inst.harmonicity ?? 2.0,
        modulationIndex: inst.modulationIndex ?? 3.2,
        oscillator: { type: fullPatch.leadOscType },
        envelope: {
          attack: fullPatch.leadAttack,
          decay: fullPatch.leadDecay,
          sustain: inst.sustain,
          release: fullPatch.leadRelease,
        },
        modulation: { type: inst.modOscType ?? 'sine' },
        modulationEnvelope: {
          attack: 0.002,
          decay: inst.modDecay ?? 0.2,
          sustain: 0.05,
          release: 0.25,
        },
        volume: inst.volumeDb,
      });
    } else {
      this.leadAnalogFilter.frequency.rampTo(inst.filterHz ?? 2600, 0.05);
      this.leadAnalogSynth.set({
        oscillator: { type: fullPatch.leadOscType },
        envelope: {
          attack: fullPatch.leadAttack,
          decay: fullPatch.leadDecay,
          sustain: inst.sustain,
          release: fullPatch.leadRelease,
        },
        volume: inst.volumeDb,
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

  pluckString(
    padIndex: number,
    velocity = 0.85,
    recordIfArmed = true,
    noteOverride?: string
  ): { padIndex: number; note: string } {
    const idx = Math.max(0, Math.min(7, padIndex));
    const state = this.getState();
    const note = noteOverride ?? SCALES[state.scale].padNotes[idx];
    if (!this.initialized) return { padIndex: idx, note };
    const safeVel = Math.max(0.25, Math.min(1, velocity));

    const triggerAt = this.safeTime(`lead_${note}`, undefined, 0.004);
    this.triggerActiveLeadVoice(note, '2n', triggerAt, safeVel);

    if (recordIfArmed && state.isOverdubbing && this.isPlaying) {
      const continuousStep = this.getContinuousStep();
      this.looper.recordNote(idx, continuousStep, safeVel, state.quantizeEnabled);
      this.callbacks.onOverdubMetaChange(this.looper.getCount(), this.looper.canUndo());
    }
    return { padIndex: idx, note };
  }

  /**
   * Plays one of the 8 vintage harmonic pads (0..7) directly with unified note & overdub mapping.
   */
  pluckFingerNote(
    fingerIndex: number,
    registerHigh: boolean,
    velocity = 0.88,
    recordIfArmed = true
  ): { stringIndex: number; note: string } {
    const f = Math.max(0, Math.min(3, fingerIndex));
    const padIndex = registerHigh ? f + 4 : f;
    const res = this.pluckString(padIndex, velocity, recordIfArmed);
    return { stringIndex: res.padIndex, note: res.note };
  }

  toggleOverdubStepNote(step: number, padIndex: number): boolean {
    const idx = Math.max(0, Math.min(7, padIndex));
    const added = this.looper.toggleStepNote(step, idx, 0.85);
    if (added && this.initialized) {
      const note = SCALES[this.getState().scale].padNotes[idx];
      const triggerAt = this.safeTime(`lead_${note}`, undefined, 0.004);
      this.triggerActiveLeadVoice(note, '8n', triggerAt, 0.72);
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
      this.clap.dispose();
      this.rimshot.dispose();
      this.congaHi.dispose();
      this.congaLo.dispose();
      this.shaker.dispose();
      this.bassSynth.dispose();
      this.chordSynth.dispose();
      this.chordChorus.dispose();
      this.arpSynth.dispose();
      this.arpPanner.dispose();
      this.leadAnalogSynth.dispose();
      this.leadAnalogFilter.dispose();
      this.leadFmSynth.dispose();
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
