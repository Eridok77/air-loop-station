import { useEffect, useMemo, useRef, useState } from 'react';
import { InputController } from './input/InputController';
import { bindStudioKeyboard } from './input/KeyboardController';
import { StageEngine } from './scene/StageEngine';
import { CameraViewMode } from './store/types';
import {
  realtimeTelemetry,
  useWorkstationStore,
  workstationStore,
} from './store/useWorkstationStore';
import { TopControlBar } from './components/TopControlBar';
import { BottomTrackBar } from './components/BottomTrackBar';
import { CameraPipWidget } from './components/CameraPipWidget';
import { AudioUnlockOverlay } from './components/AudioUnlockOverlay';
import { GestureHintDrawer } from './components/GestureHintDrawer';
import { AirGestureHud } from './components/AirGestureHud';
import { AirPitchRibbon } from './components/AirPitchRibbon';
import { PatchSequencerPage } from './components/PatchSequencerPage';
import { GestureLabPage } from './components/GestureLabPage';
import { AcademyPage } from './components/AcademyPage';
import { VaultSettingsPage } from './components/VaultSettingsPage';

const STAGE_VIEWS: { id: Exclude<CameraViewMode, 'free'>; label: string; title: string }[] = [
  { id: 'front', label: 'FRONT', title: '正面居中视角' },
  { id: 'studio', label: '3/4', title: '3/4 棚拍展示视角' },
  { id: 'top', label: 'TOP', title: '俯视演奏视角' },
  { id: 'strings', label: 'PADS', title: '右侧 8 键打击垫特写视角' },
];

export function App() {
  const stageHostRef = useRef<HTMLDivElement | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  const activePage = useWorkstationStore((s) => s.activePage);
  const pageDirection = useWorkstationStore((s) => s.pageDirection);
  const viewMode = useWorkstationStore((s) => s.viewMode);
  const toastMessage = useWorkstationStore((s) => s.toastMessage);

  const controller = useMemo(() => new InputController(), []);

  useEffect(() => {
    if (window.innerWidth < 768) {
      workstationStore.setViewMode('top');
    }

    const host = stageHostRef.current;
    if (!host) return;

    const stage = new StageEngine(host, workstationStore.getState, realtimeTelemetry, {
      onPowerToggle: () => void controller.togglePowerPlayback(),
      onBypassToggle: () => void controller.toggleBypassDrop(),
      onOverdubToggle: () => void controller.toggleOverdub(),
      onPadClick: (trackId) => void controller.toggleTrack(trackId),
      onPadPatternCycle: (trackId) => void controller.cycleTrackPattern(trackId),
      onKnobChange: (knobId, value) => controller.handleKnobChange(knobId, value),
      onStringPluck: (stringIndex, velocity) =>
        void controller.handleStringPluck(stringIndex, velocity),
      onUserFirstTouch: () => {
        if (!workstationStore.getState().poweredOn) {
          void controller.ensureAudioUnlocked(true);
        }
      },
      onCameraFreeOrbit: () => {
        workstationStore.setViewMode('free');
      },
      onFrameTick: () => controller.onStageFrameTick(),
    });

    controller.setVisualPluckHandler((stringIndex, velocity) => {
      stage.triggerVisualPluck(stringIndex, velocity);
    });

    return () => {
      controller.setVisualPluckHandler(null);
      stage.dispose();
    };
  }, [controller]);

  useEffect(() => {
    const unbindKeyboard = bindStudioKeyboard(controller, () =>
      setGuideOpen((prev) => !prev)
    );
    return () => {
      unbindKeyboard();
      controller.dispose();
    };
  }, [controller]);

  const isOverlayPage = activePage !== 'stage';
  const animClass =
    pageDirection >= 0 ? 'page-panel-enter-next' : 'page-panel-enter-prev';

  return (
    <main className="app-shell">
      {/* Persistent 3D Walnut Hardware Stage (always live; smoothly softens when overlay rack opens) */}
      <div
        ref={stageHostRef}
        className={`stage-canvas-host ${isOverlayPage ? 'recessed' : ''}`}
        aria-label="AIR LOOP 3D 复古胡桃木硬件工作站舞台"
      />

      <TopControlBar
        controller={controller}
        guideOpen={guideOpen}
        onToggleGuide={() => setGuideOpen((prev) => !prev)}
      />

      {activePage === 'stage' && <AirGestureHud />}

      {toastMessage && (
        <div className="studio-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}

      {/* Smooth Animated Multi-Page Studio Overlay Deck */}
      {isOverlayPage && (
        <div
          key={activePage}
          className={`studio-page-overlay ${animClass}`}
          role="region"
          aria-label="工作室扩展面板"
        >
          {activePage === 'sequencer' && <PatchSequencerPage controller={controller} />}
          {activePage === 'gesture' && <GestureLabPage controller={controller} />}
          {activePage === 'academy' && <AcademyPage controller={controller} />}
          {activePage === 'vault' && <VaultSettingsPage controller={controller} />}
        </div>
      )}

      {/* Stage-Focused Floating Controls (smoothly fade out when viewing full studio pages) */}
      <div className={`stage-hud-layer ${isOverlayPage ? 'hidden' : ''}`}>
        <div
          className="camera-preset-strip"
          role="group"
          aria-label="3D 多视角切换"
          title="拖拽桌面空白处可自由环绕，滚轮缩放"
        >
          {STAGE_VIEWS.map((vp) => (
            <button
              key={vp.id}
              type="button"
              className={`cam-preset-btn ${viewMode === vp.id ? 'active' : ''}`}
              aria-pressed={viewMode === vp.id}
              title={vp.title}
              onClick={() => controller.setViewMode(vp.id)}
            >
              {vp.label}
            </button>
          ))}
        </div>

        <AudioUnlockOverlay controller={controller} />
        <AirPitchRibbon controller={controller} />
        <BottomTrackBar controller={controller} />
      </div>

      {/* Keep CameraPipWidget mounted so webcam stream never drops; show visually only on STAGE */}
      <CameraPipWidget controller={controller} hidden={activePage !== 'stage'} />

      <GestureHintDrawer open={guideOpen} onClose={() => setGuideOpen(false)} />
    </main>
  );
}

export default App;
