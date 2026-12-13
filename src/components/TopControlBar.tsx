import {
  Archive,
  BookOpen,
  Circle,
  Hand,
  HelpCircle,
  Layers,
  Pause,
  Play,
  Sliders,
} from 'lucide-react';
import { InputController } from '../input/InputController';
import { AppPageId, CameraViewMode } from '../store/types';
import { useWorkstationStore } from '../store/useWorkstationStore';

interface TopControlBarProps {
  controller: InputController;
  guideOpen: boolean;
  onToggleGuide: () => void;
}

const PAGE_TABS: { id: AppPageId; label: string; icon: typeof Layers }[] = [
  { id: 'stage', label: 'STAGE', icon: Layers },
  { id: 'sequencer', label: 'PATCH & SEQ', icon: Sliders },
  { id: 'gesture', label: 'GESTURE LAB', icon: Hand },
  { id: 'academy', label: '教学 ACADEMY', icon: BookOpen },
  { id: 'vault', label: '曲库 VAULT', icon: Archive },
];

const VIEW_PRESETS: { id: Exclude<CameraViewMode, 'free'>; label: string; title: string }[] = [
  { id: 'front', label: 'FRONT', title: '正面居中标准视角' },
  { id: 'studio', label: '3/4', title: '3/4 棚拍展示视角' },
  { id: 'top', label: 'TOP', title: '垂直俯视演奏视角' },
  { id: 'strings', label: 'STRINGS', title: '右侧 6 弦特写视角' },
];

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function TopControlBar({
  controller,
  guideOpen,
  onToggleGuide,
}: TopControlBarProps) {
  const activePage = useWorkstationStore((s) => s.activePage);
  const poweredOn = useWorkstationStore((s) => s.poweredOn);
  const isPlaying = useWorkstationStore((s) => s.isPlaying);
  const bpm = useWorkstationStore((s) => s.bpm);
  const viewMode = useWorkstationStore((s) => s.viewMode);
  const isRecordingMix = useWorkstationStore((s) => s.isRecordingMix);
  const recordingSeconds = useWorkstationStore((s) => s.recordingSeconds);
  const currentBeat = useWorkstationStore((s) => s.currentBeat);

  const activeIdx = Math.max(0, PAGE_TABS.findIndex((t) => t.id === activePage));

  return (
    <header className="top-bar" aria-label="Studio workstation navigation and transport">
      <div className="top-bar-group">
        <div className="brand-mark">
          <span className={`brand-led ${poweredOn && isPlaying ? 'active' : ''}`} aria-hidden="true" />
          <span>AIR LOOP</span>
        </div>

        {/* Mechanical Sliding 4-Page Navigation Rail */}
        <nav className="page-nav-rail" aria-label="工作室功能页面切换">
          <span
            className="page-nav-indicator"
            style={{
              width: `calc((100% - 6px) / ${PAGE_TABS.length})`,
              transform: `translateX(${activeIdx * 100}%)`,
            }}
            aria-hidden="true"
          />
          {PAGE_TABS.map((tab) => {
            const Icon = tab.icon;
            const isCurrent = activePage === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={`page-nav-btn ${isCurrent ? 'active' : ''}`}
                aria-current={isCurrent ? 'page' : undefined}
                onClick={() => controller.setActivePage(tab.id)}
              >
                <Icon size={12} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Persistent Transport & Tempo Telemetry */}
      <div className="top-bar-group">
        <button
          type="button"
          className={`hud-btn icon-only ${isPlaying ? 'active' : ''}`}
          aria-pressed={isPlaying}
          aria-label={isPlaying ? '暂停播放' : '开始播放'}
          onClick={() => void controller.togglePowerPlayback()}
          title={isPlaying ? '暂停 Transport' : '启动 Transport 播放'}
        >
          {isPlaying ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
        </button>

        <div className="bpm-stepper" role="group" aria-label="BPM 速度控制">
          <button
            type="button"
            className="bpm-step-btn"
            aria-label="降低 BPM"
            onClick={() => controller.setBpm(bpm - 2)}
          >
            -
          </button>
          <span className="bpm-value">{bpm} BPM</span>
          <button
            type="button"
            className="bpm-step-btn"
            aria-label="提高 BPM"
            onClick={() => controller.setBpm(bpm + 2)}
          >
            +
          </button>
        </div>

        <div className="beat-strip" aria-label={`4 小节循环拍点 ${currentBeat + 1} / 16`}>
          {Array.from({ length: 16 }).map((_, i) => (
            <span
              key={i}
              className={`beat-dot ${i % 4 === 0 ? 'downbeat' : ''} ${
                isPlaying && currentBeat === i ? 'active' : ''
              }`}
            />
          ))}
        </div>
      </div>

      {/* Right Context Actions */}
      <div className="top-bar-group">
        {activePage === 'stage' && (
          <div
            className="segmented"
            role="group"
            aria-label="3D 多视角切换"
            title="一键切换机位；拖拽桌面空白处可自由 360° 环绕，滚轮缩放"
          >
            {VIEW_PRESETS.map((vp) => (
              <button
                key={vp.id}
                type="button"
                className={`segmented-btn ${viewMode === vp.id ? 'active' : ''}`}
                aria-pressed={viewMode === vp.id}
                title={vp.title}
                onClick={() => controller.setViewMode(vp.id)}
              >
                {vp.label}
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          className={`hud-btn ${isRecordingMix ? 'recording' : ''}`}
          aria-pressed={isRecordingMix}
          aria-label={isRecordingMix ? '停止录制并保存到磁带库' : '开始录制整场混音'}
          onClick={() => void controller.toggleMixRecording()}
        >
          {isRecordingMix ? (
            <span className="rec-dot pulse" aria-hidden="true" />
          ) : (
            <Circle size={12} fill="currentColor" aria-hidden="true" />
          )}
          <span>{isRecordingMix ? formatSeconds(recordingSeconds) : 'REC MIX'}</span>
        </button>

        <button
          type="button"
          className={`hud-btn icon-only ${guideOpen ? 'active' : ''}`}
          aria-pressed={guideOpen}
          aria-label="手势与操作指南"
          onClick={onToggleGuide}
        >
          <HelpCircle size={15} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
