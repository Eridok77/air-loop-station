import { ScaleId } from '../store/types';

export interface ScaleDefinition {
  id: ScaleId;
  label: string;
  shortLabel: string;
  /** 8 ascending harmonic notes mapped to Vintage Performance Pads 0..7 & Keyboard A..K */
  padNotes: [string, string, string, string, string, string, string, string];
  /** Legacy 6-note alias kept for snapshot compatibility */
  stringNotes: [string, string, string, string, string, string];
  /** 4 warm lower-register notes */
  lowFingerNotes: [string, string, string, string];
  /** 4 bright upper-register notes */
  highFingerNotes: [string, string, string, string];
}

export const SCALES: Record<ScaleId, ScaleDefinition> = {
  c_pentatonic: {
    id: 'c_pentatonic',
    label: 'C Pentatonic（通用五声）',
    shortLabel: 'C PENT',
    padNotes: ['C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5'],
    stringNotes: ['C4', 'D4', 'E4', 'G4', 'A4', 'C5'],
    lowFingerNotes: ['C4', 'D4', 'E4', 'G4'],
    highFingerNotes: ['A4', 'C5', 'D5', 'E5'],
  },
  a_minor: {
    id: 'a_minor',
    label: 'A Natural Minor（复古小调）',
    shortLabel: 'A MIN',
    padNotes: ['A3', 'C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'E5'],
    stringNotes: ['A3', 'C4', 'D4', 'E4', 'G4', 'A4'],
    lowFingerNotes: ['A3', 'C4', 'D4', 'E4'],
    highFingerNotes: ['G4', 'A4', 'C5', 'E5'],
  },
  d_dorian: {
    id: 'd_dorian',
    label: 'D Dorian（爵士多利亚）',
    shortLabel: 'D DOR',
    padNotes: ['D4', 'F4', 'G4', 'A4', 'C5', 'D5', 'F5', 'G5'],
    stringNotes: ['D4', 'F4', 'G4', 'A4', 'C5', 'D5'],
    lowFingerNotes: ['D4', 'F4', 'G4', 'A4'],
    highFingerNotes: ['C5', 'D5', 'F5', 'G5'],
  },
  f_major: {
    id: 'f_major',
    label: 'F Major Warm（温暖大调）',
    shortLabel: 'F MAJ',
    padNotes: ['F3', 'A3', 'C4', 'D4', 'F4', 'G4', 'A4', 'C5'],
    stringNotes: ['F3', 'A3', 'C4', 'D4', 'F4', 'G4'],
    lowFingerNotes: ['F3', 'A3', 'C4', 'D4'],
    highFingerNotes: ['F4', 'G4', 'A4', 'C5'],
  },
  e_blues: {
    id: 'e_blues',
    label: 'E Tokyo Night（都市夜曲）',
    shortLabel: 'E NIGHT',
    padNotes: ['E3', 'G3', 'A3', 'B3', 'D4', 'E4', 'G4', 'B4'],
    stringNotes: ['E3', 'G3', 'A3', 'B3', 'D4', 'E4'],
    lowFingerNotes: ['E3', 'G3', 'A3', 'B3'],
    highFingerNotes: ['D4', 'E4', 'G4', 'B4'],
  },
  g_lydian: {
    id: 'g_lydian',
    label: 'G Lydian Dream（梦幻电影）',
    shortLabel: 'G LYD',
    padNotes: ['G3', 'A3', 'B3', 'D4', 'E4', 'F#4', 'G4', 'B4'],
    stringNotes: ['G3', 'A3', 'B3', 'C#4', 'D4', 'F#4'],
    lowFingerNotes: ['G3', 'A3', 'B3', 'D4'],
    highFingerNotes: ['E4', 'F#4', 'G4', 'B4'],
  },
};

export const SCALE_LIST: ScaleDefinition[] = [
  SCALES.c_pentatonic,
  SCALES.a_minor,
  SCALES.d_dorian,
  SCALES.f_major,
  SCALES.e_blues,
  SCALES.g_lydian,
];
