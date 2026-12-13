import { BookOpen, RotateCcw, Trash2 } from 'lucide-react';
import { GENRE_LIST } from '../audio/presets';
import { InputController } from '../input/InputController';
import { GenreId, TrackId } from '../store/types';
import { useWorkstationStore } from '../store/useWorkstationStore';

interface BottomTrackBarProps {
  controller: InputController;
}

const TRACK_ORDER: TrackId[] = ['drums', 'bass', 'chords', 'lead'];
const PATTERN_NAMES = ['A', 'B', 'C'];

/**
 * Compact bottom-left track & pattern telemetry strip.
 * Lets users inspect active patterns at a glance or click/tap directly on touch devices.
 */
export function BottomTrackBar({ controller }: BottomTrackBarProps) {
  const tracks = useWorkstationStore((s) => s.tracks);
  const genre = useWorkstationStore((s) => s.genre);
  const overdubNoteCount = useWorkstationStore((s) => s.overdubNoteCount);
  const canUndoOverdub = useWorkstationStore((s) => s.canUndoOverdub);
  const isOverdubbing = useWorkstationStore((s) => s.isOverdubbing);
  const beatDrop = useWorkstationStore((s) => s.fx.beatDrop);

  return (
    <div className="bottom-status-strip" role="region" aria-label="Loop 音轨快捷状态">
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

      <button
        type="button"
        className="hud-btn"
        onClick={() => controller.setActivePage('academy')}
        title="打开新手手势教学与跟弹谱例"
      >
        <BookOpen size={12} aria-hidden="true" />
        <span>新手教学</span>
      </button>

      <span className="strip-divider" aria-hidden="true" />

      {TRACK_ORDER.map((id, idx) => {
        const tr = tracks[id];
        const isLead = id === 'lead';
        return (
          <div key={id} style={{ display: 'inline-flex', gap: '2px' }}>
            <button
              type="button"
              className={`track-chip ${tr.active ? 'active' : ''}`}
              aria-pressed={tr.active}
              aria-label={`开关 ${tr.label} 音轨`}
              onClick={() => void controller.toggleTrack(id)}
            >
              <span className="track-chip-dot" aria-hidden="true" />
              <span>
                {idx + 1} {tr.label}
              </span>
              {isLead && (
                <span className="track-chip-badge" title="已叠录音符数量">
                  {overdubNoteCount}
                </span>
              )}
            </button>

            {!isLead && (
              <button
                type="button"
                className="track-chip"
                aria-label={`切换 ${tr.label} 律动变体`}
                title="点击切换 Pattern A / B / C（也可右键 3D 按键）"
                onClick={() => void controller.cycleTrackPattern(id)}
              >
                <span className="track-chip-badge">{PATTERN_NAMES[tr.pattern]}</span>
              </button>
            )}
          </div>
        );
      })}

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
            className="hud-btn icon-only"
            disabled={!canUndoOverdub}
            aria-label="撤销上一段叠录"
            title="撤销上一段叠录"
            onClick={() => controller.undoOverdub()}
          >
            <RotateCcw size={12} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="hud-btn icon-only"
            aria-label="清空主旋律叠录"
            title="清空所有叠录"
            onClick={() => controller.clearOverdub()}
          >
            <Trash2 size={12} aria-hidden="true" />
          </button>
        </>
      )}

      {beatDrop && (
        <button
          type="button"
          className="hud-btn active"
          onClick={() => void controller.toggleBypassDrop()}
        >
          DROP ON
        </button>
      )}
    </div>
  );
}
