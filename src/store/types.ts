export type AppPageId = 'stage' | 'sequencer' | 'gesture' | 'academy' | 'vault';

export type GenreId =
  | 'synthwave'
  | 'lofi'
  | 'futurebass'
  | 'deephouse'
  | 'neosoul'
  | 'ambient';

export type ScaleId =
  | 'c_pentatonic'
  | 'a_minor'
  | 'd_dorian'
  | 'f_major'
  | 'e_blues'
  | 'g_lydian';

export type TrackId = 'drums' | 'bass' | 'chords' | 'arp' | 'perc' | 'lead';

export type PatternIndex = 0 | 1 | 2;

export type CameraViewMode = 'front' | 'studio' | 'top' | 'strings' | 'free';

export type CameraTrackingStatus = 'off' | 'loading' | 'active' | 'denied' | 'unsupported';

export type KnobId = 'filter' | 'resonance' | 'reverb' | 'drive' | 'master' | 'tempo';

export type LeadOscType = 'triangle' | 'sawtooth' | 'fatsawtooth' | 'sine';

export type LeadInstrumentId =
  | 'handpan'
  | 'harp'
  | 'rhodes'
  | 'kalimba'
  | 'marimba'
  | 'bellpad';

export type LightingMood = 'tungsten' | 'midnight' | 'daylight';

export type AirPlayMode = 'arp' | 'glide';

export type DrumRowId = 'kick' | 'snare' | 'hat' | 'openHat';

export interface TrackState {
  id: TrackId;
  label: string;
  active: boolean;
  pattern: PatternIndex;
}

export interface FxState {
  filterNorm: number; // 0..1 mapped logarithmically to 180Hz..14000Hz
  resonanceNorm: number; // 0..1 mapped to Q 0.7..10
  reverbNorm: number; // 0..1 wet mix
  driveNorm: number; // 0..1 analog saturation
  masterNorm: number; // 0..1 master volume
  beatDrop: boolean;
}

export interface SynthPatchState {
  leadInstrument: LeadInstrumentId;
  leadOscType: LeadOscType;
  leadAttack: number; // 0.002..0.15
  leadDecay: number; // 0.1..1.2
  leadRelease: number; // 0.2..2.4
  delayWet: number; // 0..0.65
  swing: number; // 0..0.35
}

export interface GestureCalibration {
  minCutoff: number; // 1.2..6.0 (higher = snappier, lower = smoother)
  beta: number; // 0.05..1.2 (speed responsiveness)
  pinchEnter: number; // 0.30..0.64 (higher = easier to trigger pinch)
  fistEnter: number; // 1.05..1.52 (higher = easier to trigger fist)
  fistHoldMs: number; // 20..140 ms debounce
  activeMargin: number; // 0.04..0.24 active webcam border margin
  singleHandSplitX: number; // 0.20..0.55 single-hand left/right boundary
  stringCooldownMs: number; // 30..140 ms
}

export interface RenderPreferences {
  bloomEnabled: boolean;
  pixelRatioCap: 1 | 1.5 | 2;
  lightingMood: LightingMood;
}

export interface RecordedTake {
  id: string;
  filename: string;
  url: string;
  durationSec: number;
  createdAt: string;
  genre: GenreId;
  bpm: number;
}

export interface DemoLeadStep {
  step: number;
  stringIndex: number;
  velocity: number;
}

export interface SavedSessionPreset {
  id: string;
  name: string;
  description: string;
  builtIn?: boolean;
  category?: 'studio' | 'pop';
  difficulty?: '新手推荐' | '进阶律动' | '氛围自由' | '流行金曲';
  genre: GenreId;
  scale: ScaleId;
  bpm: number;
  fx: FxState;
  patch: SynthPatchState;
  tracks: Partial<Record<TrackId, { active: boolean; pattern: PatternIndex }>>;
  demoLeadNotes?: DemoLeadStep[];
}

export interface ExternalTrackState {
  loaded: boolean;
  title: string;
  isPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  volume: number; // 0..1
  soloMode: boolean; // When true, mutes built-in drums/bass/chords so user jams over the pop song
}

export interface WorkstationState {
  activePage: AppPageId;
  pageDirection: 1 | -1;
  poweredOn: boolean;
  isPlaying: boolean;
  genre: GenreId;
  scale: ScaleId;
  bpm: number;
  quantizeEnabled: boolean;
  isOverdubbing: boolean;
  overdubNoteCount: number;
  canUndoOverdub: boolean;
  overdubVersion: number;
  drumGridVersion: number;
  tracks: Record<TrackId, TrackState>;
  fx: FxState;
  patch: SynthPatchState;
  externalTrack: ExternalTrackState;
  calibration: GestureCalibration;
  renderPrefs: RenderPreferences;
  recordedTakes: RecordedTake[];
  userPresets: SavedSessionPreset[];
  viewMode: CameraViewMode;
  cameraStatus: CameraTrackingStatus;
  cameraError: string | null;
  cameraCollapsed: boolean;
  airPlayMode: AirPlayMode;
  isRecordingMix: boolean;
  recordingSeconds: number;
  currentBeat: number; // 0..15 across 4 bars
  currentStep: number; // 0..63 across 4 bars
  toastMessage: string | null;
}

export interface HandFrameState {
  visible: boolean;
  x: number;
  y: number;
  z: number;
  pinching: boolean;
  fist: boolean;
  openness: number; // 0..1
  pinchRatio: number; // live raw thumb-index / palm ratio for calibration meter
  opennessRatio: number; // live raw avg-tip / palm ratio for calibration meter
  /** Debounced count of extended fingers (0 = fist/drop, 1..5 = ensemble layers) */
  fingerCount: number;
  /** Live raw count before debounce */
  rawFingerCount: number;
  /** Thumb-to-finger tap states: [index, middle, ring, pinky] */
  fingerTaps: [boolean, boolean, boolean, boolean];
  /** Live palm-normalized thumb-to-finger distances: [index, middle, ring, pinky] */
  fingerTapRatios: [number, number, number, number];
  /** Right-hand octave register (false = Warm Low 4 notes, true = Bright High 4 notes) */
  registerHigh: boolean;
  /** Right-hand Air Ribbon target pad index (0..7) mapped smoothly from hand height */
  airPadIndex: number;
  /** Right-hand Air Ribbon expression density (0 = slow/sparse, 0.5 = melodic 1/8, 1 = shimmering 1/16) */
  airDensity: number;
  /** True when open right hand is actively playing Air Ribbon (false when resting in fist or hidden) */
  airPlaying: boolean;
}

/**
 * High-frequency 60fps mutable telemetry shared across AudioEngine, HandTracker,
 * InputController, StageEngine, and diagnostics visualizers. Never stored in React state.
 */
export interface RealtimeTelemetry {
  inputLevelDb: number;
  outputLevelDb: number;
  stringAmplitudes: number[];
  stringPhases: number[];
  stringGlows: number[];
  leftHand: HandFrameState;
  rightHand: HandFrameState;
  rightHoverTarget: string | null;
  rightWorldX: number;
  rightWorldZ: number;
  rightHasWorldPos: boolean;
  filterHaloActive: boolean;
  filterHaloLevel: number;
  stepProgress: number;
  activeStringIndex: number;
  hoveredPadIndex: number;
  visionFps: number;
  waveformSamples: Float32Array;
}

export const DEFAULT_CALIBRATION: GestureCalibration = {
  minCutoff: 3.6,
  beta: 0.55,
  pinchEnter: 0.48,
  fistEnter: 1.32,
  fistHoldMs: 45,
  activeMargin: 0.12,
  singleHandSplitX: 0.34,
  stringCooldownMs: 55,
};

export const DEFAULT_RENDER_PREFS: RenderPreferences = {
  bloomEnabled: true,
  pixelRatioCap: 2,
  lightingMood: 'tungsten',
};

export function createEmptyHandState(defaultX = 0.5): HandFrameState {
  return {
    visible: false,
    x: defaultX,
    y: 0.5,
    z: 0,
    pinching: false,
    fist: false,
    openness: 1,
    pinchRatio: 1,
    opennessRatio: 1.85,
    fingerCount: 5,
    rawFingerCount: 5,
    fingerTaps: [false, false, false, false],
    fingerTapRatios: [1, 1, 1, 1],
    registerHigh: false,
    airPadIndex: 0,
    airDensity: 0.5,
    airPlaying: false,
  };
}

export function createInitialTelemetry(): RealtimeTelemetry {
  return {
    inputLevelDb: -48,
    outputLevelDb: -48,
    stringAmplitudes: [0, 0, 0, 0, 0, 0, 0, 0],
    stringPhases: [0, 0, 0, 0, 0, 0, 0, 0],
    stringGlows: [0, 0, 0, 0, 0, 0, 0, 0],
    leftHand: createEmptyHandState(0.2),
    rightHand: createEmptyHandState(0.8),
    rightHoverTarget: null,
    rightWorldX: 0,
    rightWorldZ: 0,
    rightHasWorldPos: false,
    filterHaloActive: false,
    filterHaloLevel: 0.82,
    stepProgress: 0,
    activeStringIndex: -1,
    hoveredPadIndex: -1,
    visionFps: 0,
    waveformSamples: new Float32Array(1024),
  };
}
