import { useEffect, useState } from 'react';
import { realtimeTelemetry, useWorkstationStore } from '../store/useWorkstationStore';

interface GestureHudSnapshot {
  leftVisible: boolean;
  leftFist: boolean;
  filterPct: number;
  rightVisible: boolean;
  rightPinching: boolean;
  rightTarget: string | null;
}

/**
 * Live audiophile air-gesture telemetry & movement-command bar.
 * Visible only while camera tracking is active; samples telemetry at 10Hz to keep 60fps WebGL clean.
 */
export function AirGestureHud() {
  const cameraStatus = useWorkstationStore((s) => s.cameraStatus);
  const [snap, setSnap] = useState<GestureHudSnapshot>({
    leftVisible: false,
    leftFist: false,
    filterPct: 82,
    rightVisible: false,
    rightPinching: false,
    rightTarget: null,
  });

  useEffect(() => {
    if (cameraStatus !== 'active') return;
    const id = window.setInterval(() => {
      const t = realtimeTelemetry;
      setSnap({
        leftVisible: t.leftHand.visible,
        leftFist: t.leftHand.fist,
        filterPct: Math.round(t.filterHaloLevel * 100),
        rightVisible: t.rightHand.visible,
        rightPinching: t.rightHand.pinching,
        rightTarget: t.rightHoverTarget,
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [cameraStatus]);

  if (cameraStatus !== 'active') return null;

  return (
    <div className="air-hud-bar" role="status" aria-live="polite" aria-label="实时隔空手势指令状态">
      <div
        className={`air-hud-pill ${
          snap.leftFist ? 'alert' : snap.leftVisible ? 'detected' : ''
        }`}
      >
        <span className="air-hud-tag">L 左手</span>
        {snap.leftVisible ? (
          snap.leftFist ? (
            <span className="air-hud-text">握拳 · BEAT DROP 静音中（松掌恢复）</span>
          ) : (
            <span className="air-hud-text">
              上下移控滤波 <strong>{snap.filterPct}%</strong> · 握拳瞬时静音
            </span>
          )
        ) : (
          <span className="air-hud-text muted">上下移 = 滤波 FILTER · 握拳 = 瞬时静音</span>
        )}
      </div>

      <div
        className={`air-hud-pill ${
          snap.rightPinching ? 'pinch' : snap.rightVisible ? 'detected' : ''
        }`}
      >
        <span className="air-hud-tag">R 右手</span>
        {snap.rightVisible ? (
          <span className="air-hud-text">
            {snap.rightPinching ? <strong>● 捏合触发 · </strong> : null}
            {snap.rightTarget ?? '左右划过右侧 6 弦演奏 · 移至按键处捏合切换'}
          </span>
        ) : (
          <span className="air-hud-text muted">左右划 = 拨 6 弦 · 捏合 = 切轨/叠录</span>
        )}
      </div>
    </div>
  );
}
