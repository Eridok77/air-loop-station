import { GenreId, PatternIndex } from '../store/types';

export interface DrumStep {
  kick?: number; // 0..1 velocity
  snare?: number;
  hat?: number;
  openHat?: number;
}

export interface BassEvent {
  step: number; // 0..63
  note: string;
  duration: string;
  velocity: number;
}

export interface ChordEvent {
  step: number; // 0..63
  notes: string[];
  duration: string;
  velocity: number;
}

export interface GenrePreset {
  id: GenreId;
  label: string;
  defaultBpm: number;
  swing: number;
  drumPatterns: Record<PatternIndex, (DrumStep | null)[]>; // 16-step repeating bar
  bassPatterns: Record<PatternIndex, BassEvent[]>; // 64-step (4-bar) cycle
  chordPatterns: Record<PatternIndex, ChordEvent[]>; // 64-step (4-bar) cycle
  leadOscType: 'triangle' | 'sawtooth' | 'fatsawtooth' | 'sine';
  leadDecay: number;
  leadRelease: number;
  bassOscType: 'sawtooth' | 'triangle' | 'fmsawtooth';
  chordOscType: 'sawtooth' | 'triangle' | 'sine';
  reverbDecay: number;
}

function build16(map: Record<number, DrumStep>): (DrumStep | null)[] {
  return Array.from({ length: 16 }, (_, i) => map[i] ?? null);
}

export const GENRE_PRESETS: Record<GenreId, GenrePreset> = {
  synthwave: {
    id: 'synthwave',
    label: 'SYNTHWAVE',
    defaultBpm: 112,
    swing: 0.04,
    leadOscType: 'triangle',
    leadDecay: 0.45,
    leadRelease: 1.15,
    bassOscType: 'sawtooth',
    chordOscType: 'sawtooth',
    reverbDecay: 2.8,
    drumPatterns: {
      0: build16({
        0: { kick: 0.95, hat: 0.35 },
        2: { hat: 0.45 },
        4: { snare: 0.88, hat: 0.35 },
        6: { hat: 0.5 },
        8: { kick: 0.92, hat: 0.35 },
        10: { hat: 0.45 },
        12: { snare: 0.9, hat: 0.35 },
        14: { openHat: 0.48 },
      }),
      1: build16({
        0: { kick: 0.98, hat: 0.4 },
        2: { hat: 0.35 },
        3: { kick: 0.55 },
        4: { snare: 0.9, hat: 0.4 },
        6: { hat: 0.5 },
        8: { kick: 0.92, hat: 0.4 },
        10: { kick: 0.65, hat: 0.45 },
        12: { snare: 0.92, hat: 0.4 },
        14: { hat: 0.55 },
        15: { openHat: 0.45 },
      }),
      2: build16({
        0: { kick: 1.0, hat: 0.5 },
        1: { hat: 0.25 },
        2: { openHat: 0.42 },
        4: { kick: 0.85, snare: 0.92, hat: 0.45 },
        6: { hat: 0.5 },
        7: { hat: 0.3 },
        8: { kick: 0.96, hat: 0.5 },
        10: { openHat: 0.45 },
        12: { kick: 0.85, snare: 0.94, hat: 0.45 },
        14: { kick: 0.55, hat: 0.45 },
        15: { snare: 0.38 },
      }),
    },
    bassPatterns: {
      0: [
        // Am - F - C - G driving 8th-note analog bass
        ...[0, 2, 4, 6, 8, 10, 12, 14].map((s) => ({ step: s, note: 'A1', duration: '8n', velocity: s % 4 === 0 ? 0.86 : 0.62 })),
        ...[16, 18, 20, 22, 24, 26, 28, 30].map((s) => ({ step: s, note: 'F1', duration: '8n', velocity: s % 4 === 0 ? 0.86 : 0.62 })),
        ...[32, 34, 36, 38, 40, 42, 44, 46].map((s) => ({ step: s, note: 'C2', duration: '8n', velocity: s % 4 === 0 ? 0.86 : 0.62 })),
        ...[48, 50, 52, 54, 56, 58, 60, 62].map((s) => ({ step: s, note: 'G1', duration: '8n', velocity: s % 4 === 0 ? 0.86 : 0.62 })),
      ],
      1: [
        // Octave jumping synthwave bass
        ...[0, 4, 8, 12].map((s) => ({ step: s, note: 'A1', duration: '8n', velocity: 0.88 })),
        ...[2, 6, 10, 14].map((s) => ({ step: s, note: 'A2', duration: '16n', velocity: 0.64 })),
        ...[16, 20, 24, 28].map((s) => ({ step: s, note: 'F1', duration: '8n', velocity: 0.88 })),
        ...[18, 22, 26, 30].map((s) => ({ step: s, note: 'F2', duration: '16n', velocity: 0.64 })),
        ...[32, 36, 40, 44].map((s) => ({ step: s, note: 'C2', duration: '8n', velocity: 0.88 })),
        ...[34, 38, 42, 46].map((s) => ({ step: s, note: 'C3', duration: '16n', velocity: 0.62 })),
        ...[48, 52, 56, 60].map((s) => ({ step: s, note: 'G1', duration: '8n', velocity: 0.88 })),
        ...[50, 54, 58, 62].map((s) => ({ step: s, note: 'G2', duration: '16n', velocity: 0.64 })),
      ],
      2: [
        // Sustained sub-warm bass
        { step: 0, note: 'A1', duration: '2n.', velocity: 0.88 },
        { step: 12, note: 'G1', duration: '4n', velocity: 0.72 },
        { step: 16, note: 'F1', duration: '1m', velocity: 0.86 },
        { step: 32, note: 'C2', duration: '2n.', velocity: 0.88 },
        { step: 44, note: 'B1', duration: '4n', velocity: 0.7 },
        { step: 48, note: 'G1', duration: '1m', velocity: 0.85 },
      ],
    },
    chordPatterns: {
      0: [
        { step: 0, notes: ['A3', 'C4', 'E4', 'G4'], duration: '2n.', velocity: 0.56 },
        { step: 16, notes: ['F3', 'A3', 'C4', 'E4'], duration: '2n.', velocity: 0.56 },
        { step: 32, notes: ['C3', 'E3', 'G3', 'B3'], duration: '2n.', velocity: 0.56 },
        { step: 48, notes: ['G3', 'B3', 'D4', 'G4'], duration: '2n.', velocity: 0.56 },
      ],
      1: [
        { step: 0, notes: ['A3', 'C4', 'E4'], duration: '4n', velocity: 0.52 },
        { step: 6, notes: ['A3', 'C4', 'E4', 'G4'], duration: '4n', velocity: 0.44 },
        { step: 16, notes: ['F3', 'A3', 'C4'], duration: '4n', velocity: 0.52 },
        { step: 22, notes: ['F3', 'A3', 'C4', 'E4'], duration: '4n', velocity: 0.44 },
        { step: 32, notes: ['C3', 'E3', 'G3'], duration: '4n', velocity: 0.52 },
        { step: 38, notes: ['C3', 'E3', 'G3', 'D4'], duration: '4n', velocity: 0.44 },
        { step: 48, notes: ['G3', 'B3', 'D4'], duration: '4n', velocity: 0.52 },
        { step: 54, notes: ['G3', 'C4', 'D4'], duration: '4n', velocity: 0.44 },
      ],
      2: [
        { step: 0, notes: ['A3', 'E4', 'A4'], duration: '1m', velocity: 0.46 },
        { step: 16, notes: ['F3', 'C4', 'E4'], duration: '1m', velocity: 0.46 },
        { step: 32, notes: ['C3', 'G3', 'D4'], duration: '1m', velocity: 0.46 },
        { step: 48, notes: ['G3', 'D4', 'E4'], duration: '1m', velocity: 0.46 },
      ],
    },
  },

  lofi: {
    id: 'lofi',
    label: 'LO-FI',
    defaultBpm: 84,
    swing: 0.16,
    leadOscType: 'sine',
    leadDecay: 0.55,
    leadRelease: 1.4,
    bassOscType: 'triangle',
    chordOscType: 'triangle',
    reverbDecay: 3.2,
    drumPatterns: {
      0: build16({
        0: { kick: 0.85, hat: 0.3 },
        2: { hat: 0.35 },
        4: { snare: 0.72, hat: 0.28 },
        6: { hat: 0.38 },
        7: { kick: 0.45 },
        8: { hat: 0.3 },
        10: { kick: 0.78, hat: 0.35 },
        12: { snare: 0.76, hat: 0.28 },
        14: { hat: 0.4 },
      }),
      1: build16({
        0: { kick: 0.88, hat: 0.26 },
        3: { kick: 0.42 },
        4: { snare: 0.74, hat: 0.32 },
        6: { openHat: 0.3 },
        8: { kick: 0.55, hat: 0.28 },
        10: { kick: 0.76, hat: 0.34 },
        12: { snare: 0.78, hat: 0.26 },
        15: { snare: 0.28 },
      }),
      2: build16({
        0: { kick: 0.82 },
        2: { hat: 0.28 },
        4: { snare: 0.65, hat: 0.24 },
        6: { hat: 0.32 },
        9: { kick: 0.68 },
        12: { snare: 0.68 },
        14: { openHat: 0.26 },
      }),
    },
    bassPatterns: {
      0: [
        { step: 0, note: 'D2', duration: '2n.', velocity: 0.82 },
        { step: 12, note: 'E2', duration: '4n', velocity: 0.65 },
        { step: 16, note: 'G1', duration: '2n.', velocity: 0.84 },
        { step: 28, note: 'A1', duration: '4n', velocity: 0.65 },
        { step: 32, note: 'C2', duration: '2n.', velocity: 0.82 },
        { step: 44, note: 'B1', duration: '4n', velocity: 0.62 },
        { step: 48, note: 'A1', duration: '1m', velocity: 0.8 },
      ],
      1: [
        { step: 0, note: 'D2', duration: '4n.', velocity: 0.82 },
        { step: 10, note: 'A1', duration: '4n', velocity: 0.68 },
        { step: 16, note: 'G1', duration: '4n.', velocity: 0.84 },
        { step: 26, note: 'D2', duration: '4n', velocity: 0.68 },
        { step: 32, note: 'C2', duration: '4n.', velocity: 0.82 },
        { step: 42, note: 'G1', duration: '4n', velocity: 0.66 },
        { step: 48, note: 'A1', duration: '2n', velocity: 0.8 },
        { step: 58, note: 'C2', duration: '4n', velocity: 0.66 },
      ],
      2: [
        { step: 0, note: 'F1', duration: '1m', velocity: 0.82 },
        { step: 16, note: 'G1', duration: '1m', velocity: 0.82 },
        { step: 32, note: 'E1', duration: '1m', velocity: 0.82 },
        { step: 48, note: 'A1', duration: '1m', velocity: 0.82 },
      ],
    },
    chordPatterns: {
      0: [
        // Warm Rhodes jazz 7th voicings: Dm9 - G13 - Cmaj9 - Am9
        { step: 0, notes: ['D3', 'F3', 'A3', 'C4', 'E4'], duration: '2n.', velocity: 0.52 },
        { step: 16, notes: ['G3', 'B3', 'D4', 'F4', 'A4'], duration: '2n.', velocity: 0.5 },
        { step: 32, notes: ['C3', 'E3', 'G3', 'B3', 'D4'], duration: '2n.', velocity: 0.52 },
        { step: 48, notes: ['A3', 'C4', 'E4', 'G4', 'B4'], duration: '2n.', velocity: 0.5 },
      ],
      1: [
        { step: 0, notes: ['D3', 'F3', 'A3', 'C4'], duration: '4n.', velocity: 0.5 },
        { step: 10, notes: ['D3', 'F3', 'A3', 'E4'], duration: '4n', velocity: 0.38 },
        { step: 16, notes: ['G3', 'B3', 'D4', 'F4'], duration: '4n.', velocity: 0.5 },
        { step: 26, notes: ['G3', 'B3', 'E4', 'F4'], duration: '4n', velocity: 0.38 },
        { step: 32, notes: ['C3', 'E3', 'G3', 'B3'], duration: '4n.', velocity: 0.5 },
        { step: 42, notes: ['C3', 'E3', 'A3', 'B3'], duration: '4n', velocity: 0.38 },
        { step: 48, notes: ['A3', 'C4', 'E4', 'G4'], duration: '2n', velocity: 0.48 },
      ],
      2: [
        { step: 0, notes: ['F3', 'A3', 'C4', 'E4'], duration: '1m', velocity: 0.48 },
        { step: 16, notes: ['G3', 'B3', 'D4', 'E4'], duration: '1m', velocity: 0.48 },
        { step: 32, notes: ['E3', 'G3', 'B3', 'D4'], duration: '1m', velocity: 0.48 },
        { step: 48, notes: ['A3', 'C4', 'E4', 'G4'], duration: '1m', velocity: 0.48 },
      ],
    },
  },

  futurebass: {
    id: 'futurebass',
    label: 'FUTURE BASS',
    defaultBpm: 132,
    swing: 0.06,
    leadOscType: 'fatsawtooth',
    leadDecay: 0.38,
    leadRelease: 0.9,
    bassOscType: 'fmsawtooth',
    chordOscType: 'sawtooth',
    reverbDecay: 2.2,
    drumPatterns: {
      0: build16({
        0: { kick: 1.0, hat: 0.45 },
        2: { hat: 0.35 },
        3: { hat: 0.3 },
        4: { hat: 0.42 },
        6: { kick: 0.72, hat: 0.45 },
        8: { snare: 0.96, hat: 0.4 },
        10: { hat: 0.45 },
        11: { kick: 0.6 },
        12: { hat: 0.42 },
        14: { openHat: 0.52 },
      }),
      1: build16({
        0: { kick: 1.0, hat: 0.45 },
        2: { hat: 0.4 },
        4: { hat: 0.38 },
        5: { hat: 0.3 },
        6: { hat: 0.42 },
        7: { kick: 0.65 },
        8: { snare: 0.98, openHat: 0.45 },
        10: { kick: 0.85, hat: 0.42 },
        12: { hat: 0.48 },
        13: { hat: 0.32 },
        14: { hat: 0.48 },
        15: { snare: 0.45 },
      }),
      2: build16({
        0: { kick: 1.0, hat: 0.5 },
        3: { kick: 0.78 },
        6: { kick: 0.72, hat: 0.45 },
        8: { snare: 0.95, hat: 0.45 },
        11: { kick: 0.74 },
        14: { openHat: 0.54 },
      }),
    },
    bassPatterns: {
      0: [
        { step: 0, note: 'F1', duration: '4n.', velocity: 0.92 },
        { step: 6, note: 'F1', duration: '4n', velocity: 0.78 },
        { step: 16, note: 'G1', duration: '4n.', velocity: 0.92 },
        { step: 22, note: 'G1', duration: '4n', velocity: 0.78 },
        { step: 32, note: 'A1', duration: '4n.', velocity: 0.92 },
        { step: 38, note: 'A1', duration: '4n', velocity: 0.78 },
        { step: 48, note: 'C2', duration: '4n.', velocity: 0.9 },
        { step: 54, note: 'G1', duration: '4n', velocity: 0.8 },
      ],
      1: [
        { step: 0, note: 'F1', duration: '2n.', velocity: 0.94 },
        { step: 16, note: 'G1', duration: '2n.', velocity: 0.94 },
        { step: 32, note: 'A1', duration: '2n', velocity: 0.94 },
        { step: 40, note: 'C2', duration: '4n', velocity: 0.82 },
        { step: 48, note: 'E1', duration: '2n.', velocity: 0.9 },
      ],
      2: [
        { step: 0, note: 'F1', duration: '8n', velocity: 0.92 },
        { step: 3, note: 'F1', duration: '8n', velocity: 0.82 },
        { step: 6, note: 'F1', duration: '4n', velocity: 0.86 },
        { step: 16, note: 'G1', duration: '8n', velocity: 0.92 },
        { step: 19, note: 'G1', duration: '8n', velocity: 0.82 },
        { step: 22, note: 'G1', duration: '4n', velocity: 0.86 },
        { step: 32, note: 'A1', duration: '8n', velocity: 0.92 },
        { step: 35, note: 'A1', duration: '8n', velocity: 0.82 },
        { step: 38, note: 'A1', duration: '4n', velocity: 0.86 },
        { step: 48, note: 'C2', duration: '8n', velocity: 0.9 },
        { step: 54, note: 'G1', duration: '4n', velocity: 0.86 },
      ],
    },
    chordPatterns: {
      0: [
        // Syncopated Future Bass stabs
        { step: 0, notes: ['F3', 'A3', 'C4', 'E4', 'G4'], duration: '4n.', velocity: 0.6 },
        { step: 6, notes: ['F3', 'A3', 'C4', 'E4'], duration: '8n', velocity: 0.54 },
        { step: 16, notes: ['G3', 'B3', 'D4', 'G4'], duration: '4n.', velocity: 0.6 },
        { step: 22, notes: ['G3', 'B3', 'D4', 'F4'], duration: '8n', velocity: 0.54 },
        { step: 32, notes: ['A3', 'C4', 'E4', 'G4'], duration: '4n.', velocity: 0.6 },
        { step: 38, notes: ['A3', 'C4', 'E4', 'B4'], duration: '8n', velocity: 0.54 },
        { step: 48, notes: ['C3', 'G3', 'D4', 'E4'], duration: '4n.', velocity: 0.58 },
        { step: 54, notes: ['G3', 'B3', 'D4', 'E4'], duration: '8n', velocity: 0.52 },
      ],
      1: [
        { step: 0, notes: ['F3', 'A3', 'C4', 'E4'], duration: '8n', velocity: 0.58 },
        { step: 3, notes: ['F3', 'A3', 'C4', 'E4'], duration: '8n', velocity: 0.52 },
        { step: 6, notes: ['F3', 'A3', 'C4', 'G4'], duration: '4n', velocity: 0.58 },
        { step: 16, notes: ['G3', 'B3', 'D4', 'F4'], duration: '8n', velocity: 0.58 },
        { step: 19, notes: ['G3', 'B3', 'D4', 'F4'], duration: '8n', velocity: 0.52 },
        { step: 22, notes: ['G3', 'B3', 'D4', 'A4'], duration: '4n', velocity: 0.58 },
        { step: 32, notes: ['A3', 'C4', 'E4', 'G4'], duration: '8n', velocity: 0.58 },
        { step: 35, notes: ['A3', 'C4', 'E4', 'G4'], duration: '8n', velocity: 0.52 },
        { step: 38, notes: ['A3', 'C4', 'E4', 'B4'], duration: '4n', velocity: 0.58 },
        { step: 48, notes: ['C3', 'E3', 'G3', 'D4'], duration: '4n', velocity: 0.56 },
        { step: 54, notes: ['G3', 'B3', 'D4', 'E4'], duration: '4n', velocity: 0.56 },
      ],
      2: [
        { step: 0, notes: ['F3', 'C4', 'E4', 'A4'], duration: '2n.', velocity: 0.54 },
        { step: 16, notes: ['G3', 'D4', 'F4', 'B4'], duration: '2n.', velocity: 0.54 },
        { step: 32, notes: ['A3', 'E4', 'G4', 'C5'], duration: '2n.', velocity: 0.54 },
        { step: 48, notes: ['E3', 'B3', 'D4', 'G4'], duration: '2n.', velocity: 0.54 },
      ],
    },
  },

  deephouse: {
    id: 'deephouse',
    label: 'DEEP HOUSE',
    defaultBpm: 122,
    swing: 0.09,
    leadOscType: 'triangle',
    leadDecay: 0.34,
    leadRelease: 0.88,
    bassOscType: 'sawtooth',
    chordOscType: 'triangle',
    reverbDecay: 2.5,
    drumPatterns: {
      0: build16({
        0: { kick: 0.98, hat: 0.28 },
        2: { openHat: 0.52 },
        4: { kick: 0.94, snare: 0.82 },
        6: { openHat: 0.52 },
        8: { kick: 0.96, hat: 0.28 },
        10: { openHat: 0.54 },
        12: { kick: 0.94, snare: 0.84 },
        14: { openHat: 0.52 },
        15: { hat: 0.32 },
      }),
      1: build16({
        0: { kick: 1.0 },
        2: { openHat: 0.5 },
        3: { hat: 0.28 },
        4: { kick: 0.92, snare: 0.78 },
        6: { openHat: 0.52 },
        7: { hat: 0.3 },
        8: { kick: 0.98 },
        10: { openHat: 0.52 },
        11: { kick: 0.48 },
        12: { kick: 0.92, snare: 0.82 },
        14: { openHat: 0.55 },
      }),
      2: build16({
        0: { kick: 0.95 },
        2: { hat: 0.38 },
        4: { kick: 0.9, hat: 0.32 },
        6: { openHat: 0.48 },
        8: { kick: 0.95 },
        10: { hat: 0.38 },
        12: { kick: 0.9, snare: 0.76 },
        14: { openHat: 0.5 },
      }),
    },
    bassPatterns: {
      0: [
        // Classic Berlin Deep House syncopated sub groove: Em7 -> Cmaj7 -> Am7 -> Bm7
        { step: 0, note: 'E1', duration: '8n.', velocity: 0.9 },
        { step: 6, note: 'E1', duration: '8n', velocity: 0.78 },
        { step: 10, note: 'G1', duration: '8n', velocity: 0.8 },
        { step: 14, note: 'B1', duration: '16n', velocity: 0.72 },
        { step: 16, note: 'C2', duration: '8n.', velocity: 0.9 },
        { step: 22, note: 'C2', duration: '8n', velocity: 0.78 },
        { step: 26, note: 'B1', duration: '8n', velocity: 0.76 },
        { step: 32, note: 'A1', duration: '8n.', velocity: 0.9 },
        { step: 38, note: 'A1', duration: '8n', velocity: 0.78 },
        { step: 42, note: 'G1', duration: '8n', velocity: 0.76 },
        { step: 48, note: 'B1', duration: '8n.', velocity: 0.88 },
        { step: 54, note: 'D2', duration: '8n', velocity: 0.78 },
        { step: 58, note: 'B1', duration: '8n', velocity: 0.74 },
      ],
      1: [
        ...[0, 3, 6, 10, 14].map((s) => ({ step: s, note: 'E1', duration: '16n', velocity: 0.84 })),
        ...[16, 19, 22, 26, 30].map((s) => ({ step: s, note: 'C2', duration: '16n', velocity: 0.84 })),
        ...[32, 35, 38, 42, 46].map((s) => ({ step: s, note: 'A1', duration: '16n', velocity: 0.84 })),
        ...[48, 51, 54, 58, 62].map((s) => ({ step: s, note: 'B1', duration: '16n', velocity: 0.84 })),
      ],
      2: [
        { step: 0, note: 'E1', duration: '2n.', velocity: 0.9 },
        { step: 16, note: 'C2', duration: '2n.', velocity: 0.88 },
        { step: 32, note: 'A1', duration: '2n.', velocity: 0.88 },
        { step: 48, note: 'B1', duration: '2n.', velocity: 0.88 },
      ],
    },
    chordPatterns: {
      0: [
        // Syncopated deep house minor-9th chord stabs
        { step: 2, notes: ['E3', 'G3', 'B3', 'D4', 'F#4'], duration: '8n', velocity: 0.56 },
        { step: 10, notes: ['E3', 'G3', 'B3', 'D4'], duration: '8n', velocity: 0.44 },
        { step: 18, notes: ['C3', 'E3', 'G3', 'B3', 'D4'], duration: '8n', velocity: 0.56 },
        { step: 26, notes: ['C3', 'E3', 'G3', 'B3'], duration: '8n', velocity: 0.44 },
        { step: 34, notes: ['A3', 'C4', 'E4', 'G4'], duration: '8n', velocity: 0.54 },
        { step: 42, notes: ['A3', 'C4', 'E4', 'G4'], duration: '8n', velocity: 0.44 },
        { step: 50, notes: ['B3', 'D4', 'F#4', 'A4'], duration: '8n', velocity: 0.54 },
        { step: 58, notes: ['B3', 'D4', 'F#4', 'A4'], duration: '8n', velocity: 0.44 },
      ],
      1: [
        { step: 0, notes: ['E3', 'G3', 'B3', 'D4'], duration: '2n', velocity: 0.48 },
        { step: 16, notes: ['C3', 'E3', 'G3', 'B3'], duration: '2n', velocity: 0.48 },
        { step: 32, notes: ['A3', 'C4', 'E4', 'G4'], duration: '2n', velocity: 0.48 },
        { step: 48, notes: ['B3', 'D4', 'F#4', 'A4'], duration: '2n', velocity: 0.48 },
      ],
      2: [
        { step: 6, notes: ['E3', 'B3', 'D4', 'G4'], duration: '4n', velocity: 0.5 },
        { step: 22, notes: ['C3', 'G3', 'B3', 'E4'], duration: '4n', velocity: 0.5 },
        { step: 38, notes: ['A3', 'E4', 'G4', 'B4'], duration: '4n', velocity: 0.48 },
        { step: 54, notes: ['B3', 'F#4', 'A4', 'D5'], duration: '4n', velocity: 0.48 },
      ],
    },
  },

  neosoul: {
    id: 'neosoul',
    label: 'NEO-SOUL',
    defaultBpm: 92,
    swing: 0.22,
    leadOscType: 'sine',
    leadDecay: 0.52,
    leadRelease: 1.35,
    bassOscType: 'triangle',
    chordOscType: 'triangle',
    reverbDecay: 3.0,
    drumPatterns: {
      0: build16({
        0: { kick: 0.88, hat: 0.3 },
        2: { hat: 0.34 },
        3: { kick: 0.52 },
        4: { snare: 0.78, hat: 0.28 },
        6: { hat: 0.36 },
        7: { snare: 0.24 },
        9: { kick: 0.76, hat: 0.3 },
        10: { kick: 0.62, hat: 0.34 },
        12: { snare: 0.82, hat: 0.3 },
        14: { openHat: 0.34 },
        15: { snare: 0.26 },
      }),
      1: build16({
        0: { kick: 0.9, hat: 0.28 },
        2: { hat: 0.32 },
        4: { snare: 0.76, hat: 0.3 },
        6: { kick: 0.58, hat: 0.34 },
        8: { hat: 0.26 },
        10: { kick: 0.82, hat: 0.32 },
        12: { snare: 0.8, hat: 0.28 },
        14: { hat: 0.36 },
      }),
      2: build16({
        0: { kick: 0.86 },
        4: { snare: 0.72, hat: 0.28 },
        7: { kick: 0.6 },
        10: { kick: 0.74 },
        12: { snare: 0.76 },
        15: { openHat: 0.3 },
      }),
    },
    bassPatterns: {
      0: [
        { step: 0, note: 'F1', duration: '4n.', velocity: 0.86 },
        { step: 9, note: 'A1', duration: '8n', velocity: 0.72 },
        { step: 12, note: 'C2', duration: '4n', velocity: 0.78 },
        { step: 16, note: 'E1', duration: '4n.', velocity: 0.86 },
        { step: 25, note: 'G1', duration: '8n', velocity: 0.72 },
        { step: 28, note: 'B1', duration: '4n', velocity: 0.76 },
        { step: 32, note: 'D2', duration: '4n.', velocity: 0.84 },
        { step: 42, note: 'C2', duration: '4n', velocity: 0.74 },
        { step: 48, note: 'G1', duration: '2n', velocity: 0.84 },
        { step: 58, note: 'A1', duration: '4n', velocity: 0.72 },
      ],
      1: [
        { step: 0, note: 'F1', duration: '2n.', velocity: 0.86 },
        { step: 16, note: 'E1', duration: '2n.', velocity: 0.86 },
        { step: 32, note: 'D2', duration: '2n.', velocity: 0.84 },
        { step: 48, note: 'G1', duration: '2n.', velocity: 0.84 },
      ],
      2: [
        { step: 0, note: 'F1', duration: '8n', velocity: 0.86 },
        { step: 3, note: 'F2', duration: '16n', velocity: 0.65 },
        { step: 10, note: 'C2', duration: '8n', velocity: 0.76 },
        { step: 16, note: 'E1', duration: '8n', velocity: 0.86 },
        { step: 26, note: 'B1', duration: '8n', velocity: 0.74 },
        { step: 32, note: 'D2', duration: '8n', velocity: 0.84 },
        { step: 42, note: 'A1', duration: '8n', velocity: 0.74 },
        { step: 48, note: 'G1', duration: '4n', velocity: 0.84 },
        { step: 56, note: 'C2', duration: '4n', velocity: 0.74 },
      ],
    },
    chordPatterns: {
      0: [
        // Lush R&B Neo-Soul extended voicings: Fmaj9 - Em11 - Dm9 - G13
        { step: 0, notes: ['F3', 'A3', 'C4', 'E4', 'G4'], duration: '2n', velocity: 0.56 },
        { step: 10, notes: ['F3', 'A3', 'C4', 'E4'], duration: '8n', velocity: 0.4 },
        { step: 16, notes: ['E3', 'G3', 'B3', 'D4', 'A4'], duration: '2n', velocity: 0.54 },
        { step: 26, notes: ['E3', 'G3', 'B3', 'D4'], duration: '8n', velocity: 0.4 },
        { step: 32, notes: ['D3', 'F3', 'A3', 'C4', 'E4'], duration: '2n', velocity: 0.56 },
        { step: 48, notes: ['G3', 'B3', 'D4', 'F4', 'E5'], duration: '2n', velocity: 0.52 },
      ],
      1: [
        { step: 0, notes: ['F3', 'A3', 'C4', 'E4'], duration: '1m', velocity: 0.5 },
        { step: 16, notes: ['E3', 'G3', 'B3', 'D4'], duration: '1m', velocity: 0.5 },
        { step: 32, notes: ['D3', 'F3', 'A3', 'C4'], duration: '1m', velocity: 0.5 },
        { step: 48, notes: ['G3', 'C4', 'D4', 'F4'], duration: '1m', velocity: 0.5 },
      ],
      2: [
        { step: 2, notes: ['F3', 'A3', 'E4', 'G4'], duration: '4n', velocity: 0.52 },
        { step: 18, notes: ['E3', 'G3', 'D4', 'A4'], duration: '4n', velocity: 0.52 },
        { step: 34, notes: ['D3', 'F3', 'C4', 'E4'], duration: '4n', velocity: 0.52 },
        { step: 50, notes: ['G3', 'B3', 'F4', 'A4'], duration: '4n', velocity: 0.5 },
      ],
    },
  },

  ambient: {
    id: 'ambient',
    label: 'AMBIENT',
    defaultBpm: 74,
    swing: 0.06,
    leadOscType: 'sine',
    leadDecay: 0.78,
    leadRelease: 2.1,
    bassOscType: 'triangle',
    chordOscType: 'sine',
    reverbDecay: 5.2,
    drumPatterns: {
      0: build16({
        0: { kick: 0.62 },
        6: { hat: 0.22 },
        10: { kick: 0.44 },
        14: { openHat: 0.24 },
      }),
      1: build16({
        0: { kick: 0.68 },
        4: { hat: 0.2 },
        8: { kick: 0.52 },
        12: { snare: 0.42 },
      }),
      2: build16({
        0: { kick: 0.5 },
        12: { openHat: 0.2 },
      }),
    },
    bassPatterns: {
      0: [
        { step: 0, note: 'G1', duration: '1m', velocity: 0.72 },
        { step: 16, note: 'D2', duration: '1m', velocity: 0.7 },
        { step: 32, note: 'E1', duration: '1m', velocity: 0.72 },
        { step: 48, note: 'C2', duration: '1m', velocity: 0.7 },
      ],
      1: [
        { step: 0, note: 'G1', duration: '2n.', velocity: 0.72 },
        { step: 16, note: 'F#1', duration: '2n.', velocity: 0.7 },
        { step: 32, note: 'E1', duration: '2n.', velocity: 0.72 },
        { step: 48, note: 'D2', duration: '2n.', velocity: 0.7 },
      ],
      2: [
        { step: 0, note: 'G1', duration: '1m', velocity: 0.68 },
        { step: 32, note: 'E1', duration: '1m', velocity: 0.68 },
      ],
    },
    chordPatterns: {
      0: [
        // Floating Lydian celestial swells
        { step: 0, notes: ['G3', 'B3', 'D4', 'F#4'], duration: '1m', velocity: 0.46 },
        { step: 16, notes: ['D3', 'A3', 'C#4', 'F#4'], duration: '1m', velocity: 0.44 },
        { step: 32, notes: ['E3', 'G3', 'B3', 'F#4'], duration: '1m', velocity: 0.46 },
        { step: 48, notes: ['C3', 'G3', 'B3', 'D4'], duration: '1m', velocity: 0.44 },
      ],
      1: [
        { step: 0, notes: ['G3', 'D4', 'A4'], duration: '1m', velocity: 0.42 },
        { step: 16, notes: ['F#3', 'D4', 'A4'], duration: '1m', velocity: 0.42 },
        { step: 32, notes: ['E3', 'B3', 'F#4'], duration: '1m', velocity: 0.42 },
        { step: 48, notes: ['D3', 'A3', 'E4'], duration: '1m', velocity: 0.42 },
      ],
      2: [
        { step: 0, notes: ['G3', 'B3', 'F#4', 'A4'], duration: '2n.', velocity: 0.44 },
        { step: 32, notes: ['E3', 'B3', 'D4', 'G4'], duration: '2n.', velocity: 0.44 },
      ],
    },
  },
};

export const GENRE_LIST: GenrePreset[] = [
  GENRE_PRESETS.synthwave,
  GENRE_PRESETS.lofi,
  GENRE_PRESETS.futurebass,
  GENRE_PRESETS.deephouse,
  GENRE_PRESETS.neosoul,
  GENRE_PRESETS.ambient,
];
