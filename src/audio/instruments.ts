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

export const LEAD_INSTRUMENTS: Record<LeadInstrumentId, LeadInstrumentSpec> = {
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
  guitar: {
    id: 'guitar',
    name: '尼龙木吉他',
    enName: 'NYLON GUITAR',
    tag: '温润木质',
    engine: 'analog',
    defaultOsc: 'triangle',
    attack: 0.004,
    decay: 0.42,
    sustain: 0.08,
    release: 0.92,
    filterHz: 1950,
    volumeDb: -4,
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
  synthlead: {
    id: 'synthlead',
    name: 'Moog 模拟主音',
    enName: 'ANALOG LEAD',
    tag: '厚重电子',
    engine: 'analog',
    defaultOsc: 'fatsawtooth',
    attack: 0.008,
    decay: 0.36,
    sustain: 0.32,
    release: 0.88,
    filterHz: 3800,
    volumeDb: -7,
  },
  brass: {
    id: 'brass',
    name: '复古模拟铜管',
    enName: 'SYNTH BRASS',
    tag: '80s 金曲',
    engine: 'analog',
    defaultOsc: 'sawtooth',
    attack: 0.042,
    decay: 0.38,
    sustain: 0.48,
    release: 0.72,
    filterHz: 2600,
    volumeDb: -6.5,
  },
  bellpad: {
    id: 'bellpad',
    name: '星尘玻璃钟琴',
    enName: 'GLASS PAD',
    tag: '电影氛围',
    engine: 'fm',
    defaultOsc: 'sine',
    attack: 0.065,
    decay: 0.88,
    sustain: 0.42,
    release: 2.25,
    harmonicity: 3.0,
    modulationIndex: 2.2,
    modOscType: 'triangle',
    modDecay: 0.65,
    volumeDb: -6.5,
  },
};

export const LEAD_INSTRUMENT_LIST: LeadInstrumentSpec[] = [
  LEAD_INSTRUMENTS.harp,
  LEAD_INSTRUMENTS.rhodes,
  LEAD_INSTRUMENTS.kalimba,
  LEAD_INSTRUMENTS.guitar,
  LEAD_INSTRUMENTS.marimba,
  LEAD_INSTRUMENTS.synthlead,
  LEAD_INSTRUMENTS.brass,
  LEAD_INSTRUMENTS.bellpad,
];
