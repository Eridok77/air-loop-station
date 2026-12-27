import { useEffect, useState } from 'react';
import { SCALES } from '../audio/scales';
import { realtimeTelemetry, useWorkstationStore } from '../store/useWorkstationStore';

interface GestureHudSnapshot {
  leftVisible: boolean;
  leftFist: boolean;
  leftFingers: number;
  filterPct: number;
  rightVisible: boolean;
  rightFist: boolean;
  rightPlaying: boolean;
  rightPadIndex: number;
  rightDensity: number;
  rightTarget: string | null;
}

const LEFT_LAYER_TEXT = [
  '握拳 · BEAT DROP 静音蓄力',
  '1 指 · 极简鼓组',
  '2 指 · 鼓 + 贝斯',
  '3 指 · 鼓 + 贝斯 + 和弦',
  '4 指 · + 立体声琶音',
  '5 指全张 · 全乐队爆发',
];

/**
 * Live Dual-Hand Ensemble telemetry bar.
 * Shows Left-hand 1..5 conductor layers & Right-hand zero-pinch 8-pad Air Ribbon state.
 */
export function AirGestureHud() {
  const cameraStatus = useWorkstationStore((s) => s.cameraStatus);
  const scale = useWorkstationStore((s) => s.scale);
  const airPlayMode = useWorkstationStore((s) => s.airPlayMode);
  const [snap, setSnap] = useState<GestureHudSnapshot>({
    leftVisible: false,
    leftFist: false,
    leftFingers: 5,
    filterPct: 82,
    rightVisible: false,
    rightFist: false,
    rightPlaying: false,
    rightPadIndex: 0,
    rightDensity: 0.5,
    rightTarget: null,
  });

  useEffect(() => {
    if (cameraStatus !== 'active') return;
    const id = window.setInterval(() => {
      const t = realtimeTelemetry;
      setSnap({
        leftVisible: t.leftHand.visible,
        leftFist: t.leftHand.fist,
        leftFingers: t.leftHand.fingerCount,
        filterPct: Math.round(t.filterHaloLevel * 100),
        rightVisible: t.rightHand.visible,
        rightFist: t.rightHand.fist,
        rightPlaying: t.rightHand.airPlaying,
        rightPadIndex: t.rightHand.airPadIndex,
        rightDensity: t.rightHand.airDensity,
        rightTarget: t.rightHoverTarget,
      });
    }, 80);
    return () => window.clearInterval(id);
  }, [cameraStatus]);

  if (cameraStatus !== 'active') return null;

  const layerIdx = snap.leftFist ? 0 : Math.max(0, Math.min(5, snap.leftFingers));
  const padNotes = SCALES[scale].padNotes;
  const activeNote = padNotes[snap.rightPadIndex] ?? 'C4';
  const feelLabel =
    airPlayMode === 'glide'
      ? 'GLIDE 滑音'
      : snap.rightDensity < 0.35
      ? '1/4 舒缓'
      : snap.rightDensity < 0.72
      ? '1/8 流畅'
      : '1/16 流光';

  return (
    <div className="air-hud-bar" role="status" aria-live="polite" aria-label="实时双手合奏手势状态">
      <div
        className={`air-hud-pill ${
          snap.leftFist ? 'alert' : snap.leftVisible ? 'detected' : ''
        }`}
      >
        <span className="air-hud-tag">L 指挥</span>
        {snap.leftVisible ? (
          snap.leftFist ? (
            <span className="air-hud-text">{LEFT_LAYER_TEXT[0]}（张掌恢复）</span>
          ) : (
            <span className="air-hud-text">
              <strong>{LEFT_LAYER_TEXT[layerIdx]}</strong> · 亮度 {snap.filterPct}%
            </span>
          )
        ) : (
          <span className="air-hud-text muted">1–5 指增减乐队层次 · 握拳静音 · 微抬调亮度</span>
        )}
      </div>

      <div
        className={`air-hud-pill ${
          snap.rightPlaying ? 'pinch' : snap.rightVisible ? 'detected' : ''
        }`}
      >
        <span className="air-hud-tag">R 旋律</span>
        {snap.rightVisible ? (
          snap.rightFist || !snap.rightPlaying ? (
            <span className="air-hud-text muted">轻握休止 · 张开右手掌自动流淌旋律</span>
          ) : (
            <span className="air-hud-text air-hud-right-wrap">
              <span className="air-finger-dots" aria-label="8 键音高指示">
                {Array.from({ length: 8 }).map((_, i) => (
                  <span
                    key={i}
                    className={`air-finger-chip ${snap.rightPadIndex === i ? 'lit' : ''}`}
                  >
                    {i + 1}
                  </span>
                ))}
              </span>
              <strong>{activeNote}</strong>
              <span className="air-hud-note">{feelLabel}</span>
            </span>
          )
        ) : (
          <span className="air-hud-text muted">张掌上下选音 · 左右控疏密 · 握拳即停</span>
        )}
      </div>
    </div>
  );
}
