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
import { AppPageId } from '../store/types';
import { useWorkstationStore } from '../store/useWorkstationStore';

interface TopControlBarProps {
  controller: InputController;
  guideOpen: boolean;
  onToggleGuide: () => void;
}

const PAGE_TABS: {
  id: AppPageId;
  en: string;
  cn: string;
  icon: typeof Layers;
}[] = [
  { id: 'stage', en: 'STAGE', cn: '舞台', icon: Layers },
  { id: 'sequencer', en: 'PATCH', cn: '编曲', icon: Sliders },
  { id: 'gesture', en: 'VISION', cn: '手势', icon: Hand },
  { id: 'academy', en: 'GUIDE', cn: '学院', icon: BookOpen },
  { id: 'vault', en: 'VAULT', cn: '曲库', icon: Archive },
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
  const isRecordingMix = useWorkstationStore((s) => s.isRecordingMix);
  const recordingSeconds = useWorkstationStore((s) => s.recordingSeconds);
  const currentBeat = useWorkstationStore((s) => s.currentBeat);

  const activeIdx = Math.max(0, PAGE_TABS.findIndex((t) => t.id === activePage));

  return (
    <header className="top-bar" aria-label="Studio workstation navigation and transport">
      <div className="top-bar-left">
        <div className="brand-mark">
          <span className={`brand-led ${poweredOn && isPlaying ? 'active' : ''}`} aria-hidden="true" />
          <div className="brand-wordmark">
            <span className="brand-name">AIR LOOP</span>
            <span className="brand-sub">ANALOG CONSOLE · MK II</span>
          </div>
        </div>

        <nav className="page-nav-rail" aria-label="工作室功能页面切换">
          <span
            className="page-nav-indicator"
            style={{
              width: `${100 / PAGE_TABS.length}%`,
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
                <Icon size={13} aria-hidden="true" />
                <span className="page-nav-label-stack">
                  <span className="page-nav-en">{tab.en}</span>
                  <span className="page-nav-cn">{tab.cn}</span>
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="top-bar-center">
        <div className="transport-cluster">
          <button
            type="button"
            className={`transport-play-btn ${isPlaying ? 'active' : ''}`}
            aria-pressed={isPlaying}
            aria-label={isPlaying ? '暂停播放 (Space)' : '开始播放 (Space)'}
            onClick={() => void controller.togglePowerPlayback()}
            title={isPlaying ? '暂停 Transport (快捷键 Space)' : '启动 Transport 播放 (快捷键 Space)'}
          >
            {isPlaying ? <Pause size={12} aria-hidden="true" /> : <Play size={12} aria-hidden="true" />}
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
            <span className="bpm-value">
              {bpm}
              <span className="bpm-unit">BPM</span>
            </span>
            <button
              type="button"
              className="bpm-step-btn"
              aria-label="提高 BPM"
              onClick={() => controller.setBpm(bpm + 2)}
            >
              +
            </button>
          </div>

          <button
            type="button"
            className="tap-tempo-btn"
            onClick={() => controller.tapTempo()}
            title="按节拍连续点击测速 (快捷键 T)"
            aria-label="Tap Tempo 测速"
          >
            TAP
          </button>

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
      </div>

      <div className="top-bar-right">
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
            <Circle size={9} fill="currentColor" aria-hidden="true" />
          )}
          <span className={isRecordingMix ? 'hud-btn-mono' : ''}>
            {isRecordingMix ? formatSeconds(recordingSeconds) : 'REC MIX'}
          </span>
        </button>

        <button
          type="button"
          className={`hud-btn ghost icon-only ${guideOpen ? 'active' : ''}`}
          aria-pressed={guideOpen}
          aria-label="手势与快捷键指南 (?)"
          title="手势与键盘快捷键指南 (快捷键 ?)"
          onClick={onToggleGuide}
        >
          <HelpCircle size={15} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
