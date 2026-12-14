import { LeadInstrumentId, LeadOscType } from '../store/types';

export interface LeadInstrumentSpec {
  id: LeadInstrumentId;
  name: string;
  enName: string;
  tag: string;
  engine: 'fm' | 'analog';
  /** Default ADSR & osc suggestions applied when selecting this instrument */
  defaultOsc: LeadOscType;
  attack: number;
  decay: number;
  release: number;
  sustain: number;
  /** FM parameters (used when engine === 'fm') */
  harmonicity?: number;
  modulationIndex?: number;
  modOscType?: 'sine' | 'triangle' | 'square';
  modDecay?: number;
  /** Analog filter cutoff (used when engine === 'analog') */
  filterHz?: number;
  volumeDb: number;
}

/**
 * 6 curated air-native musical instruments tuned for effortless finger-tap & air-strum artistry.
 */
export const LEAD_INSTRUMENTS: Record<LeadInstrumentId, LeadInstrumentSpec> = {
  handpan: {
    id: 'handpan',
    name: '空灵手碟',
    enName: 'HANDPAN',
    tag: '禅意泛音',
    engine: 'fm',
    defaultOsc: 'sine',
    attack: 0.005,
    decay: 0.78,
    sustain: 0.09,
    release: 1.95,
    harmonicity: 2.0,
    modulationIndex: 2.8,
    modOscType: 'sine',
    modDecay: 0.13,
    volumeDb: -3.5,
  },
  harp: {
    id: 'harp',
    name: '铜弦竖琴',
    enName: 'BRONZE HARP',
    tag: '清脆共鸣',
    engine: 'fm',
    defaultOsc: 'triangle',
    attack: 0.004,
    decay: 0.62,
    sustain: 0.08,
    release: 1.45,
    harmonicity: 2.0,
    modulationIndex: 3.4,
    modOscType: 'sine',
    modDecay: 0.22,
    volumeDb: -5,
  },
  rhodes: {
    id: 'rhodes',
    name: '复古罗德电钢',
    enName: 'RHODES EP',
    tag: '温暖爵士',
    engine: 'fm',
    defaultOsc: 'sine',
    attack: 0.008,
    decay: 0.72,
    sustain: 0.24,
    release: 1.35,
    harmonicity: 4.0,
    modulationIndex: 2.6,
    modOscType: 'sine',
    modDecay: 0.14,
    volumeDb: -4.5,
  },
  kalimba: {
    id: 'kalimba',
    name: '水晶八音盒',
    enName: 'MUSIC BOX',
    tag: '空灵闪烁',
    engine: 'fm',
    defaultOsc: 'sine',
    attack: 0.002,
    decay: 0.48,
    sustain: 0.04,
    release: 1.5,
    harmonicity: 6.0,
    modulationIndex: 5.2,
    modOscType: 'sine',
    modDecay: 0.16,
    volumeDb: -6,
  },
  marimba: {
    id: 'marimba',
    name: '暖木马林巴',
    enName: 'MARIMBA',
    tag: '木槌弹性',
    engine: 'fm',
    defaultOsc: 'sine',
    attack: 0.002,
    decay: 0.26,
    sustain: 0.02,
    release: 0.46,
    harmonicity: 3.98,
    modulationIndex: 3.8,
    modOscType: 'sine',
    modDecay: 0.06,
    volumeDb: -3.5,
  },
  bellpad: {
    id: 'bellpad',
    name: '星尘玻璃钟琴',
    enName: 'GLASS PAD',
    tag: '电影氛围',
    engine: 'fm',
    defaultOsc: 'sine',
    attack: 0.045,
    decay: 0.88,
    sustain: 0.42,
    release: 2.25,
    harmonicity: 3.0,
    modulationIndex: 2.2,
    modOscType: 'triangle',
    modDecay: 0.65,
    volumeDb: -6,
  },
};

export const LEAD_INSTRUMENT_LIST: LeadInstrumentSpec[] = [
  LEAD_INSTRUMENTS.handpan,
  LEAD_INSTRUMENTS.harp,
  LEAD_INSTRUMENTS.rhodes,
  LEAD_INSTRUMENTS.kalimba,
  LEAD_INSTRUMENTS.marimba,
  LEAD_INSTRUMENTS.bellpad,
];

/** Safe resolver that falls back to handpan if an older saved snapshot references a removed instrument. */
export function resolveLeadInstrument(id?: string): LeadInstrumentSpec {
  if (id && id in LEAD_INSTRUMENTS) {
    return LEAD_INSTRUMENTS[id as LeadInstrumentId];
  }
  return LEAD_INSTRUMENTS.handpan;
}
