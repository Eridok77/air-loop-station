import { AudioEngine } from '../audio/AudioEngine';
import { GENRE_PRESETS } from '../audio/presets';
import { LEAD_INSTRUMENTS } from '../audio/instruments';
import { HandTracker } from '../vision/HandTracker';
import {
  AppPageId,
  CameraViewMode,
  DrumRowId,
  GenreId,
  GestureCalibration,
  HandFrameState,
  KnobId,
  LeadInstrumentId,
  PatternIndex,
  RenderPreferences,
  SavedSessionPreset,
  ScaleId,
  SynthPatchState,
  TrackId,
} from '../store/types';
import { realtimeTelemetry, workstationStore } from '../store/useWorkstationStore';

/**
 * Unified Dual-Mode Input & Multi-Page Workstation Controller.
 */
export class InputController {
  public readonly audio: AudioEngine;
  public readonly handTracker: HandTracker;

  private visualPluckHandler: ((stringIndex: number, velocity: number) => void) | null = null;
  private airBeatDropActive = false;
  private recTimer: number | null = null;
  private lastFilterStoreSync = 0;

  constructor() {
    this.audio = new AudioEngine(() => workstationStore.getState(), {
      onStepChange: (stepIndex, beatIndex) => {
        workstationStore.setTransportStep(stepIndex, beatIndex);
      },
      onOverdubPluckVisual: (stringIndex, velocity) => {
        this.visualPluckHandler?.(stringIndex, velocity);
      },
      onOverdubMetaChange: (count, canUndo) => {
        workstationStore.setOverdubMeta(count, canUndo);
      },
      onExternalTrackTime: (currentTimeSec, durationSec) => {
        workstationStore.setExternalTrack({ currentTimeSec, durationSec });
      },
      onExternalTrackPlayState: (isPlaying) => {
        workstationStore.setExternalTrack({ isPlaying });
      },
    });

    this.handTracker = new HandTracker({
      onHandsUpdated: (left, right, fps) => this.handleAirHands(left, right, fps),
      onStatusChange: (status, error) => {
        workstationStore.setCameraStatus(status, error ?? null);
        if (error) {
          workstationStore.showToast(error, 3400);
        }
      },
      getCalibration: () => workstationStore.getState().calibration,
    });
  }

  setVisualPluckHandler(fn: ((stringIndex: number, velocity: number) => void) | null): void {
    this.visualPluckHandler = fn;
  }

  setActivePage(page: AppPageId): void {
    workstationStore.setActivePage(page);
  }

  async ensureAudioUnlocked(autoStartLoop = true): Promise<void> {
    const state = workstationStore.getState();
    await this.audio.ensureStarted();
    if (!state.poweredOn) {
      workstationStore.setPoweredOn(true);
      if (autoStartLoop) {
        this.audio.startPlayback();
        workstationStore.setPlaying(true);
      }
    }
  }

  async togglePowerPlayback(): Promise<void> {
    const state = workstationStore.getState();
    if (!state.poweredOn) {
      await this.ensureAudioUnlocked(true);
      workstationStore.showToast('POWER ON · LOOP RUNNING');
      return;
    }

    if (state.isPlaying) {
      this.audio.stopPlayback();
      workstationStore.setPlaying(false);
      workstationStore.showToast('TRANSPORT PAUSED');
    } else {
      this.audio.startPlayback();
      workstationStore.setPlaying(true);
      workstationStore.showToast('TRANSPORT PLAYING');
    }
  }

  async toggleBypassDrop(): Promise<void> {
    await this.ensureAudioUnlocked(false);
    const nextDrop = !workstationStore.getState().fx.beatDrop;
    workstationStore.setFx({ beatDrop: nextDrop });
    this.audio.applyFx({ beatDrop: nextDrop });
    workstationStore.showToast(nextDrop ? 'BEAT DROP · BACKING MUTED' : 'BEAT RESTORED');
  }

  async toggleOverdub(): Promise<void> {
    await this.ensureAudioUnlocked(true);
    const next = !workstationStore.getState().isOverdubbing;
    workstationStore.setOverdubbing(next);
    workstationStore.showToast(
      next ? 'OVERDUB ARMED · STRUM STRINGS TO RECORD' : 'OVERDUB STOPPED'
    );
  }

  async toggleTrack(trackId: TrackId): Promise<void> {
    await this.ensureAudioUnlocked(true);
    workstationStore.toggleTrack(trackId);
    const tr = workstationStore.getState().tracks[trackId];
    workstationStore.showToast(`${tr.label} ${tr.active ? 'ON' : 'MUTED'}`);
  }

  async setTrackPattern(trackId: TrackId, pattern: PatternIndex): Promise<void> {
    await this.ensureAudioUnlocked(true);
    workstationStore.setTrackState(trackId, true, pattern);
    const tr = workstationStore.getState().tracks[trackId];
    const letters = ['A', 'B', 'C'];
    workstationStore.showToast(`${tr.label} · PATTERN ${letters[pattern]}`);
  }

  async cycleTrackPattern(trackId: TrackId): Promise<void> {
    await this.ensureAudioUnlocked(true);
    if (trackId === 'lead') {
      this.undoOverdub();
      return;
    }
    workstationStore.cycleTrackPattern(trackId);
    const tr = workstationStore.getState().tracks[trackId];
    const letters = ['A', 'B', 'C'];
    workstationStore.showToast(`${tr.label} · PATTERN ${letters[tr.pattern]}`);
  }

  async toggleDrumStep(step16: number, row: DrumRowId): Promise<void> {
    await this.ensureAudioUnlocked(true);
    const s = workstationStore.getState();
    this.audio.toggleDrumStep(s.genre, s.tracks.drums.pattern, step16, row);
    workstationStore.bumpDrumGridVersion();
  }

  resetCurrentDrumGrid(): void {
    const s = workstationStore.getState();
    this.audio.resetDrumGrid(s.genre, s.tracks.drums.pattern);
    workstationStore.bumpDrumGridVersion();
    workstationStore.showToast('DRUM PATTERN RESTORED');
  }

  clearCurrentDrumGrid(): void {
    const s = workstationStore.getState();
    this.audio.clearDrumGrid(s.genre, s.tracks.drums.pattern);
    workstationStore.bumpDrumGridVersion();
    workstationStore.showToast('DRUM PATTERN CLEARED');
  }

  async toggleLeadRollNote(step64: number, stringIndex: number): Promise<void> {
    await this.ensureAudioUnlocked(true);
    this.audio.toggleOverdubStepNote(step64, stringIndex);
  }

  async setGenre(genre: GenreId): Promise<void> {
    await this.ensureAudioUnlocked(false);
    const preset = GENRE_PRESETS[genre];
    workstationStore.setGenre(genre, preset.defaultBpm);
    workstationStore.setPatch({
      leadOscType: preset.leadOscType,
      leadDecay: preset.leadDecay,
      leadRelease: preset.leadRelease,
      swing: preset.swing,
    });
    this.audio.applyGenreTimbres(genre);
    this.audio.setBpm(preset.defaultBpm);
    workstationStore.bumpDrumGridVersion();
    workstationStore.showToast(`PRESET · ${preset.label} (${preset.defaultBpm} BPM)`);
  }

  setScale(scale: ScaleId): void {
    workstationStore.setScale(scale);
  }

  setBpm(bpm: number): void {
    workstationStore.setBpm(bpm);
    this.audio.setBpm(workstationStore.getState().bpm);
  }

  toggleQuantize(): void {
    const next = !workstationStore.getState().quantizeEnabled;
    workstationStore.setQuantizeEnabled(next);
    workstationStore.showToast(next ? 'AUTO-QUANTIZE 1/16 ON' : 'QUANTIZE FREE');
  }

  async selectLeadInstrument(instrumentId: LeadInstrumentId): Promise<void> {
    await this.ensureAudioUnlocked(false);
    const spec = LEAD_INSTRUMENTS[instrumentId];
    const nextPatch: Partial<SynthPatchState> = {
      leadInstrument: instrumentId,
      leadOscType: spec.defaultOsc,
      leadAttack: spec.attack,
      leadDecay: spec.decay,
      leadRelease: spec.release,
    };
    workstationStore.setPatch(nextPatch);
    this.audio.applyPatch(nextPatch);
    // Audition a quick warm chordal string pluck so the user immediately hears the new instrument!
    this.audio.pluckString(3, 0.78, false);
    workstationStore.showToast(`INSTRUMENT · ${spec.name} (${spec.enName})`);
  }

  async updatePatch(partial: Partial<SynthPatchState>): Promise<void> {
    await this.ensureAudioUnlocked(false);
    workstationStore.setPatch(partial);
    this.audio.applyPatch(partial);
  }

  updateCalibration(partial: Partial<GestureCalibration>): void {
    workstationStore.setCalibration(partial);
  }

  resetCalibration(): void {
    workstationStore.resetCalibration();
    workstationStore.showToast('手势灵敏度已恢复默认校准');
  }

  updateRenderPrefs(partial: Partial<RenderPreferences>): void {
    workstationStore.setRenderPrefs(partial);
  }

  resetRenderPrefs(): void {
    workstationStore.resetRenderPrefs();
    workstationStore.showToast('渲染与灯光设置已恢复默认');
  }

  async applySessionPreset(preset: SavedSessionPreset, includeDemoLead = true): Promise<void> {
    await this.ensureAudioUnlocked(true);
    workstationStore.setGenre(preset.genre, preset.bpm);
    workstationStore.setScale(preset.scale);
    workstationStore.setFx(preset.fx);
    workstationStore.setPatch(preset.patch);
    (['drums', 'bass', 'chords', 'arp', 'perc', 'lead'] as TrackId[]).forEach((tid) => {
      const cfg = preset.tracks[tid];
      if (cfg) {
        workstationStore.setTrackState(tid, cfg.active, cfg.pattern);
      } else {
        // Default ARP & PERC on when loading tracks that didn't explicitly override them
        workstationStore.setTrackState(tid, true, 0);
      }
    });

    this.audio.applyGenreTimbres(preset.genre);
    this.audio.applyPatch(preset.patch);
    this.audio.applyFx(preset.fx);
    this.audio.setBpm(preset.bpm);
    if (includeDemoLead) {
      this.audio.loadDemoLeadNotes(preset.demoLeadNotes);
    } else {
      this.audio.clearOverdub();
    }
    workstationStore.bumpDrumGridVersion();
    workstationStore.showToast(`LOADED TRACK · ${preset.name}`);
  }

  saveCurrentSessionPreset(name: string): void {
    const trimmed = name.trim();
    if (!trimmed) return;
    const s = workstationStore.getState();
    const entry: SavedSessionPreset = {
      id: `user_${Date.now()}`,
      name: trimmed.toUpperCase(),
      description: `${GENRE_PRESETS[s.genre].label} · ${s.bpm} BPM · 自定义工作站快照`,
      genre: s.genre,
      scale: s.scale,
      bpm: s.bpm,
      fx: { ...s.fx, beatDrop: false },
      patch: { ...s.patch },
      tracks: {
        drums: { active: s.tracks.drums.active, pattern: s.tracks.drums.pattern },
        bass: { active: s.tracks.bass.active, pattern: s.tracks.bass.pattern },
        chords: { active: s.tracks.chords.active, pattern: s.tracks.chords.pattern },
        arp: { active: s.tracks.arp.active, pattern: s.tracks.arp.pattern },
        perc: { active: s.tracks.perc.active, pattern: s.tracks.perc.pattern },
        lead: { active: s.tracks.lead.active, pattern: s.tracks.lead.pattern },
      },
    };
    workstationStore.saveUserPreset(entry);
    workstationStore.showToast(`SAVED SNAPSHOT · ${entry.name}`);
  }

  deleteUserPreset(id: string): void {
    workstationStore.deleteUserPreset(id);
    workstationStore.showToast('已删除自定义快照');
  }

  handleKnobChange(knobId: KnobId, norm: number): void {
    const clamped = Math.max(0, Math.min(1, norm));
    switch (knobId) {
      case 'filter':
        workstationStore.setFx({ filterNorm: clamped });
        this.audio.applyFx({ filterNorm: clamped });
        realtimeTelemetry.filterHaloLevel = clamped;
        break;
      case 'resonance':
        workstationStore.setFx({ resonanceNorm: clamped });
        this.audio.applyFx({ resonanceNorm: clamped });
        break;
      case 'reverb':
        workstationStore.setFx({ reverbNorm: clamped });
        this.audio.applyFx({ reverbNorm: clamped });
        break;
      case 'drive':
        workstationStore.setFx({ driveNorm: clamped });
        this.audio.applyFx({ driveNorm: clamped });
        break;
      case 'master':
        workstationStore.setFx({ masterNorm: clamped });
        this.audio.applyFx({ masterNorm: clamped });
        break;
      case 'tempo': {
        const bpm = Math.round(70 + clamped * 80);
        this.setBpm(bpm);
        break;
      }
    }
  }

  async handleStringPluck(stringIndex: number, velocity: number): Promise<void> {
    if (!workstationStore.getState().poweredOn) {
      await this.ensureAudioUnlocked(true);
    }
    this.audio.pluckString(stringIndex, velocity, true);
  }

  undoOverdub(): void {
    const ok = this.audio.undoOverdub();
    workstationStore.showToast(ok ? 'UNDO LAST OVERDUB PHRASE' : 'NO OVERDUB NOTES TO UNDO');
  }

  clearOverdub(): void {
    this.audio.clearOverdub();
    workstationStore.showToast('LEAD OVERDUB CLEARED');
  }

  setViewMode(mode: CameraViewMode): void {
    workstationStore.setViewMode(mode);
  }

  async importExternalSong(file: File): Promise<void> {
    const title = await this.audio.loadExternalAudioFile(file);
    workstationStore.setPoweredOn(true);
    const soloMode = workstationStore.getState().externalTrack.soloMode;
    workstationStore.setExternalTrack({
      loaded: true,
      title,
      isPlaying: true,
    });
    if (soloMode) {
      (['drums', 'bass', 'chords', 'arp', 'perc'] as TrackId[]).forEach((tid) => {
        const cur = workstationStore.getState().tracks[tid];
        workstationStore.setTrackState(tid, false, cur.pattern);
      });
    }
    workstationStore.showToast(`EXTERNAL DECK · ${title}`);
  }

  async toggleExternalSongPlayback(): Promise<void> {
    const ext = workstationStore.getState().externalTrack;
    if (!ext.loaded) return;
    if (ext.isPlaying) {
      this.audio.pauseExternalTrack();
    } else {
      await this.audio.playExternalTrack();
    }
  }

  seekExternalSong(sec: number): void {
    this.audio.seekExternalTrack(sec);
  }

  setExternalSongVolume(norm: number): void {
    const v = Math.max(0, Math.min(1, norm));
    workstationStore.setExternalTrack({ volume: v });
    this.audio.setExternalTrackVolume(v);
  }

  toggleExternalSoloMode(): void {
    const nextSolo = !workstationStore.getState().externalTrack.soloMode;
    workstationStore.setExternalTrack({ soloMode: nextSolo });
    if (workstationStore.getState().externalTrack.loaded) {
      (['drums', 'bass', 'chords', 'arp', 'perc'] as TrackId[]).forEach((tid) => {
        const cur = workstationStore.getState().tracks[tid];
        workstationStore.setTrackState(tid, !nextSolo, cur.pattern);
      });
    }
    workstationStore.showToast(
      nextSolo ? '纯外部流行歌模式（内置鼓/贝斯已静音）' : '混音叠加模式（外部歌 + 内置 Loop 共鸣）'
    );
  }

  ejectExternalSong(): void {
    this.audio.unloadExternalTrack();
    workstationStore.setExternalTrack({
      loaded: false,
      title: '',
      isPlaying: false,
      currentTimeSec: 0,
      durationSec: 0,
    });
    // Restore built-in tracks when ejecting external song
    (['drums', 'bass', 'chords', 'arp', 'perc'] as TrackId[]).forEach((tid) => {
      const cur = workstationStore.getState().tracks[tid];
      workstationStore.setTrackState(tid, true, cur.pattern);
    });
    workstationStore.showToast('已弹出外部音频，恢复内置 Loop');
  }

  async toggleCamera(): Promise<void> {
    const status = workstationStore.getState().cameraStatus;
    if (status === 'active' || status === 'loading') {
      this.handTracker.stop();
      this.releaseAirBeatDropIfNeeded();
      realtimeTelemetry.filterHaloActive = false;
      workstationStore.showToast('CAMERA TRACKING OFF');
    } else {
      await this.ensureAudioUnlocked(false);
      const started = await this.handTracker.start();
      if (started) {
        workstationStore.showToast('CAM TRACKING ACTIVE · LEFT=FX · RIGHT=STRINGS');
      }
    }
  }

  async toggleMixRecording(): Promise<void> {
    await this.ensureAudioUnlocked(true);
    const state = workstationStore.getState();

    if (!state.isRecordingMix) {
      const ok = await this.audio.startMixRecording();
      if (!ok) {
        workstationStore.showToast('当前浏览器不支持音频流录制');
        return;
      }
      workstationStore.setRecordingState(true, 0);
      workstationStore.showToast('RECORDING MASTER MIX...');
      this.recTimer = window.setInterval(() => {
        workstationStore.setRecordingState(true, this.audio.getMixRecordingSeconds());
      }, 400);
    } else {
      if (this.recTimer !== null) {
        window.clearInterval(this.recTimer);
        this.recTimer = null;
      }
      const finished = await this.audio.stopMixRecording();
      workstationStore.setRecordingState(false, 0);
      if (finished) {
        const s = workstationStore.getState();
        workstationStore.addRecordedTake({
          id: `take_${Date.now()}`,
          filename: finished.filename,
          url: finished.url,
          durationSec: finished.durationSec,
          createdAt: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
          genre: s.genre,
          bpm: s.bpm,
        });
        workstationStore.showToast(`SAVED TO VAULT · ${finished.filename}`);
      } else {
        workstationStore.showToast('MIX RECORDING STOPPED');
      }
    }
  }

  private handleAirHands(left: HandFrameState, right: HandFrameState, fps: number): void {
    realtimeTelemetry.leftHand = left;
    realtimeTelemetry.rightHand = right;
    realtimeTelemetry.visionFps = fps;

    if (left.visible) {
      realtimeTelemetry.filterHaloActive = true;
      const heightNorm = Math.max(0, Math.min(1, 1 - left.y));
      realtimeTelemetry.filterHaloLevel = heightNorm;

      this.audio.applyFx({
        filterNorm: heightNorm,
        reverbNorm: Math.max(0.18, Math.min(0.68, 0.22 + (1 - heightNorm) * 0.38)),
      });

      const now = performance.now();
      if (now - this.lastFilterStoreSync > 65) {
        this.lastFilterStoreSync = now;
        workstationStore.setFx({ filterNorm: heightNorm });
      }

      if (left.fist && !this.airBeatDropActive) {
        this.airBeatDropActive = true;
        workstationStore.setFx({ beatDrop: true });
        this.audio.applyFx({ beatDrop: true });
      } else if (!left.fist && this.airBeatDropActive) {
        this.releaseAirBeatDropIfNeeded();
      }
    } else {
      realtimeTelemetry.filterHaloActive = false;
      this.releaseAirBeatDropIfNeeded();
    }
  }

  private releaseAirBeatDropIfNeeded(): void {
    if (this.airBeatDropActive) {
      this.airBeatDropActive = false;
      workstationStore.setFx({ beatDrop: false });
      this.audio.applyFx({ beatDrop: false });
    }
  }

  onStageFrameTick(): void {
    this.audio.updateTelemetry(realtimeTelemetry);
  }

  dispose(): void {
    if (this.recTimer !== null) {
      window.clearInterval(this.recTimer);
      this.recTimer = null;
    }
    this.handTracker.dispose();
    this.audio.dispose();
  }
}
