import { ScaleId } from '../store/types';

export interface ScaleDefinition {
  id: ScaleId;
  label: string;
  shortLabel: string;
  /** 6 notes mapped from String 0 (thickest / lowest) to String 5 (thinnest / highest) */
  stringNotes: [string, string, string, string, string, string];
}

export const SCALES: Record<ScaleId, ScaleDefinition> = {
  c_pentatonic: {
    id: 'c_pentatonic',
    label: 'C Pentatonic（通用五声）',
    shortLabel: 'C PENT',
    stringNotes: ['C4', 'D4', 'E4', 'G4', 'A4', 'C5'],
  },
  a_minor: {
    id: 'a_minor',
    label: 'A Natural Minor（复古小调）',
    shortLabel: 'A MIN',
    stringNotes: ['A3', 'C4', 'D4', 'E4', 'G4', 'A4'],
  },
  d_dorian: {
    id: 'd_dorian',
    label: 'D Dorian（爵士多利亚）',
    shortLabel: 'D DOR',
    stringNotes: ['D4', 'F4', 'G4', 'A4', 'C5', 'D5'],
  },
  f_major: {
    id: 'f_major',
    label: 'F Major Warm（温暖大调）',
    shortLabel: 'F MAJ',
    stringNotes: ['F3', 'A3', 'C4', 'D4', 'F4', 'G4'],
  },
  e_blues: {
    id: 'e_blues',
    label: 'E Tokyo Night（都市夜曲）',
    shortLabel: 'E NIGHT',
    stringNotes: ['E3', 'G3', 'A3', 'B3', 'D4', 'E4'],
  },
  g_lydian: {
    id: 'g_lydian',
    label: 'G Lydian Dream（梦幻电影）',
    shortLabel: 'G LYD',
    stringNotes: ['G3', 'A3', 'B3', 'C#4', 'D4', 'F#4'],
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
