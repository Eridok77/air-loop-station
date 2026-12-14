import { useMemo } from 'react';
import { Dices, Magnet, RotateCcw, Trash2 } from 'lucide-react';
import { GENRE_LIST } from '../audio/presets';
import { LEAD_INSTRUMENT_LIST } from '../audio/instruments';
import { SCALES, SCALE_LIST } from '../audio/scales';
import { InputController } from '../input/InputController';
import {
  DrumRowId,
  GenreId,
  LeadInstrumentId,
  LeadOscType,
  PatternIndex,
  ScaleId,
} from '../store/types';
import { useWorkstationStore } from '../store/useWorkstationStore';
import { OscilloscopeCanvas } from './OscilloscopeCanvas';
import { StudioSelect, StudioSelectOption } from './StudioSelect';

interface PatchSequencerPageProps {
  controller: InputController;
}

const DRUM_ROWS: { id: DrumRowId; label: string }[] = [
  { id: 'openHat', label: 'OP HAT' },
  { id: 'hat', label: 'CL HAT' },
  { id: 'snare', label: 'SNARE' },
  { id: 'kick', label: 'KICK' },
];

const OSC_TYPES: { id: LeadOscType; label: string }[] = [
  { id: 'triangle', label: 'TRI' },
  { id: 'sine', label: 'SINE' },
  { id: 'sawtooth', label: 'SAW' },
  { id: 'fatsawtooth', label: 'FAT' },
];

const PAT_LABELS = ['A', 'B', 'C'];

export function PatchSequencerPage({ controller }: PatchSequencerPageProps) {
  const genre = useWorkstationStore((s) => s.genre);
  const scale = useWorkstationStore((s) => s.scale);
  const quantizeEnabled = useWorkstationStore((s) => s.quantizeEnabled);
  const tracks = useWorkstationStore((s) => s.tracks);
  const fx = useWorkstationStore((s) => s.fx);
  const patch = useWorkstationStore((s) => s.patch);
  const currentStep = useWorkstationStore((s) => s.currentStep);
  const isPlaying = useWorkstationStore((s) => s.isPlaying);
  const canUndoOverdub = useWorkstationStore((s) => s.canUndoOverdub);
  const overdubNoteCount = useWorkstationStore((s) => s.overdubNoteCount);
  useWorkstationStore((s) => s.drumGridVersion);
  useWorkstationStore((s) => s.overdubVersion);

  const genreOptions = useMemo<StudioSelectOption<GenreId>[]>(
    () =>
      GENRE_LIST.map((g) => ({
        value: g.id,
        label: g.label,
        sublabel: `${g.defaultBpm} BPM · SWING ${Math.round(g.swing * 100)}%`,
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

  const drumGrid = controller.audio.getDrumGrid(genre, tracks.drums.pattern);
  const leadNotes = controller.audio.getOverdubNotes();
  const leadNoteSet = new Set(leadNotes.map((n) => `${n.step}:${n.stringIndex}`));
  const scaleNotes = SCALES[scale].stringNotes;
  const activeStep16 = currentStep % 16;

  return (
    <div className="studio-page-content">
      <div className="page-header-row">
        <div>
          <span className="page-eyebrow">STEP SEQUENCER &amp; SYNTHESIS RACK</span>
          <h1 className="page-title">编曲步进器与音色工坊</h1>
          <p className="page-subtitle">
            实时编排 16 步鼓点、64 步主音叠录与模拟合成器推子（双击任意推子可恢复甜蜜点默认值）
          </p>
        </div>

        <div className="page-header-actions">
          <StudioSelect
            value={genre}
            options={genreOptions}
            onChange={(v) => void controller.setGenre(v)}
            ariaLabel="音乐曲风切换"
            prefix="STYLE"
          />

          <StudioSelect
            value={scale}
            options={scaleOptions}
            onChange={(v) => controller.setScale(v)}
            ariaLabel="选择调式音阶"
            prefix="SCALE"
          />

          <button
            type="button"
            className={`hud-btn ${quantizeEnabled ? 'active' : ''}`}
            aria-pressed={quantizeEnabled}
            onClick={() => controller.toggleQuantize()}
          >
            <Magnet size={13} aria-hidden="true" />
            <span>Q 1/16</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Rack Layout */}
      <div className="studio-grid-2col">
        {/* Left Column: 16-Step Drum Matrix + 64-Step Lead Piano Roll */}
        <div className="studio-stack">
          <section className="rack-card">
            <div className="rack-card-header">
              <div className="rack-card-title-group">
                <h2 className="rack-title">16-STEP DRUM MATRIX</h2>
                <div className="segmented" role="group" aria-label="鼓组 Pattern 切换">
                  {([0, 1, 2] as PatternIndex[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={`segmented-btn ${tracks.drums.pattern === p ? 'active' : ''}`}
                      onClick={() => void controller.setTrackPattern('drums', p)}
                    >
                      PAT {PAT_LABELS[p]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rack-actions">
                <button
                  type="button"
                  className="hud-btn"
                  title="生成一套保留底鼓军鼓骨架的全新律动变奏"
                  onClick={() => controller.mutateCurrentDrumGrid()}
                >
                  <Dices size={12} aria-hidden="true" />
                  <span>MUTATE 变奏</span>
                </button>
                <button
                  type="button"
                  className="hud-btn ghost"
                  onClick={() => controller.resetCurrentDrumGrid()}
                >
                  <RotateCcw size={12} aria-hidden="true" />
                  <span>RESTORE</span>
                </button>
                <button
                  type="button"
                  className="hud-btn ghost"
                  onClick={() => controller.clearCurrentDrumGrid()}
                >
                  <Trash2 size={12} aria-hidden="true" />
                  <span>CLEAR</span>
                </button>
              </div>
            </div>

            <div className="drum-matrix" role="grid" aria-label="16 步鼓机编排网格">
              <div className="drum-ruler" aria-hidden="true">
                <span />
                <div className="drum-ruler-steps">
                  {Array.from({ length: 16 }).map((_, stepIdx) => (
                    <span
                      key={stepIdx}
                      className={`drum-step-num ${stepIdx % 4 === 0 ? 'beat' : ''}`}
                    >
                      {String(stepIdx + 1).padStart(2, '0')}
                    </span>
                  ))}
                </div>
              </div>

              {DRUM_ROWS.map((row) => (
                <div key={row.id} className="drum-row" role="row">
                  <span className="drum-row-label">{row.label}</span>
                  <div className="drum-steps">
                    {Array.from({ length: 16 }).map((_, stepIdx) => {
                      const active = Boolean(drumGrid[stepIdx]?.[row.id]);
                      const isPlayhead = isPlaying && activeStep16 === stepIdx;
                      const isDownbeat = stepIdx % 4 === 0;
                      const isGroupAlt = Math.floor(stepIdx / 4) % 2 === 1;
                      return (
                        <button
                          key={stepIdx}
                          type="button"
                          className={`step-pad ${active ? 'on' : ''} ${
                            isPlayhead ? 'playhead' : ''
                          } ${isDownbeat ? 'downbeat' : ''} ${isGroupAlt ? 'group-alt' : ''}`}
                          aria-pressed={active}
                          aria-label={`${row.label} 第 ${stepIdx + 1} 步`}
                          onClick={() => void controller.toggleDrumStep(stepIdx, row.id)}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rack-card">
            <div className="rack-card-header">
              <div className="rack-card-title-group">
                <h2 className="rack-title">64-STEP LEAD OVERDUB ROLL</h2>
                <span className="rack-meta-badge">{overdubNoteCount} NOTES</span>
              </div>
              <div className="rack-actions">
                <button
                  type="button"
                  className="hud-btn ghost"
                  disabled={!canUndoOverdub}
                  onClick={() => controller.undoOverdub()}
                >
                  <RotateCcw size={12} aria-hidden="true" />
                  <span>UNDO</span>
                </button>
                <button
                  type="button"
                  className="hud-btn ghost"
                  disabled={overdubNoteCount === 0}
                  onClick={() => controller.clearOverdub()}
                >
                  <Trash2 size={12} aria-hidden="true" />
                  <span>CLEAR</span>
                </button>
              </div>
            </div>

            <div className="lead-roll-scroll">
              <div className="lead-roll-grid" role="grid" aria-label="64 步 6 弦主旋律编排">
                <div className="lead-bar-ruler" aria-hidden="true">
                  <span />
                  <span className="lead-bar-mark">BAR 01</span>
                  <span className="lead-bar-mark">BAR 02</span>
                  <span className="lead-bar-mark">BAR 03</span>
                  <span className="lead-bar-mark">BAR 04</span>
                </div>
                {[5, 4, 3, 2, 1, 0].map((stringIdx) => (
                  <div key={stringIdx} className="lead-roll-row" role="row">
                    <button
                      type="button"
                      className="lead-note-label"
                      onClick={() => void controller.handleStringPluck(stringIdx, 0.85)}
                      title="点击试听该琴弦音高"
                    >
                      S{stringIdx + 1} · {scaleNotes[stringIdx]}
                    </button>
                    <div className="lead-roll-steps">
                      {Array.from({ length: 64 }).map((_, st) => {
                        const on = leadNoteSet.has(`${st}:${stringIdx}`);
                        const isHead = isPlaying && currentStep === st;
                        const isBarStart = st % 16 === 0;
                        return (
                          <button
                            key={st}
                            type="button"
                            className={`roll-cell ${on ? 'on' : ''} ${isHead ? 'playhead' : ''} ${
                              isBarStart ? 'bar-start' : ''
                            }`}
                            aria-pressed={on}
                            aria-label={`弦 ${stringIdx + 1} 第 ${st + 1} 步`}
                            onClick={() => void controller.toggleLeadRollNote(st, stringIdx)}
                          />
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Live Oscilloscope + Analog Synth Patch & Master FX */}
        <div className="studio-stack">
          <section className="rack-card">
            <div className="rack-card-header">
              <h2 className="rack-title">ANALOG OSCILLOSCOPE</h2>
              <span className="rack-meta-badge">LIVE MASTER BUS</span>
            </div>
            <OscilloscopeCanvas height={106} />
          </section>

          <section className="rack-card">
            <div className="rack-card-header">
              <h2 className="rack-title">LEAD INSTRUMENT RACK</h2>
              <div className="segmented" role="group" aria-label="微调波形">
                {OSC_TYPES.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    className={`segmented-btn ${patch.leadOscType === o.id ? 'active' : ''}`}
                    aria-pressed={patch.leadOscType === o.id}
                    onClick={() => void controller.updatePatch({ leadOscType: o.id })}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="instrument-grid" role="group" aria-label="选择 6 种隔空绝配乐器">
              {LEAD_INSTRUMENT_LIST.map((inst) => (
                <button
                  key={inst.id}
                  type="button"
                  className={`instrument-card ${patch.leadInstrument === inst.id ? 'active' : ''}`}
                  aria-pressed={patch.leadInstrument === inst.id}
                  onClick={() => void controller.selectLeadInstrument(inst.id as LeadInstrumentId)}
                >
                  <strong>{inst.name}</strong>
                  <span>{inst.tag}</span>
                </button>
              ))}
            </div>

            <div className="slider-grid">
              <label className="studio-slider-row" title="双击恢复默认起音">
                <div className="studio-slider-meta">
                  <span>ATTACK 起音</span>
                  <span>{Math.round(patch.leadAttack * 1000)} ms</span>
                </div>
                <input
                  type="range"
                  min={0.002}
                  max={0.14}
                  step={0.002}
                  value={patch.leadAttack}
                  onDoubleClick={() => void controller.updatePatch({ leadAttack: 0.005 })}
                  onChange={(e) =>
                    void controller.updatePatch({ leadAttack: Number(e.target.value) })
                  }
                />
              </label>

              <label className="studio-slider-row" title="双击恢复默认衰减">
                <div className="studio-slider-meta">
                  <span>DECAY 衰减</span>
                  <span>{patch.leadDecay.toFixed(2)} s</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1.2}
                  step={0.02}
                  value={patch.leadDecay}
                  onDoubleClick={() => void controller.updatePatch({ leadDecay: 0.78 })}
                  onChange={(e) =>
                    void controller.updatePatch({ leadDecay: Number(e.target.value) })
                  }
                />
              </label>

              <label className="studio-slider-row" title="双击恢复默认释音">
                <div className="studio-slider-meta">
                  <span>RELEASE 释音</span>
                  <span>{patch.leadRelease.toFixed(2)} s</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={2.4}
                  step={0.05}
                  value={patch.leadRelease}
                  onDoubleClick={() => void controller.updatePatch({ leadRelease: 1.95 })}
                  onChange={(e) =>
                    void controller.updatePatch({ leadRelease: Number(e.target.value) })
                  }
                />
              </label>

              <label className="studio-slider-row" title="双击恢复默认磁带延迟">
                <div className="studio-slider-meta">
                  <span>TAPE DELAY 磁带延迟</span>
                  <span>{Math.round(patch.delayWet * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.65}
                  step={0.01}
                  value={patch.delayWet}
                  onDoubleClick={() => void controller.updatePatch({ delayWet: 0.24 })}
                  onChange={(e) =>
                    void controller.updatePatch({ delayWet: Number(e.target.value) })
                  }
                />
              </label>

              <label className="studio-slider-row" title="双击恢复默认摇摆度">
                <div className="studio-slider-meta">
                  <span>GROOVE SWING 摇摆度</span>
                  <span>{Math.round(patch.swing * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.35}
                  step={0.01}
                  value={patch.swing}
                  onDoubleClick={() => void controller.updatePatch({ swing: 0.04 })}
                  onChange={(e) =>
                    void controller.updatePatch({ swing: Number(e.target.value) })
                  }
                />
              </label>
            </div>
          </section>

          <section className="rack-card">
            <div className="rack-card-header">
              <h2 className="rack-title">MASTER ANALOG FX</h2>
              <span className="rack-meta-badge">SYNCED WITH 3D KNOBS</span>
            </div>
            <div className="slider-grid">
              <label className="studio-slider-row" title="双击恢复默认 82%">
                <div className="studio-slider-meta">
                  <span>FILTER CUTOFF 主滤波</span>
                  <span>{Math.round(fx.filterNorm * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={fx.filterNorm}
                  onDoubleClick={() => controller.handleKnobChange('filter', 0.82)}
                  onChange={(e) => controller.handleKnobChange('filter', Number(e.target.value))}
                />
              </label>

              <label className="studio-slider-row" title="双击恢复默认 24%">
                <div className="studio-slider-meta">
                  <span>RESONANCE 共振</span>
                  <span>{Math.round(fx.resonanceNorm * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={fx.resonanceNorm}
                  onDoubleClick={() => controller.handleKnobChange('resonance', 0.24)}
                  onChange={(e) => controller.handleKnobChange('resonance', Number(e.target.value))}
                />
              </label>

              <label className="studio-slider-row" title="双击恢复默认 32%">
                <div className="studio-slider-meta">
                  <span>REVERB SPACE 混响</span>
                  <span>{Math.round(fx.reverbNorm * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={fx.reverbNorm}
                  onDoubleClick={() => controller.handleKnobChange('reverb', 0.32)}
                  onChange={(e) => controller.handleKnobChange('reverb', Number(e.target.value))}
                />
              </label>

              <label className="studio-slider-row" title="双击恢复默认 22%">
                <div className="studio-slider-meta">
                  <span>ANALOG DRIVE 饱和过载</span>
                  <span>{Math.round(fx.driveNorm * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={fx.driveNorm}
                  onDoubleClick={() => controller.handleKnobChange('drive', 0.22)}
                  onChange={(e) => controller.handleKnobChange('drive', Number(e.target.value))}
                />
              </label>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
