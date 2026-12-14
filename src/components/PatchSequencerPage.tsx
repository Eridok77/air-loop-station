import { Magnet, RotateCcw, Trash2 } from 'lucide-react';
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
  // Subscribe to revision counters so grid re-renders cleanly on edits
  useWorkstationStore((s) => s.drumGridVersion);
  useWorkstationStore((s) => s.overdubVersion);

  const drumGrid = controller.audio.getDrumGrid(genre, tracks.drums.pattern);
  const leadNotes = controller.audio.getOverdubNotes();
  const leadNoteSet = new Set(leadNotes.map((n) => `${n.step}:${n.stringIndex}`));
  const scaleNotes = SCALES[scale].stringNotes;
  const activeStep16 = currentStep % 16;

  return (
    <div className="studio-page-content">
      <div className="page-header-row">
        <div>
          <span className="page-eyebrow">STEP SEQUENCER &amp; SYNTHESIS</span>
          <h1 className="page-title">编曲步进器与音色工坊</h1>
          <p className="page-subtitle">
            实时编排 16 步鼓点、64 步主音叠录与模拟合成器参数，与 3D 硬件双向同步
          </p>
        </div>

        <div className="page-header-actions">
          <select
            className="hud-select"
            aria-label="音乐曲风切换"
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
            aria-label="选择调式音阶"
            value={scale}
            onChange={(e) => controller.setScale(e.target.value as ScaleId)}
          >
            {SCALE_LIST.map((sc) => (
              <option key={sc.id} value={sc.id}>
                {sc.label}
              </option>
            ))}
          </select>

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
              {DRUM_ROWS.map((row) => (
                <div key={row.id} className="drum-row" role="row">
                  <span className="drum-row-label">{row.label}</span>
                  <div className="drum-steps">
                    {Array.from({ length: 16 }).map((_, stepIdx) => {
                      const active = Boolean(drumGrid[stepIdx]?.[row.id]);
                      const isPlayhead = isPlaying && activeStep16 === stepIdx;
                      const isDownbeat = stepIdx % 4 === 0;
                      return (
                        <button
                          key={stepIdx}
                          type="button"
                          className={`step-pad ${active ? 'on' : ''} ${
                            isPlayhead ? 'playhead' : ''
                          } ${isDownbeat ? 'downbeat' : ''}`}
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
              <span className="rack-meta-badge">LIVE AUDIO BUS</span>
            </div>
            <OscilloscopeCanvas height={106} />
          </section>

          <section className="rack-card">
            <div className="rack-card-header">
              <h2 className="rack-title">LEAD INSTRUMENT RACK（6 种隔空绝配艺术乐器）</h2>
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

            <div className="instrument-grid" role="group" aria-label="选择 6 根铜弦演奏乐器">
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
              <label className="studio-slider-row">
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
                  onChange={(e) =>
                    void controller.updatePatch({ leadAttack: Number(e.target.value) })
                  }
                />
              </label>

              <label className="studio-slider-row">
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
                  onChange={(e) =>
                    void controller.updatePatch({ leadDecay: Number(e.target.value) })
                  }
                />
              </label>

              <label className="studio-slider-row">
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
                  onChange={(e) =>
                    void controller.updatePatch({ leadRelease: Number(e.target.value) })
                  }
                />
              </label>

              <label className="studio-slider-row">
                <div className="studio-slider-meta">
                  <span>TAPE DELAY 延迟</span>
                  <span>{Math.round(patch.delayWet * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.65}
                  step={0.01}
                  value={patch.delayWet}
                  onChange={(e) =>
                    void controller.updatePatch({ delayWet: Number(e.target.value) })
                  }
                />
              </label>

              <label className="studio-slider-row">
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
              <label className="studio-slider-row">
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
                  onChange={(e) => controller.handleKnobChange('filter', Number(e.target.value))}
                />
              </label>

              <label className="studio-slider-row">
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
                  onChange={(e) => controller.handleKnobChange('resonance', Number(e.target.value))}
                />
              </label>

              <label className="studio-slider-row">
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
                  onChange={(e) => controller.handleKnobChange('reverb', Number(e.target.value))}
                />
              </label>

              <label className="studio-slider-row">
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
