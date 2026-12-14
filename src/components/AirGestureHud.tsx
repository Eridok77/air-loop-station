import { useEffect, useState } from 'react';
import { realtimeTelemetry, useWorkstationStore } from '../store/useWorkstationStore';

interface GestureHudSnapshot {
  leftVisible: boolean;
  leftFist: boolean;
  leftFingers: number;
  filterPct: number;
  rightVisible: boolean;
  rightTaps: [boolean, boolean, boolean, boolean];
  rightHigh: boolean;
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

const FINGER_SHORT = ['食', '中', '无', '小'];

/**
 * Live Dual-Hand Ensemble telemetry bar.
 * Clearly shows Left-hand conductor finger count (0..5) and Right-hand 4-finger tap LEDs + octave register.
 */
export function AirGestureHud() {
  const cameraStatus = useWorkstationStore((s) => s.cameraStatus);
  const [snap, setSnap] = useState<GestureHudSnapshot>({
    leftVisible: false,
    leftFist: false,
    leftFingers: 5,
    filterPct: 82,
    rightVisible: false,
    rightTaps: [false, false, false, false],
    rightHigh: false,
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
        rightTaps: [...t.rightHand.fingerTaps] as [boolean, boolean, boolean, boolean],
        rightHigh: t.rightHand.registerHigh,
        rightTarget: t.rightHoverTarget,
      });
    }, 80);
    return () => window.clearInterval(id);
  }, [cameraStatus]);

  if (cameraStatus !== 'active') return null;

  const anyRightTap = snap.rightTaps.some(Boolean);
  const layerIdx = snap.leftFist ? 0 : Math.max(0, Math.min(5, snap.leftFingers));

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
          anyRightTap ? 'pinch' : snap.rightVisible ? 'detected' : ''
        }`}
      >
        <span className="air-hud-tag">R 演奏</span>
        {snap.rightVisible ? (
          <span className="air-hud-text air-hud-right-wrap">
            <span className="air-finger-dots" aria-label="右手四指触发状态">
              {FINGER_SHORT.map((label, i) => (
                <span key={label} className={`air-finger-chip ${snap.rightTaps[i] ? 'lit' : ''}`}>
                  {label}
                </span>
              ))}
            </span>
            <strong>{snap.rightHigh ? '高音区' : '低音区'}</strong>
            <span className="air-hud-note">{snap.rightTarget ?? '拇指触指弹音 · 横挥琶音'}</span>
          </span>
        ) : (
          <span className="air-hud-text muted">拇指触食/中/无名/小指弹音 · 抬手高八度 · 横挥琶音</span>
        )}
      </div>
    </div>
  );
}
