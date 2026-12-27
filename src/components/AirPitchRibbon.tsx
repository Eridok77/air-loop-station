import { useEffect, useRef } from 'react';
import { SCALES } from '../audio/scales';
import { InputController } from '../input/InputController';
import { realtimeTelemetry, useWorkstationStore } from '../store/useWorkstationStore';

interface AirPitchRibbonProps {
  controller: InputController;
}

/**
 * Restrained vertical 8-note warm-amber optical pitch gauge docked on STAGE when camera is active.
 * Uses direct 60fps DOM ref transforms for the live hand-height cursor (zero 60fps React re-renders).
 */
export function AirPitchRibbon({ controller }: AirPitchRibbonProps) {
  const cameraStatus = useWorkstationStore((s) => s.cameraStatus);
  const scale = useWorkstationStore((s) => s.scale);
  const airPlayMode = useWorkstationStore((s) => s.airPlayMode);

  const cursorRef = useRef<HTMLSpanElement | null>(null);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (cameraStatus !== 'active') return;
    let rafId = 0;

    const tick = () => {
      rafId = window.requestAnimationFrame(tick);
      const rh = realtimeTelemetry.rightHand;
      const cursor = cursorRef.current;
      if (cursor) {
        const yClamped = Math.max(0, Math.min(1, rh.y));
        cursor.style.top = `${yClamped * 100}%`;
        cursor.style.opacity = rh.visible ? (rh.airPlaying ? '1' : '0.35') : '0';
      }

      const activeIdx = rh.visible && rh.airPlaying ? rh.airPadIndex : -1;
      for (let i = 0; i < 8; i++) {
        const el = rowRefs.current[i];
        if (!el) continue;
        const shouldLight = i === activeIdx;
        if (shouldLight && !el.classList.contains('lit')) {
          el.classList.add('lit');
        } else if (!shouldLight && el.classList.contains('lit')) {
          el.classList.remove('lit');
        }
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [cameraStatus]);

  if (cameraStatus !== 'active') return null;

  const padNotes = SCALES[scale].padNotes;

  return (
    <aside className="pitch-ribbon" aria-label="右手隔空 8 音高度光学标尺">
      <button
        type="button"
        className="pitch-ribbon-mode-btn"
        onClick={() => controller.toggleAirPlayMode()}
        title="点击切换右手演奏模式：AUTO-ARP 自动流淌琶音 / GLIDE 特雷门滑音独奏 (快捷键 M)"
      >
        <span>{airPlayMode === 'arp' ? 'AUTO-ARP' : 'GLIDE'}</span>
      </button>

      <div className="pitch-ribbon-track">
        <span ref={cursorRef} className="pitch-ribbon-cursor" aria-hidden="true" />
        {[7, 6, 5, 4, 3, 2, 1, 0].map((padIdx) => (
          <div
            key={padIdx}
            ref={(el) => {
              rowRefs.current[padIdx] = el;
            }}
            className="pitch-ribbon-cell"
          >
            <span className="pitch-ribbon-idx">0{padIdx + 1}</span>
            <span className="pitch-ribbon-note">{padNotes[padIdx]}</span>
          </div>
        ))}
      </div>
    </aside>
  );
}
