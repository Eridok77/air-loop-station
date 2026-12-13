import { useState } from 'react';
import {
  Circle,
  Download,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { GENRE_LIST } from '../audio/presets';
import { BUILTIN_SESSION_PRESETS } from '../audio/sessionSnapshots';
import { InputController } from '../input/InputController';
import { GenreId, LightingMood } from '../store/types';
import { useWorkstationStore, workstationStore } from '../store/useWorkstationStore';

interface VaultSettingsPageProps {
  controller: InputController;
}

const LIGHTING_MOODS: { id: LightingMood; label: string; desc: string }[] = [
  { id: 'tungsten', label: '暖钨丝棚拍', desc: '经典模拟录音棚暖光（推荐）' },
  { id: 'midnight', label: '深夜暗房', desc: '低压暗调氛围，突显琥珀 VU 背光' },
  { id: 'daylight', label: '自然光工作台', desc: '通透中性白光，细节纹理最清晰' },
];

export function VaultSettingsPage({ controller }: VaultSettingsPageProps) {
  const userPresets = useWorkstationStore((s) => s.userPresets);
  const recordedTakes = useWorkstationStore((s) => s.recordedTakes);
  const renderPrefs = useWorkstationStore((s) => s.renderPrefs);
  const isRecordingMix = useWorkstationStore((s) => s.isRecordingMix);

  const [presetName, setPresetName] = useState('');
  const [genreFilter, setGenreFilter] = useState<'all' | GenreId>('all');

  const allPresets = [...userPresets, ...BUILTIN_SESSION_PRESETS];
  const filteredPresets =
    genreFilter === 'all'
      ? allPresets
      : allPresets.filter((p) => p.genre === genreFilter);

  const handleSavePreset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!presetName.trim()) return;
    controller.saveCurrentSessionPreset(presetName);
    setPresetName('');
  };

  return (
    <div className="studio-page-content">
      <div className="page-header-row">
        <div>
          <span className="page-eyebrow">TRACK LIBRARY &amp; STUDIO PREFERENCES</span>
          <h1 className="page-title">精选曲库、磁带与渲染设置</h1>
          <p className="page-subtitle">
            一键加载 12 首风格曲目与示范旋律、回放已录制的混音磁带，以及切换 3D 棚拍灯光氛围
          </p>
        </div>

        <form className="save-preset-form" onSubmit={handleSavePreset}>
          <input
            type="text"
            className="studio-text-input"
            placeholder="为当前编曲命名并保存快照…"
            value={presetName}
            maxLength={28}
            onChange={(e) => setPresetName(e.target.value)}
            aria-label="新工程快照名称"
          />
          <button type="submit" className="hud-btn primary" disabled={!presetName.trim()}>
            <Save size={13} aria-hidden="true" />
            <span>保存快照</span>
          </button>
        </form>
      </div>

      <div className="studio-grid-2col">
        {/* Left: Curated Snapshots + User Saved Presets */}
        <div className="studio-stack">
          <section className="rack-card">
            <div className="rack-card-header">
              <h2 className="rack-title">STUDIO TRACK LIBRARY（12 首曲库 + 自定义快照）</h2>
              <span className="rack-meta-badge">{filteredPresets.length} TRACKS</span>
            </div>

            <div className="genre-filter-row" role="group" aria-label="按曲风筛选曲库">
              <button
                type="button"
                className={`hud-btn ${genreFilter === 'all' ? 'active' : ''}`}
                onClick={() => setGenreFilter('all')}
              >
                全部 ({allPresets.length})
              </button>
              {GENRE_LIST.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={`hud-btn ${genreFilter === g.id ? 'active' : ''}`}
                  onClick={() => setGenreFilter(g.id)}
                >
                  {g.label}
                </button>
              ))}
            </div>

            <div className="preset-grid">
              {filteredPresets.map((p) => (
                <article key={p.id} className="preset-card">
                  <div className="preset-card-top">
                    <span className="preset-name">{p.name}</span>
                    <span className="rack-meta-badge">
                      {p.genre.toUpperCase()} · {p.bpm} BPM
                    </span>
                  </div>
                  <div className="preset-tag-row">
                    {p.difficulty && <span className="preset-mini-tag">{p.difficulty}</span>}
                    {p.demoLeadNotes && p.demoLeadNotes.length > 0 && (
                      <span className="preset-mini-tag accent">含示范旋律</span>
                    )}
                  </div>
                  <p className="preset-desc">{p.description}</p>
                  <div className="preset-card-actions">
                    <button
                      type="button"
                      className="hud-btn primary"
                      onClick={() => {
                        void controller.applySessionPreset(p, true);
                        controller.setActivePage('stage');
                      }}
                    >
                      <Play size={12} aria-hidden="true" />
                      <span>加载并演奏</span>
                    </button>
                    <button
                      type="button"
                      className="hud-btn ghost"
                      onClick={() => void controller.applySessionPreset(p, true)}
                    >
                      <span>试听</span>
                    </button>
                    {!p.builtIn && (
                      <button
                        type="button"
                        className="hud-btn ghost icon-only"
                        aria-label={`删除快照 ${p.name}`}
                        onClick={() => controller.deleteUserPreset(p.id)}
                      >
                        <Trash2 size={12} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>

        {/* Right: Mix Tape Vault + 3D Studio Render Settings */}
        <div className="studio-stack">
          <section className="rack-card">
            <div className="rack-card-header">
              <h2 className="rack-title">RECORDED MIX TAPE VAULT</h2>
              <button
                type="button"
                className={`hud-btn ${isRecordingMix ? 'recording' : ''}`}
                onClick={() => void controller.toggleMixRecording()}
              >
                <Circle size={11} fill="currentColor" aria-hidden="true" />
                <span>{isRecordingMix ? '停止并入库' : '录制新磁带'}</span>
              </button>
            </div>

            {recordedTakes.length === 0 ? (
              <div className="vault-empty">
                <Sparkles size={20} aria-hidden="true" />
                <p>当前会话尚未录制混音磁带。点击顶栏或右上角「录制新磁带」，停止后将自动下载 .webm 并留存在此随时回放。</p>
              </div>
            ) : (
              <div className="tape-list">
                {recordedTakes.map((take) => (
                  <div key={take.id} className="tape-item">
                    <div className="tape-meta">
                      <strong>{take.filename}</strong>
                      <span>
                        {take.createdAt} · {take.durationSec}s · {take.genre.toUpperCase()} {take.bpm} BPM
                      </span>
                    </div>
                    <audio controls src={take.url} className="tape-audio-player" />
                    <div className="tape-actions">
                      <a
                        href={take.url}
                        download={take.filename}
                        className="hud-btn"
                      >
                        <Download size={12} aria-hidden="true" />
                        <span>下载</span>
                      </a>
                      <button
                        type="button"
                        className="hud-btn icon-only"
                        aria-label="移除该录音带"
                        onClick={() => workstationStore.removeRecordedTake(take.id)}
                      >
                        <Trash2 size={12} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rack-card">
            <div className="rack-card-header">
              <h2 className="rack-title">3D STUDIO RENDER &amp; LIGHTING</h2>
              <button
                type="button"
                className="hud-btn ghost"
                onClick={() => controller.resetRenderPrefs()}
              >
                <RotateCcw size={12} aria-hidden="true" />
                <span>重置</span>
              </button>
            </div>

            <div className="prefs-stack">
              <div className="pref-block">
                <span className="pref-label">棚拍灯光氛围（实时生效）</span>
                <div className="mood-grid">
                  {LIGHTING_MOODS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={`mood-card ${renderPrefs.lightingMood === m.id ? 'active' : ''}`}
                      aria-pressed={renderPrefs.lightingMood === m.id}
                      onClick={() => controller.updateRenderPrefs({ lightingMood: m.id })}
                    >
                      <strong>{m.label}</strong>
                      <span>{m.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pref-row">
                <div>
                  <span className="pref-label">选择性暖琥珀 Bloom 柔光</span>
                  <p className="slider-hint">核显设备关闭此项可进一步提升 3D 帧率</p>
                </div>
                <button
                  type="button"
                  className={`hud-btn ${renderPrefs.bloomEnabled ? 'active' : ''}`}
                  aria-pressed={renderPrefs.bloomEnabled}
                  onClick={() =>
                    controller.updateRenderPrefs({ bloomEnabled: !renderPrefs.bloomEnabled })
                  }
                >
                  {renderPrefs.bloomEnabled ? 'BLOOM ON' : 'BLOOM OFF'}
                </button>
              </div>

              <div className="pref-row">
                <div>
                  <span className="pref-label">3D 渲染分辨率档位（DPR Cap）</span>
                  <p className="slider-hint">在高分屏上平衡锐利度与显卡负载</p>
                </div>
                <div className="segmented" role="group" aria-label="渲染分辨率档位">
                  {([1, 1.5, 2] as const).map((dpr) => (
                    <button
                      key={dpr}
                      type="button"
                      className={`segmented-btn ${renderPrefs.pixelRatioCap === dpr ? 'active' : ''}`}
                      aria-pressed={renderPrefs.pixelRatioCap === dpr}
                      onClick={() => controller.updateRenderPrefs({ pixelRatioCap: dpr })}
                    >
                      {dpr}x
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
