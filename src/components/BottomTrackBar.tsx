import { Disc3, Pause, Play, RotateCcw, Trash2 } from 'lucide-react';
import { GENRE_LIST } from '../audio/presets';
import { LEAD_INSTRUMENT_LIST } from '../audio/instruments';
import { InputController } from '../input/InputController';
import { GenreId, LeadInstrumentId, TrackId } from '../store/types';
import { useWorkstationStore } from '../store/useWorkstationStore';

interface BottomTrackBarProps {
  controller: InputController;
}

const TRACK_ORDER: TrackId[] = ['drums', 'bass', 'chords', 'arp', 'perc', 'lead'];
const PATTERN_NAMES = ['A', 'B', 'C'];

/**
 * Seamless unified 6-track + 8-instrument bottom console dock with zero nested box borders.
 */
export function BottomTrackBar({ controller }: BottomTrackBarProps) {
  const tracks = useWorkstationStore((s) => s.tracks);
  const genre = useWorkstationStore((s) => s.genre);
  const leadInstrument = useWorkstationStore((s) => s.patch.leadInstrument);
  const overdubNoteCount = useWorkstationStore((s) => s.overdubNoteCount);
  const canUndoOverdub = useWorkstationStore((s) => s.canUndoOverdub);
  const isOverdubbing = useWorkstationStore((s) => s.isOverdubbing);
  const beatDrop = useWorkstationStore((s) => s.fx.beatDrop);
  const ext = useWorkstationStore((s) => s.externalTrack);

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

      <select
        className="hud-select"
        aria-label="快捷切换 6 套曲风"
        value={genre}
        onChange={(e) => void controller.setGenre(e.target.value as GenreId)}
      >
        {GENRE_LIST.map((g) => (
          <option key={g.id} value={g.id}>
            {g.label}
          </option>
        ))}
      </select>

      <select
        className="hud-select"
        aria-label="切换 6 根铜弦演奏乐器音色"
        value={leadInstrument}
        onChange={(e) => void controller.selectLeadInstrument(e.target.value as LeadInstrumentId)}
        title="切换右侧 6 根铜弦的乐器音色（8 种精选乐器）"
      >
        {LEAD_INSTRUMENT_LIST.map((inst) => (
          <option key={inst.id} value={inst.id}>
            ♪ {inst.name}
          </option>
        ))}
      </select>

      <span className="strip-divider" aria-hidden="true" />

      {TRACK_ORDER.map((id) => {
        const tr = tracks[id];
        const isLead = id === 'lead';
        return (
          <div key={id} className={`track-unit ${tr.active ? 'active' : ''}`}>
            <button
              type="button"
              className="track-chip"
              aria-pressed={tr.active}
              aria-label={`开关 ${tr.label} 音轨`}
              onClick={() => void controller.toggleTrack(id)}
            >
              <span className="track-chip-dot" aria-hidden="true" />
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
                title="切换 Pattern A / B / C"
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
            aria-label="撤销上一段叠录"
            title="撤销上一段叠录"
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
        >
          DROP
        </button>
      )}
    </div>
  );
}
