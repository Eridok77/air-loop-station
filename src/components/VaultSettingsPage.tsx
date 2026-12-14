import { useRef, useState } from 'react';
import {
  Circle,
  Disc3,
  Download,
  Pause,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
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
  { id: 'midnight', label: '深夜暗房', desc: '低压暗调氛围，突显琥珀背光' },
  { id: 'daylight', label: '自然光工作台', desc: '通透中性白光，细节最清晰' },
];

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function VaultSettingsPage({ controller }: VaultSettingsPageProps) {
  const userPresets = useWorkstationStore((s) => s.userPresets);
  const recordedTakes = useWorkstationStore((s) => s.recordedTakes);
  const renderPrefs = useWorkstationStore((s) => s.renderPrefs);
  const isRecordingMix = useWorkstationStore((s) => s.isRecordingMix);
  const ext = useWorkstationStore((s) => s.externalTrack);

  const [presetName, setPresetName] = useState('');
  const [genreFilter, setGenreFilter] = useState<'all' | 'pop' | GenreId>('all');
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allPresets = [...userPresets, ...BUILTIN_SESSION_PRESETS];
  const popCount = allPresets.filter((p) => p.category === 'pop').length;
  const filteredPresets =
    genreFilter === 'all'
      ? allPresets
      : genreFilter === 'pop'
      ? allPresets.filter((p) => p.category === 'pop')
      : allPresets.filter((p) => p.genre === genreFilter);

  const handleSavePreset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!presetName.trim()) return;
    controller.saveCurrentSessionPreset(presetName);
    setPresetName('');
  };

  const handlePickedFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!file.type.startsWith('audio/') && !/\.(mp3|wav|m4a|ogg|flac|aac)$/i.test(file.name)) {
      workstationStore.showToast('请选择 MP3 / WAV / M4A / OGG 音频文件');
      return;
    }
    void controller.importExternalSong(file);
  };

  return (
    <div className="studio-page-content">
      <div className="page-header-row">
        <div>
          <span className="page-eyebrow">POP LIBRARY · EXTERNAL DECK · STUDIO SETTINGS</span>
          <h1 className="page-title">流行曲库、外部音频台与录音棚设置</h1>
          <p className="page-subtitle">
            导入本地任意流行音乐用隔空手势实时混音，或一键加载 18 首内置流行金曲与风格伴奏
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

      {/* Featured External Pop Song Deck (Drag & Drop Any MP3/WAV/M4A into Analog Bus!) */}
      <section className="rack-card">
        <div className="rack-card-header">
          <div className="rack-card-title-group">
            <h2 className="rack-title">EXTERNAL POP SONG DECK（外部流行音乐实时混音台）</h2>
            <span className="rack-meta-badge">直通左手滤波 · 握拳 DROP · 模拟 VU 表</span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac"
            style={{ display: 'none' }}
            onChange={(e) => {
              handlePickedFiles(e.target.files);
              e.target.value = '';
            }}
          />

          <div className="rack-actions">
            <button
              type="button"
              className="hud-btn primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={13} aria-hidden="true" />
              <span>{ext.loaded ? '更换流行歌曲' : '导入本地流行歌 (MP3 / WAV / M4A)'}</span>
            </button>
          </div>
        </div>

        {!ext.loaded ? (
          <div
            className={`dropzone-box ${isDraggingFile ? 'dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingFile(false);
              handlePickedFiles(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
          >
            <Disc3 size={24} aria-hidden="true" />
            <div>
              <strong>把你喜欢的流行音乐拖到这里，或点击选择本地音频文件</strong>
              <p>
                导入后音频完全在浏览器本地解码，不会上传服务器；可直接用左手隔空拉低通滤波与握拳 Beat Drop，右手张掌或敲击 8 键打击垫即兴伴奏！
              </p>
            </div>
          </div>
        ) : (
          <div className="ext-deck-active">
            <div className="ext-deck-top">
              <div className="ext-deck-title-wrap">
                <Disc3
                  size={18}
                  className={ext.isPlaying ? 'spin-slow' : ''}
                  aria-hidden="true"
                />
                <div>
                  <strong className="ext-deck-title">{ext.title}</strong>
                  <span className="ext-deck-time">
                    {formatTime(ext.currentTimeSec)} / {formatTime(ext.durationSec)}
                  </span>
                </div>
              </div>

              <div className="rack-actions">
                <button
                  type="button"
                  className="hud-btn primary"
                  onClick={() => void controller.toggleExternalSongPlayback()}
                >
                  {ext.isPlaying ? <Pause size={12} aria-hidden="true" /> : <Play size={12} aria-hidden="true" />}
                  <span>{ext.isPlaying ? '暂停' : '播放'}</span>
                </button>

                <button
                  type="button"
                  className={`hud-btn ${ext.soloMode ? 'active' : ''}`}
                  onClick={() => controller.toggleExternalSoloMode()}
                  title="切换是否静音内置鼓/贝斯"
                >
                  <span>{ext.soloMode ? '纯流行歌模式' : '叠加内置 Loop'}</span>
                </button>

                <button
                  type="button"
                  className="hud-btn"
                  onClick={() => controller.setActivePage('stage')}
                >
                  <span>去 3D 舞台混音</span>
                </button>

                <button
                  type="button"
                  className="hud-btn ghost icon-only"
                  aria-label="弹出外部音频"
                  title="弹出外部音频并恢复内置伴奏"
                  onClick={() => controller.ejectExternalSong()}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="ext-deck-sliders">
              <label className="studio-slider-row">
                <div className="studio-slider-meta">
                  <span>播放进度</span>
                  <span>
                    {formatTime(ext.currentTimeSec)} / {formatTime(ext.durationSec)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, ext.durationSec)}
                  step={0.5}
                  value={ext.currentTimeSec}
                  onChange={(e) => controller.seekExternalSong(Number(e.target.value))}
                />
              </label>

              <label className="studio-slider-row">
                <div className="studio-slider-meta">
                  <span>外部音轨电平</span>
                  <span>{Math.round(ext.volume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={ext.volume}
                  onChange={(e) => controller.setExternalSongVolume(Number(e.target.value))}
                />
              </label>
            </div>
          </div>
        )}
      </section>

      <div className="studio-grid-2col">
        {/* Left: 18 Curated Pop & Studio Tracks */}
        <div className="studio-stack">
          <section className="rack-card">
            <div className="rack-card-header">
              <h2 className="rack-title">TRACK LIBRARY（内置流行金曲致敬 + 风格曲库）</h2>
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
              <button
                type="button"
                className={`hud-btn ${genreFilter === 'pop' ? 'active' : ''}`}
                onClick={() => setGenreFilter('pop')}
              >
                流行金曲 ({popCount})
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
                <Circle size={10} fill="currentColor" aria-hidden="true" />
                <span>{isRecordingMix ? '停止并入库' : '录制新磁带'}</span>
              </button>
            </div>

            {recordedTakes.length === 0 ? (
              <div className="vault-empty">
                <Sparkles size={18} aria-hidden="true" />
                <p>点击「REC MIX」或「录制新磁带」即可录下整场混音（含导入的流行歌与 8 键即兴旋律），停止后自动下载 .webm 并留存在此试听。</p>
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
                      <a href={take.url} download={take.filename} className="hud-btn">
                        <Download size={12} aria-hidden="true" />
                        <span>下载</span>
                      </a>
                      <button
                        type="button"
                        className="hud-btn ghost icon-only"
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
                <span className="pref-label">录音棚灯光氛围（实时生效）</span>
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
