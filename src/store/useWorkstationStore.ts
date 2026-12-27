import { useSyncExternalStore } from 'react';
import {
  AirPlayMode,
  AppPageId,
  CameraTrackingStatus,
  CameraViewMode,
  DEFAULT_CALIBRATION,
  DEFAULT_RENDER_PREFS,
  ExternalTrackState,
  FxState,
  GenreId,
  GestureCalibration,
  PatternIndex,
  RecordedTake,
  RenderPreferences,
  SavedSessionPreset,
  ScaleId,
  SynthPatchState,
  TrackId,
  WorkstationState,
  createInitialTelemetry,
} from './types';

type Listener = () => void;

const PAGE_ORDER: AppPageId[] = ['stage', 'sequencer', 'gesture', 'academy', 'vault'];
const CALIBRATION_STORAGE_KEY = 'airloop_calibration_v1';
const RENDER_STORAGE_KEY = 'airloop_render_prefs_v1';
const PRESETS_STORAGE_KEY = 'airloop_user_presets_v1';

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (Array.isArray(fallback)) {
      return Array.isArray(parsed) ? (parsed as T) : fallback;
    }
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

function saveJson(key: string, data: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Ignore quota/private-mode storage errors
  }
}

const initialState: WorkstationState = {
  activePage: 'stage',
  pageDirection: 1,
  poweredOn: false,
  isPlaying: false,
  genre: 'synthwave',
  scale: 'c_pentatonic',
  bpm: 112,
  quantizeEnabled: true,
  isOverdubbing: false,
  overdubNoteCount: 0,
  canUndoOverdub: false,
  overdubVersion: 0,
  drumGridVersion: 0,
  tracks: {
    drums: { id: 'drums', label: 'DRUMS', active: true, pattern: 0 },
    bass: { id: 'bass', label: 'BASS', active: true, pattern: 0 },
    chords: { id: 'chords', label: 'CHORDS', active: true, pattern: 0 },
    arp: { id: 'arp', label: 'ARP', active: true, pattern: 0 },
    perc: { id: 'perc', label: 'PERC', active: true, pattern: 0 },
    lead: { id: 'lead', label: 'LEAD', active: true, pattern: 0 },
  },
  fx: {
    filterNorm: 0.82,
    resonanceNorm: 0.24,
    reverbNorm: 0.32,
    driveNorm: 0.22,
    masterNorm: 0.82,
    beatDrop: false,
  },
  patch: {
    leadInstrument: 'handpan',
    leadOscType: 'sine',
    leadAttack: 0.005,
    leadDecay: 0.78,
    leadRelease: 1.95,
    delayWet: 0.24,
    swing: 0.04,
  },
  externalTrack: {
    loaded: false,
    title: '',
    isPlaying: false,
    currentTimeSec: 0,
    durationSec: 0,
    volume: 0.85,
    soloMode: true,
  },
  calibration:
    typeof window !== 'undefined'
      ? loadJson(CALIBRATION_STORAGE_KEY, DEFAULT_CALIBRATION)
      : DEFAULT_CALIBRATION,
  renderPrefs:
    typeof window !== 'undefined'
      ? loadJson(RENDER_STORAGE_KEY, DEFAULT_RENDER_PREFS)
      : DEFAULT_RENDER_PREFS,
  recordedTakes: [],
  userPresets:
    typeof window !== 'undefined' ? loadJson<SavedSessionPreset[]>(PRESETS_STORAGE_KEY, []) : [],
  viewMode: 'front',
  cameraStatus: 'off',
  cameraError: null,
  cameraCollapsed: false,
  airPlayMode: 'arp',
  isRecordingMix: false,
  recordingSeconds: 0,
  currentBeat: 0,
  currentStep: 0,
  toastMessage: null,
};

let state: WorkstationState = initialState;
const listeners = new Set<Listener>();
let toastTimer: number | null = null;

/** Shared 60fps mutable runtime telemetry (never triggers React renders). */
export const realtimeTelemetry = createInitialTelemetry();

function emit() {
  listeners.forEach((l) => l());
}

function setState(updater: (prev: WorkstationState) => WorkstationState) {
  const next = updater(state);
  if (next !== state) {
    state = next;
    emit();
  }
}

export const workstationStore = {
  getState: (): WorkstationState => state,

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  setActivePage(page: AppPageId) {
    setState((prev) => {
      if (prev.activePage === page) return prev;
      const oldIdx = PAGE_ORDER.indexOf(prev.activePage);
      const newIdx = PAGE_ORDER.indexOf(page);
      return {
        ...prev,
        activePage: page,
        pageDirection: newIdx >= oldIdx ? 1 : -1,
      };
    });
  },

  setPoweredOn(poweredOn: boolean) {
    setState((prev) => ({
      ...prev,
      poweredOn,
      isPlaying: poweredOn ? prev.isPlaying : false,
    }));
  },

  setPlaying(isPlaying: boolean) {
    setState((prev) => ({ ...prev, isPlaying }));
  },

  setGenre(genre: GenreId, defaultBpm?: number) {
    setState((prev) => ({
      ...prev,
      genre,
      bpm: defaultBpm ?? prev.bpm,
    }));
  },

  setScale(scale: ScaleId) {
    setState((prev) => ({ ...prev, scale }));
  },

  setBpm(bpm: number) {
    const clamped = Math.max(70, Math.min(150, Math.round(bpm)));
    setState((prev) => (prev.bpm === clamped ? prev : { ...prev, bpm: clamped }));
  },

  setQuantizeEnabled(quantizeEnabled: boolean) {
    setState((prev) => ({ ...prev, quantizeEnabled }));
  },

  setOverdubbing(isOverdubbing: boolean) {
    setState((prev) => ({ ...prev, isOverdubbing }));
  },

  setOverdubMeta(overdubNoteCount: number, canUndoOverdub: boolean) {
    setState((prev) => ({
      ...prev,
      overdubNoteCount,
      canUndoOverdub,
      overdubVersion: prev.overdubVersion + 1,
    }));
  },

  bumpDrumGridVersion() {
    setState((prev) => ({ ...prev, drumGridVersion: prev.drumGridVersion + 1 }));
  },

  toggleTrack(trackId: TrackId) {
    setState((prev) => ({
      ...prev,
      tracks: {
        ...prev.tracks,
        [trackId]: {
          ...prev.tracks[trackId],
          active: !prev.tracks[trackId].active,
        },
      },
    }));
  },

  setTrackState(trackId: TrackId, active: boolean, pattern: PatternIndex) {
    setState((prev) => ({
      ...prev,
      tracks: {
        ...prev.tracks,
        [trackId]: {
          ...prev.tracks[trackId],
          active,
          pattern,
        },
      },
    }));
  },

  cycleTrackPattern(trackId: TrackId) {
    setState((prev) => {
      const current = prev.tracks[trackId];
      const nextPattern = ((current.pattern + 1) % 3) as PatternIndex;
      return {
        ...prev,
        tracks: {
          ...prev.tracks,
          [trackId]: {
            ...current,
            active: true,
            pattern: nextPattern,
          },
        },
      };
    });
  },

  setFx(partial: Partial<FxState>) {
    setState((prev) => ({
      ...prev,
      fx: {
        ...prev.fx,
        ...partial,
      },
    }));
  },

  setPatch(partial: Partial<SynthPatchState>) {
    setState((prev) => ({
      ...prev,
      patch: {
        ...prev.patch,
        ...partial,
      },
    }));
  },

  setExternalTrack(partial: Partial<ExternalTrackState>) {
    setState((prev) => ({
      ...prev,
      externalTrack: {
        ...prev.externalTrack,
        ...partial,
      },
    }));
  },

  setCalibration(partial: Partial<GestureCalibration>) {
    setState((prev) => {
      const nextCal = { ...prev.calibration, ...partial };
      saveJson(CALIBRATION_STORAGE_KEY, nextCal);
      return { ...prev, calibration: nextCal };
    });
  },

  resetCalibration() {
    saveJson(CALIBRATION_STORAGE_KEY, DEFAULT_CALIBRATION);
    setState((prev) => ({ ...prev, calibration: { ...DEFAULT_CALIBRATION } }));
  },

  setRenderPrefs(partial: Partial<RenderPreferences>) {
    setState((prev) => {
      const nextPrefs = { ...prev.renderPrefs, ...partial };
      saveJson(RENDER_STORAGE_KEY, nextPrefs);
      return { ...prev, renderPrefs: nextPrefs };
    });
  },

  resetRenderPrefs() {
    saveJson(RENDER_STORAGE_KEY, DEFAULT_RENDER_PREFS);
    setState((prev) => ({ ...prev, renderPrefs: { ...DEFAULT_RENDER_PREFS } }));
  },

  addRecordedTake(take: RecordedTake) {
    setState((prev) => ({
      ...prev,
      recordedTakes: [take, ...prev.recordedTakes].slice(0, 12),
    }));
  },

  removeRecordedTake(id: string) {
    setState((prev) => {
      const target = prev.recordedTakes.find((t) => t.id === id);
      if (target) {
        try {
          URL.revokeObjectURL(target.url);
        } catch {
          // ignore
        }
      }
      return {
        ...prev,
        recordedTakes: prev.recordedTakes.filter((t) => t.id !== id),
      };
    });
  },

  saveUserPreset(preset: SavedSessionPreset) {
    setState((prev) => {
      const nextList = [preset, ...prev.userPresets.filter((p) => p.id !== preset.id)].slice(0, 12);
      saveJson(PRESETS_STORAGE_KEY, nextList);
      return { ...prev, userPresets: nextList };
    });
  },

  deleteUserPreset(id: string) {
    setState((prev) => {
      const nextList = prev.userPresets.filter((p) => p.id !== id);
      saveJson(PRESETS_STORAGE_KEY, nextList);
      return { ...prev, userPresets: nextList };
    });
  },

  setViewMode(viewMode: CameraViewMode) {
    setState((prev) => ({ ...prev, viewMode }));
  },

  setCameraStatus(cameraStatus: CameraTrackingStatus, cameraError: string | null = null) {
    setState((prev) => ({ ...prev, cameraStatus, cameraError }));
  },

  setCameraCollapsed(cameraCollapsed: boolean) {
    setState((prev) => ({ ...prev, cameraCollapsed }));
  },

  setAirPlayMode(airPlayMode: AirPlayMode) {
    setState((prev) => ({ ...prev, airPlayMode }));
  },

  setRecordingState(isRecordingMix: boolean, recordingSeconds = 0) {
    setState((prev) => ({ ...prev, isRecordingMix, recordingSeconds }));
  },

  setTransportStep(currentStep: number, currentBeat: number) {
    setState((prev) =>
      prev.currentStep === currentStep && prev.currentBeat === currentBeat
        ? prev
        : { ...prev, currentStep, currentBeat }
    );
  },

  showToast(message: string, durationMs = 2200) {
    if (toastTimer !== null) {
      window.clearTimeout(toastTimer);
    }
    setState((prev) => ({ ...prev, toastMessage: message }));
    toastTimer = window.setTimeout(() => {
      toastTimer = null;
      setState((prev) => ({ ...prev, toastMessage: null }));
    }, durationMs);
  },
};

export function useWorkstationStore<T>(selector: (s: WorkstationState) => T): T {
  return useSyncExternalStore(
    workstationStore.subscribe,
    () => selector(workstationStore.getState()),
    () => selector(initialState)
  );
}
