import { useMemo } from 'react';
import { Disc3, Pause, Play, RotateCcw, Trash2 } from 'lucide-react';
import { GENRE_LIST } from '../audio/presets';
import { LEAD_INSTRUMENT_LIST } from '../audio/instruments';
import { SCALE_LIST } from '../audio/scales';
import { InputController } from '../input/InputController';
import { GenreId, LeadInstrumentId, ScaleId, TrackId } from '../store/types';
import { useWorkstationStore } from '../store/useWorkstationStore';
import { StudioSelect, StudioSelectOption } from './StudioSelect';

interface BottomTrackBarProps {
  controller: InputController;
}

const TRACK_ORDER: TrackId[] = ['drums', 'bass', 'chords', 'arp', 'perc', 'lead'];
const PATTERN_NAMES = ['A', 'B', 'C'];

/**
 * Tactile 6-channel hardware console dock with machined StudioSelect controls,
 * backlit LED track switches, Alt/Right-click Solo, and Overdub phrase controls.
 */
export function BottomTrackBar({ controller }: BottomTrackBarProps) {
  const tracks = useWorkstationStore((s) => s.tracks);
  const genre = useWorkstationStore((s) => s.genre);
  const scale = useWorkstationStore((s) => s.scale);
  const leadInstrument = useWorkstationStore((s) => s.patch.leadInstrument);
  const overdubNoteCount = useWorkstationStore((s) => s.overdubNoteCount);
  const canUndoOverdub = useWorkstationStore((s) => s.canUndoOverdub);
  const isOverdubbing = useWorkstationStore((s) => s.isOverdubbing);
  const beatDrop = useWorkstationStore((s) => s.fx.beatDrop);
  const ext = useWorkstationStore((s) => s.externalTrack);

  const genreOptions = useMemo<StudioSelectOption<GenreId>[]>(
    () =>
      GENRE_LIST.map((g) => ({
        value: g.id,
        label: g.label,
        sublabel: `${g.defaultBpm} BPM · SWING ${Math.round(g.swing * 100)}%`,
      })),
    []
  );

  const instrumentOptions = useMemo<StudioSelectOption<LeadInstrumentId>[]>(
    () =>
      LEAD_INSTRUMENT_LIST.map((inst) => ({
        value: inst.id,
        label: inst.name,
        sublabel: `${inst.enName} · ${inst.tag}`,
      })),
    []
  );

  const scaleOptions = useMemo<StudioSelectOption<ScaleId>[]>(
    () =>
      SCALE_LIST.map((sc) => ({
        value: sc.id,
        label: sc.label,
        sublabel: sc.stringNotes.join(' · '),
      })),
    []
  );

  return (
    <div className="bottom-status-strip" role="region" aria-label="6 轨 Loop 与乐器音色快捷控台">
      {ext.loaded && (
        <>
          <button
            type="button"
            className={`hud-btn ${ext.isPlaying ? 'active' : ''}`}
            onClick={() => void controller.toggleExternalSongPlayback()}
            title={`外部流行歌：${ext.title}（点击播放/暂停）`}
          >
            <Disc3 size={13} className={ext.isPlaying ? 'spin-slow' : ''} aria-hidden="true" />
            <span className="ext-dock-label">{ext.title}</span>
            {ext.isPlaying ? <Pause size={11} aria-hidden="true" /> : <Play size={11} aria-hidden="true" />}
          </button>
          <span className="strip-divider" aria-hidden="true" />
        </>
      )}

      <StudioSelect
        value={genre}
        options={genreOptions}
        onChange={(v) => void controller.setGenre(v)}
        ariaLabel="快捷切换 6 套曲风"
        prefix="STYLE"
        align="up"
        compact
        title="切换曲风伴奏预设"
      />

      <StudioSelect
        value={leadInstrument}
        options={instrumentOptions}
        onChange={(v) => void controller.selectLeadInstrument(v)}
        ariaLabel="切换 6 种隔空绝配艺术乐器"
        prefix="INST"
        align="up"
        compact
        title="切换主旋律演奏乐器"
      />

      <StudioSelect
        value={scale}
        options={scaleOptions}
        onChange={(v) => controller.setScale(v)}
        ariaLabel="快捷切换和谐音阶"
        prefix="KEY"
        align="up"
        compact
        title="切换调式音阶（怎么弹都和谐）"
      />

      <span className="strip-divider" aria-hidden="true" />

      {TRACK_ORDER.map((id, idx) => {
        const tr = tracks[id];
        const isLead = id === 'lead';
        return (
          <div key={id} className={`track-unit ${tr.active ? 'active' : ''}`}>
            <button
              type="button"
              className="track-chip"
              aria-pressed={tr.active}
              aria-label={`开关 ${tr.label} 音轨（Alt+点击或右键独奏）`}
              title={`点击开关 ${tr.label} (快捷键 ${idx + 1}) · Alt+点击或右键独奏 Solo`}
              onClick={(e) => {
                if (e.altKey) {
                  void controller.soloTrack(id);
                } else {
                  void controller.toggleTrack(id);
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                void controller.soloTrack(id);
              }}
            >
              <span>{tr.label}</span>
              {isLead && overdubNoteCount > 0 && (
                <span className="track-note-count" title="已叠录音符数量">
                  {overdubNoteCount}
                </span>
              )}
            </button>

            {!isLead && (
              <button
                type="button"
                className="track-pat-btn"
                aria-label={`切换 ${tr.label} 律动变体`}
                title={`切换 Pattern A / B / C (快捷键 Shift+${idx + 1})`}
                onClick={() => void controller.cycleTrackPattern(id)}
              >
                {PATTERN_NAMES[tr.pattern]}
              </button>
            )}
          </div>
        );
      })}

      <span className="strip-divider" aria-hidden="true" />

      <button
        type="button"
        className={`hud-btn ${isOverdubbing ? 'recording' : ''}`}
        aria-pressed={isOverdubbing}
        title="开启/关闭 4 小节自动量化叠录 (快捷键 O)"
        onClick={() => void controller.toggleOverdub()}
      >
        <span className={`rec-dot ${isOverdubbing ? 'pulse' : ''}`} aria-hidden="true" />
        <span>OVERDUB</span>
      </button>

      {overdubNoteCount > 0 && (
        <>
          <button
            type="button"
            className="hud-btn ghost icon-only"
            disabled={!canUndoOverdub}
            aria-label="撤销上一段叠录 (Z)"
            title="撤销上一段叠录 (快捷键 Z)"
            onClick={() => controller.undoOverdub()}
          >
            <RotateCcw size={13} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="hud-btn ghost icon-only"
            aria-label="清空主旋律叠录"
            title="清空所有叠录"
            onClick={() => controller.clearOverdub()}
          >
            <Trash2 size={13} aria-hidden="true" />
          </button>
        </>
      )}

      {beatDrop && (
        <button
          type="button"
          className="hud-btn active"
          onClick={() => void controller.toggleBypassDrop()}
          title="点击或松开 B 键恢复全乐队"
        >
          DROP
        </button>
      )}
    </div>
  );
}
