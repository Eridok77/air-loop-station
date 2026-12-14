import { AudioEngine } from '../audio/AudioEngine';
import { GENRE_PRESETS } from '../audio/presets';
import { resolveLeadInstrument } from '../audio/instruments';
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
  private lastLeftEnsembleLayers: number | null = null;
  private lastAirPadIndex = -1;
  private lastAirNoteTimeMs = 0;
  private lastAirArpStep = -1;
  private airArpCycle = 0;
  private tapTimes: number[] = [];
  private preSoloSnapshot: Record<TrackId, boolean> | null = null;
  private momentaryDropActive = false;

  constructor() {
    this.audio = new AudioEngine(() => workstationStore.getState(), {
      onStepChange: (stepIndex, beatIndex) => {
        workstationStore.setTransportStep(stepIndex, beatIndex);
        this.onTransportSixteenthStep(stepIndex);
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

  mutateCurrentDrumGrid(): void {
    const s = workstationStore.getState();
    this.audio.mutateDrumGrid(s.genre, s.tracks.drums.pattern);
    workstationStore.bumpDrumGridVersion();
    workstationStore.showToast('GROOVE MUTATED · 点击 RESTORE 可还原');
  }

  async soloTrack(trackId: TrackId): Promise<void> {
    await this.ensureAudioUnlocked(true);
    const s = workstationStore.getState();
    const allIds: TrackId[] = ['drums', 'bass', 'chords', 'arp', 'perc', 'lead'];
    const isAlreadySolo =
      s.tracks[trackId].active &&
      allIds.every((id) => id === trackId || !s.tracks[id].active);

    if (isAlreadySolo) {
      allIds.forEach((id) => {
        const restore = this.preSoloSnapshot ? this.preSoloSnapshot[id] : true;
        workstationStore.setTrackState(id, restore, s.tracks[id].pattern);
      });
      this.preSoloSnapshot = null;
      workstationStore.showToast('SOLO RELEASED · ALL TRACKS RESTORED');
      return;
    }

    this.preSoloSnapshot = {
      drums: s.tracks.drums.active,
      bass: s.tracks.bass.active,
      chords: s.tracks.chords.active,
      arp: s.tracks.arp.active,
      perc: s.tracks.perc.active,
      lead: s.tracks.lead.active,
    };
    allIds.forEach((id) => {
      workstationStore.setTrackState(id, id === trackId, s.tracks[id].pattern);
    });
    workstationStore.showToast(`SOLO · ${s.tracks[trackId].label}（再次 Alt+点击 解除）`);
  }

  tapTempo(): void {
    const now = performance.now();
    // Reset tap window if gap > 2.2s
    if (this.tapTimes.length > 0 && now - this.tapTimes[this.tapTimes.length - 1] > 2200) {
      this.tapTimes = [];
    }
    this.tapTimes.push(now);
    if (this.tapTimes.length > 5) {
      this.tapTimes.shift();
    }
    if (this.tapTimes.length < 2) {
      workstationStore.showToast('TAP TEMPO · 继续按节拍点击…', 1100);
      return;
    }
    let totalGap = 0;
    for (let i = 1; i < this.tapTimes.length; i++) {
      totalGap += this.tapTimes[i] - this.tapTimes[i - 1];
    }
    const avgMs = totalGap / (this.tapTimes.length - 1);
    const computedBpm = Math.max(70, Math.min(150, Math.round(60000 / avgMs)));
    this.setBpm(computedBpm);
    workstationStore.showToast(`TAP TEMPO · ${computedBpm} BPM`, 1200);
  }

  async setMomentaryBeatDrop(active: boolean): Promise<void> {
    if (active === this.momentaryDropActive) return;
    await this.ensureAudioUnlocked(false);
    this.momentaryDropActive = active;
    workstationStore.setFx({ beatDrop: active });
    this.audio.applyFx({ beatDrop: active });
    if (active) {
      workstationStore.showToast('BEAT DROP HOLD · 松开 B 键瞬间爆发', 1200);
    }
  }

  async playKeyboardNote(noteIndex: number): Promise<void> {
    if (!workstationStore.getState().poweredOn) {
      await this.ensureAudioUnlocked(true);
    }
    const clamped = Math.max(0, Math.min(7, noteIndex));
    const registerHigh = clamped >= 4;
    const fingerIndex = clamped % 4;
    const res = this.audio.pluckFingerNote(fingerIndex, registerHigh, 0.9, true);
    realtimeTelemetry.activeStringIndex = res.stringIndex;
    this.visualPluckHandler?.(res.stringIndex, 0.92);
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
    const spec = resolveLeadInstrument(instrumentId);
    const nextPatch: Partial<SynthPatchState> = {
      leadInstrument: spec.id,
      leadOscType: spec.defaultOsc,
      leadAttack: spec.attack,
      leadDecay: spec.decay,
      leadRelease: spec.release,
    };
    workstationStore.setPatch(nextPatch);
    this.audio.applyPatch(nextPatch);
    // Audition a quick warm note so the user immediately hears the new instrument
    this.audio.pluckString(2, 0.82, false);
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
      this.lastLeftEnsembleLayers = null;
      this.lastAirPadIndex = -1;
      this.releaseAirBeatDropIfNeeded();
      realtimeTelemetry.filterHaloActive = false;
      realtimeTelemetry.rightHoverTarget = null;
      workstationStore.showToast('CAMERA TRACKING OFF');
    } else {
      await this.ensureAudioUnlocked(false);
      const started = await this.handTracker.start();
      if (started) {
        workstationStore.showToast('隔空合奏已开启 · 左手 1–5 指指挥 · 右手张掌轻移自动流淌旋律');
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

  private applyLeftEnsembleLayers(fingerCount: number): void {
    const s = workstationStore.getState();
    // Respect external MP3 solo mode so left hand doesn't unexpectedly turn built-in drums back on
    if (s.externalTrack.loaded && s.externalTrack.soloMode) return;

    const layers: TrackId[] = ['drums', 'bass', 'chords', 'arp', 'perc'];
    const labels = [
      '',
      '左手 1 指 · 极简鼓组',
      '左手 2 指 · 鼓 + 贝斯',
      '左手 3 指 · 鼓 + 贝斯 + 和弦',
      '左手 4 指 · 鼓 + 贝斯 + 和弦 + 琶音',
      '左手 5 指全张 · 全乐队满编爆发',
    ];

    for (let i = 0; i < layers.length; i++) {
      const tid = layers[i];
      const shouldBeActive = i < fingerCount;
      const cur = s.tracks[tid];
      if (cur && cur.active !== shouldBeActive) {
        workstationStore.setTrackState(tid, shouldBeActive, cur.pattern);
      }
    }
    if (labels[fingerCount]) {
      workstationStore.showToast(labels[fingerCount], 1500);
    }
  }

  private fireAirRibbonNote(padIndex: number, velocity: number, recordIfArmed: boolean): void {
    const state = workstationStore.getState();
    if (!state.poweredOn) {
      void this.ensureAudioUnlocked(true);
    }
    const clamped = Math.max(0, Math.min(7, padIndex));
    const res = this.audio.pluckString(clamped, velocity, recordIfArmed);
    realtimeTelemetry.activeStringIndex = res.padIndex;
    const density = realtimeTelemetry.rightHand.airDensity;
    const feel = density < 0.35 ? '舒缓' : density < 0.72 ? '流畅' : '流光琶音';
    realtimeTelemetry.rightHoverTarget = `PAD 0${res.padIndex + 1} · ${res.note}（${feel}）`;
    this.visualPluckHandler?.(res.padIndex, velocity);
  }

  /**
   * Beat-synced quantized Auto-Arp pulse triggered whenever the user holds an open right palm in view.
   * Horizontal hand position smoothly morphs cadence between 1/4 Slow, 1/8 Flow, and 1/16 Shimmer!
   */
  private onTransportSixteenthStep(stepIndex: number): void {
    const rh = realtimeTelemetry.rightHand;
    if (!rh.visible || !rh.airPlaying) return;
    if (stepIndex === this.lastAirArpStep) return;

    const density = rh.airDensity;
    const stride = density < 0.35 ? 4 : density < 0.72 ? 2 : 1;
    if (stepIndex % stride !== 0) return;

    const now = performance.now();
    const minGap = Math.max(65, workstationStore.getState().calibration.stringCooldownMs);
    if (now - this.lastAirNoteTimeMs < minGap) return;

    this.lastAirArpStep = stepIndex;
    this.lastAirNoteTimeMs = now;

    // Musical harmonic intervals orbiting the user's chosen height pad
    const offsets =
      density < 0.35
        ? [0, 0, 2, 0]
        : density < 0.72
        ? [0, 1, 0, 2]
        : [0, 1, 2, 1];
    const offset = offsets[this.airArpCycle % offsets.length];
    this.airArpCycle = (this.airArpCycle + 1) % 64;

    const targetPad = Math.max(0, Math.min(7, rh.airPadIndex + offset));
    const vel = 0.62 + density * 0.28;
    this.fireAirRibbonNote(targetPad, vel, true);
  }

  private handleAirHands(left: HandFrameState, right: HandFrameState, fps: number): void {
    realtimeTelemetry.leftHand = left;
    realtimeTelemetry.rightHand = right;
    realtimeTelemetry.visionFps = fps;

    // ── LEFT HAND: Ensemble Conductor (1–5 Fingers) + Fist Beat Drop + Gentle Air Brightness ──
    if (left.visible) {
      realtimeTelemetry.filterHaloActive = true;
      const heightNorm = Math.max(0, Math.min(1, 1 - left.y));
      // Keep lower bound warm and musical (0.38..1.0) so lowering hand never suffocates the mix
      const gentleFilter = 0.38 + heightNorm * 0.62;
      realtimeTelemetry.filterHaloLevel = gentleFilter;

      this.audio.applyFx({
        filterNorm: gentleFilter,
        reverbNorm: Math.max(0.22, Math.min(0.62, 0.24 + (1 - heightNorm) * 0.34)),
      });

      const now = performance.now();
      if (now - this.lastFilterStoreSync > 70) {
        this.lastFilterStoreSync = now;
        workstationStore.setFx({ filterNorm: gentleFilter });
      }

      if (left.fist) {
        if (!this.airBeatDropActive) {
          this.airBeatDropActive = true;
          workstationStore.setFx({ beatDrop: true });
          this.audio.applyFx({ beatDrop: true });
        }
      } else {
        if (this.airBeatDropActive) {
          this.releaseAirBeatDropIfNeeded();
        }
        if (
          left.fingerCount >= 1 &&
          left.fingerCount <= 5 &&
          left.fingerCount !== this.lastLeftEnsembleLayers
        ) {
          this.lastLeftEnsembleLayers = left.fingerCount;
          this.applyLeftEnsembleLayers(left.fingerCount);
        }
      }
    } else {
      realtimeTelemetry.filterHaloActive = false;
      this.lastLeftEnsembleLayers = null;
      this.releaseAirBeatDropIfNeeded();
    }

    // ── RIGHT HAND: Zero-Pinch Air Ribbon & Quantized Auto-Arp (Open Palm Plays, Fist Rests) ──
    if (right.visible && right.airPlaying) {
      const now = performance.now();
      const s = workstationStore.getState();
      const minGap = Math.max(70, s.calibration.stringCooldownMs);

      // Immediate responsive note whenever gliding hand vertically to a new harmonic pad
      if (right.airPadIndex !== this.lastAirPadIndex && now - this.lastAirNoteTimeMs >= minGap) {
        this.lastAirPadIndex = right.airPadIndex;
        this.lastAirNoteTimeMs = now;
        this.airArpCycle = 1;
        this.fireAirRibbonNote(right.airPadIndex, 0.72 + right.airDensity * 0.22, true);
      } else if (!s.isPlaying) {
        // Fallback gentle pulse even if Transport is paused so user still hears immediate feedback
        const intervalMs = right.airDensity < 0.35 ? 520 : right.airDensity < 0.72 ? 320 : 190;
        if (now - this.lastAirNoteTimeMs >= intervalMs) {
          this.lastAirNoteTimeMs = now;
          this.fireAirRibbonNote(right.airPadIndex, 0.7 + right.airDensity * 0.2, false);
        }
      }
    } else {
      this.lastAirPadIndex = -1;
      realtimeTelemetry.rightHoverTarget =
        right.visible && right.fist ? '轻握拳 · 静音休止（张掌继续演奏）' : null;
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
