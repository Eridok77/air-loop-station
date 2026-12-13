import { GenreId, PatternIndex } from '../store/types';

export interface ArpEvent {
  step: number; // 0..63
  note: string;
  duration: string;
  velocity: number;
}

export interface PercStep {
  clap?: number;
  rim?: number;
  congaHi?: number;
  congaLo?: number;
  shaker?: number;
}

function buildPerc16(map: Record<number, PercStep>): (PercStep | null)[] {
  return Array.from({ length: 16 }, (_, i) => map[i] ?? null);
}

/**
 * Helper to generate flowing 4-bar arpeggio sequences across 4 bar-chords.
 */
function buildArpCycle(
  barChords: [string[], string[], string[], string[]],
  stepOffsets: number[],
  duration = '16n',
  baseVelocity = 0.48
): ArpEvent[] {
  const events: ArpEvent[] = [];
  for (let bar = 0; bar < 4; bar++) {
    const notes = barChords[bar];
    stepOffsets.forEach((offset, idx) => {
      events.push({
        step: bar * 16 + offset,
        note: notes[idx % notes.length],
        duration,
        velocity: baseVelocity * (idx % 2 === 0 ? 1.0 : 0.78),
      });
    });
  }
  return events;
}

/**
 * Stereo Arpeggiator / Counter-Melody patterns for all 6 genres × 3 patterns.
 */
export const ARP_PATTERNS: Record<GenreId, Record<PatternIndex, ArpEvent[]>> = {
  synthwave: {
    0: buildArpCycle(
      [
        ['A4', 'C5', 'E5', 'G5'],
        ['F4', 'A4', 'C5', 'E5'],
        ['C4', 'E4', 'G4', 'B4'],
        ['G4', 'B4', 'D5', 'G5'],
      ],
      [0, 2, 4, 6, 8, 10, 12, 14],
      '16n',
      0.46
    ),
    1: buildArpCycle(
      [
        ['E5', 'C5', 'A4', 'E5', 'G5', 'E5'],
        ['E5', 'C5', 'A4', 'F4', 'C5', 'A4'],
        ['G5', 'E5', 'C5', 'G4', 'D5', 'B4'],
        ['G5', 'D5', 'B4', 'G4', 'D5', 'B4'],
      ],
      [0, 3, 6, 8, 11, 14],
      '16n',
      0.48
    ),
    2: buildArpCycle(
      [
        ['A4', 'E5', 'C5', 'A5'],
        ['F4', 'C5', 'A4', 'E5'],
        ['C4', 'G4', 'E5', 'B4'],
        ['G4', 'D5', 'B4', 'G5'],
      ],
      [0, 4, 8, 12],
      '8n',
      0.42
    ),
  },

  lofi: {
    0: buildArpCycle(
      [
        ['F4', 'A4', 'C5', 'E5'],
        ['B4', 'D5', 'F5', 'A4'],
        ['E4', 'G4', 'B4', 'D5'],
        ['C5', 'E5', 'G5', 'B4'],
      ],
      [2, 6, 10, 14],
      '8n',
      0.34
    ),
    1: buildArpCycle(
      [
        ['A4', 'E5', 'C5'],
        ['F4', 'D5', 'B4'],
        ['G4', 'D5', 'B4'],
        ['E4', 'B4', 'G4'],
      ],
      [0, 6, 12],
      '8n.',
      0.36
    ),
    2: buildArpCycle(
      [
        ['D5', 'A4'],
        ['F5', 'B4'],
        ['E5', 'G4'],
        ['C5', 'E4'],
      ],
      [4, 12],
      '4n',
      0.32
    ),
  },

  futurebass: {
    0: buildArpCycle(
      [
        ['F4', 'A4', 'C5', 'E5', 'G5', 'C5'],
        ['G4', 'B4', 'D5', 'F5', 'G5', 'D5'],
        ['A4', 'C5', 'E5', 'G5', 'B5', 'E5'],
        ['C5', 'G4', 'E5', 'D5', 'B4', 'G4'],
      ],
      [0, 2, 4, 7, 10, 13],
      '16n',
      0.5
    ),
    1: buildArpCycle(
      [
        ['C5', 'E5', 'G5', 'A5'],
        ['D5', 'F5', 'G5', 'B5'],
        ['E5', 'G5', 'A5', 'C6'],
        ['D5', 'E5', 'G5', 'B5'],
      ],
      [0, 3, 6, 9, 12, 14],
      '16n',
      0.48
    ),
    2: buildArpCycle(
      [
        ['A4', 'E5', 'G5'],
        ['B4', 'F5', 'G5'],
        ['C5', 'G5', 'B5'],
        ['G4', 'D5', 'E5'],
      ],
      [0, 6, 12],
      '8n',
      0.44
    ),
  },

  deephouse: {
    0: buildArpCycle(
      [
        ['E4', 'G4', 'B4', 'D5'],
        ['C4', 'E4', 'G4', 'B4'],
        ['A4', 'C5', 'E5', 'G5'],
        ['B4', 'D5', 'F#5', 'A5'],
      ],
      [2, 5, 8, 11, 14],
      '16n',
      0.44
    ),
    1: buildArpCycle(
      [
        ['B4', 'D5', 'G5', 'E5'],
        ['G4', 'B4', 'E5', 'C5'],
        ['E4', 'G4', 'C5', 'A4'],
        ['F#4', 'A4', 'D5', 'B4'],
      ],
      [0, 3, 6, 10, 14],
      '16n',
      0.46
    ),
    2: buildArpCycle(
      [
        ['E5', 'B4', 'G4'],
        ['E5', 'C5', 'G4'],
        ['E5', 'C5', 'A4'],
        ['F#5', 'D5', 'B4'],
      ],
      [2, 8, 14],
      '8n',
      0.4
    ),
  },

  neosoul: {
    0: buildArpCycle(
      [
        ['A4', 'C5', 'E5', 'G5'],
        ['G4', 'B4', 'D5', 'A5'],
        ['F4', 'A4', 'C5', 'E5'],
        ['B4', 'D5', 'F5', 'E5'],
      ],
      [2, 6, 10, 13],
      '8n',
      0.38
    ),
    1: buildArpCycle(
      [
        ['E5', 'C5', 'A4'],
        ['D5', 'B4', 'G4'],
        ['C5', 'A4', 'F4'],
        ['E5', 'D5', 'B4'],
      ],
      [0, 7, 12],
      '8n',
      0.36
    ),
    2: buildArpCycle(
      [
        ['G5', 'E5'],
        ['A5', 'D5'],
        ['E5', 'C5'],
        ['F5', 'B4'],
      ],
      [4, 11],
      '4n',
      0.34
    ),
  },

  ambient: {
    0: buildArpCycle(
      [
        ['G4', 'B4', 'D5', 'F#5'],
        ['A4', 'C#5', 'F#5', 'A5'],
        ['E4', 'B4', 'F#5', 'G5'],
        ['D4', 'G4', 'B4', 'D5'],
      ],
      [0, 4, 8, 12],
      '4n',
      0.34
    ),
    1: buildArpCycle(
      [
        ['D5', 'F#5', 'A5'],
        ['C#5', 'F#5', 'A5'],
        ['B4', 'F#5', 'G5'],
        ['A4', 'D5', 'E5'],
      ],
      [2, 8, 14],
      '4n',
      0.32
    ),
    2: buildArpCycle(
      [
        ['G4', 'F#5'],
        ['A4', 'E5'],
        ['B4', 'G5'],
        ['D5', 'A5'],
      ],
      [0, 10],
      '2n',
      0.3
    ),
  },
};

/**
 * Studio Percussion Groove patterns (Clap, Rimshot, Conga High/Low, 16th Shaker)
 * adding rich organic depth atop the core kick/snare kit.
 */
export const PERC_PATTERNS: Record<GenreId, Record<PatternIndex, (PercStep | null)[]>> = {
  synthwave: {
    0: buildPerc16({
      0: { shaker: 0.3 },
      2: { shaker: 0.45 },
      4: { clap: 0.65, shaker: 0.3 },
      6: { shaker: 0.45, rim: 0.32 },
      8: { shaker: 0.3 },
      10: { shaker: 0.48, congaHi: 0.36 },
      12: { clap: 0.68, shaker: 0.3 },
      14: { shaker: 0.48, congaLo: 0.34 },
    }),
    1: buildPerc16({
      1: { shaker: 0.28 },
      3: { rim: 0.42 },
      4: { clap: 0.72 },
      7: { congaHi: 0.45 },
      10: { congaLo: 0.42, shaker: 0.4 },
      12: { clap: 0.72 },
      14: { rim: 0.38 },
      15: { congaHi: 0.36 },
    }),
    2: buildPerc16({
      2: { shaker: 0.4 },
      4: { clap: 0.6 },
      6: { shaker: 0.4 },
      10: { shaker: 0.4 },
      12: { clap: 0.62 },
      14: { shaker: 0.42 },
    }),
  },

  lofi: {
    0: buildPerc16({
      0: { shaker: 0.26 },
      2: { shaker: 0.38 },
      4: { rim: 0.56, shaker: 0.24 },
      6: { shaker: 0.36 },
      8: { shaker: 0.24 },
      9: { congaLo: 0.38 },
      10: { shaker: 0.38 },
      12: { rim: 0.58, shaker: 0.24 },
      14: { shaker: 0.4, congaHi: 0.34 },
    }),
    1: buildPerc16({
      2: { shaker: 0.34 },
      4: { rim: 0.52 },
      7: { congaHi: 0.36 },
      11: { congaLo: 0.34 },
      12: { rim: 0.56, clap: 0.32 },
      15: { shaker: 0.3 },
    }),
    2: buildPerc16({
      0: { shaker: 0.22 },
      4: { rim: 0.46 },
      8: { shaker: 0.24 },
      12: { rim: 0.48 },
      14: { shaker: 0.3 },
    }),
  },

  futurebass: {
    0: buildPerc16({
      0: { shaker: 0.36 },
      2: { shaker: 0.42, rim: 0.34 },
      4: { shaker: 0.36 },
      6: { congaHi: 0.44, shaker: 0.44 },
      8: { clap: 0.78, shaker: 0.36 },
      10: { shaker: 0.44 },
      11: { congaLo: 0.42 },
      12: { shaker: 0.36 },
      14: { rim: 0.42, shaker: 0.46 },
    }),
    1: buildPerc16({
      2: { congaHi: 0.46 },
      5: { rim: 0.42 },
      8: { clap: 0.8 },
      11: { congaHi: 0.42 },
      13: { congaLo: 0.46 },
      14: { shaker: 0.48 },
    }),
    2: buildPerc16({
      0: { shaker: 0.3 },
      4: { shaker: 0.36 },
      8: { clap: 0.74 },
      12: { shaker: 0.38 },
      14: { rim: 0.38 },
    }),
  },

  deephouse: {
    0: buildPerc16({
      0: { shaker: 0.34 },
      1: { shaker: 0.24 },
      2: { shaker: 0.52 },
      3: { congaHi: 0.48, shaker: 0.24 },
      4: { clap: 0.68, shaker: 0.34 },
      6: { shaker: 0.52, congaLo: 0.44 },
      8: { shaker: 0.34 },
      9: { rim: 0.44 },
      10: { shaker: 0.54 },
      11: { congaHi: 0.46 },
      12: { clap: 0.7, shaker: 0.34 },
      14: { shaker: 0.52, congaLo: 0.46 },
    }),
    1: buildPerc16({
      2: { shaker: 0.48 },
      4: { clap: 0.72 },
      6: { rim: 0.46, shaker: 0.48 },
      10: { shaker: 0.5, congaHi: 0.46 },
      12: { clap: 0.72 },
      14: { shaker: 0.5, congaLo: 0.44 },
    }),
    2: buildPerc16({
      2: { shaker: 0.42 },
      4: { clap: 0.56 },
      7: { rim: 0.38 },
      10: { shaker: 0.44 },
      12: { clap: 0.58 },
      15: { congaHi: 0.36 },
    }),
  },

  neosoul: {
    0: buildPerc16({
      0: { shaker: 0.28 },
      2: { shaker: 0.4, rim: 0.3 },
      4: { clap: 0.42, rim: 0.52 },
      6: { shaker: 0.38, congaHi: 0.4 },
      9: { congaLo: 0.42 },
      10: { shaker: 0.42 },
      12: { clap: 0.46, rim: 0.54 },
      14: { shaker: 0.42, congaHi: 0.36 },
    }),
    1: buildPerc16({
      2: { shaker: 0.36 },
      4: { rim: 0.54 },
      7: { congaHi: 0.44 },
      10: { shaker: 0.38 },
      12: { rim: 0.56 },
      14: { congaLo: 0.42 },
    }),
    2: buildPerc16({
      0: { shaker: 0.24 },
      4: { rim: 0.48 },
      10: { shaker: 0.32 },
      12: { rim: 0.5 },
    }),
  },

  ambient: {
    0: buildPerc16({
      2: { shaker: 0.2 },
      6: { rim: 0.26 },
      10: { shaker: 0.22 },
      14: { congaLo: 0.28 },
    }),
    1: buildPerc16({
      4: { rim: 0.28 },
      11: { congaHi: 0.26 },
      14: { shaker: 0.22 },
    }),
    2: buildPerc16({
      6: { shaker: 0.18 },
      14: { shaker: 0.2 },
    }),
  },
};
