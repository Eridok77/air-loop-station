import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, CheckCircle2, RotateCcw } from 'lucide-react';
import { InputController } from '../input/InputController';
import { realtimeTelemetry, useWorkstationStore } from '../store/useWorkstationStore';

interface GestureLabPageProps {
  controller: InputController;
}

interface LabLiveTelemetry {
  fps: number;
  leftVisible: boolean;
  leftFist: boolean;
  leftFingers: number;
  leftOpenRatio: number;
  leftHeightPct: number;
  rightVisible: boolean;
  rightTaps: [boolean, boolean, boolean, boolean];
  rightPinchRatio: number;
  rightHigh: boolean;
  rightTarget: string | null;
}

const FINGER_NAMES = ['食指', '中指', '无名指', '小指'];

export function GestureLabPage({ controller }: GestureLabPageProps) {
  const cameraStatus = useWorkstationStore((s) => s.cameraStatus);
  const cameraError = useWorkstationStore((s) => s.cameraError);
  const cal = useWorkstationStore((s) => s.calibration);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [live, setLive] = useState<LabLiveTelemetry>({
    fps: 0,
    leftVisible: false,
    leftFist: false,
    leftFingers: 5,
    leftOpenRatio: 1.85,
    leftHeightPct: 50,
    rightVisible: false,
    rightTaps: [false, false, false, false],
    rightPinchRatio: 1.0,
    rightHigh: false,
    rightTarget: null,
  });

  const [checks, setChecks] = useState({
    leftLayers: false,
    leftFist: false,
    rightTap: false,
    rightRegister: false,
  });

  useEffect(() => {
    controller.handTracker.attachLabElements(videoRef.current, canvasRef.current);
    return () => {
      controller.handTracker.attachLabElements(null, null);
    };
  }, [controller]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const t = realtimeTelemetry;
      setLive({
        fps: t.visionFps,
        leftVisible: t.leftHand.visible,
        leftFist: t.leftHand.fist,
        leftFingers: t.leftHand.fingerCount,
        leftOpenRatio: t.leftHand.opennessRatio,
        leftHeightPct: Math.round((1 - t.leftHand.y) * 100),
        rightVisible: t.rightHand.visible,
        rightTaps: [...t.rightHand.fingerTaps] as [boolean, boolean, boolean, boolean],
        rightPinchRatio: t.rightHand.pinchRatio,
        rightHigh: t.rightHand.registerHigh,
        rightTarget: t.rightHoverTarget,
      });

      setChecks((prev) => {
        const nextLeftLayers =
          prev.leftLayers || (t.leftHand.visible && t.leftHand.fingerCount >= 1 && !t.leftHand.fist);
        const nextFist = prev.leftFist || (t.leftHand.visible && t.leftHand.fist);
        const nextRightTap =
          prev.rightTap || (t.rightHand.visible && t.rightHand.fingerTaps.some(Boolean));
        const nextRightReg =
          prev.rightRegister || (t.rightHand.visible && t.rightHand.registerHigh);
        if (
          nextLeftLayers === prev.leftLayers &&
          nextFist === prev.leftFist &&
          nextRightTap === prev.rightTap &&
          nextRightReg === prev.rightRegister
        ) {
          return prev;
        }
        return {
          leftLayers: nextLeftLayers,
          leftFist: nextFist,
          rightTap: nextRightTap,
          rightRegister: nextRightReg,
        };
      });
    }, 80);
    return () => window.clearInterval(id);
  }, []);

  const isActive = cameraStatus === 'active';
  const isLoading = cameraStatus === 'loading';

  const pinchMeterPct = Math.max(0, Math.min(100, (1 - live.rightPinchRatio / 1.1) * 100));
  const pinchThresholdPct = Math.max(0, Math.min(100, (1 - cal.pinchEnter / 1.1) * 100));

  const fistMeterPct = Math.max(0, Math.min(100, (1 - (live.leftOpenRatio - 0.7) / 1.4) * 100));
  const fistThresholdPct = Math.max(0, Math.min(100, (1 - (cal.fistEnter - 0.7) / 1.4) * 100));

  const activeTapIdx = live.rightTaps.findIndex(Boolean);

  return (
    <div className="studio-page-content">
      <div className="page-header-row">
        <div>
          <span className="page-eyebrow">DUAL-HAND ENSEMBLE CALIBRATION</span>
          <h1 className="page-title">双手合奏手势调试室</h1>
          <p className="page-subtitle">
            实时观察左手 1–5 指乐队计数与右手四指轻触灵敏度，无需瞄准屏幕按钮，调校手感后自动保存
          </p>
        </div>

        <div className="page-header-actions">
          <button
            type="button"
            className="hud-btn ghost"
            onClick={() => controller.resetCalibration()}
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>恢复默认</span>
          </button>

          <button
            type="button"
            className={`hud-btn ${isActive ? 'active' : 'primary'}`}
            onClick={() => void controller.toggleCamera()}
          >
            {isActive ? <CameraOff size={13} aria-hidden="true" /> : <Camera size={13} aria-hidden="true" />}
            <span>{isActive ? '关闭摄像头' : isLoading ? '模型加载中…' : '开启摄像头调试'}</span>
          </button>
        </div>
      </div>

      <div className="studio-grid-2col">
        <div className="studio-stack">
          <section className="rack-card">
            <div className="rack-card-header">
              <h2 className="rack-title">OPTICAL TRACKING MONITOR</h2>
              <span className="rack-meta-badge">
                {isActive ? `ACTIVE · ${live.fps} FPS` : cameraStatus.toUpperCase()}
              </span>
            </div>

            <div className="lab-video-stage">
              <video
                ref={videoRef}
                className="cam-video"
                playsInline
                muted
                autoPlay
                style={{ opacity: isActive ? 0.9 : 0 }}
              />
              <canvas
                ref={canvasRef}
                className="cam-overlay-canvas"
                width={640}
                height={360}
              />
              {!isActive && (
                <div className="lab-video-empty">
                  <Camera size={26} aria-hidden="true" />
                  <p>
                    {isLoading
                      ? '正在加载 MediaPipe 21 点手部识别模型…'
                      : cameraError ?? '点击右上角“开启摄像头调试”，实时测试左手 1–5 指指挥与右手四指弹奏'}
                  </p>
                  <button
                    type="button"
                    className="hud-btn primary"
                    onClick={() => void controller.toggleCamera()}
                  >
                    <Camera size={13} aria-hidden="true" />
                    <span>开启摄像头</span>
                  </button>
                </div>
              )}
            </div>

            <div className="check-grid" aria-label="双手合奏实时自检靶场">
              <div className={`check-card ${checks.leftLayers ? 'passed' : ''}`}>
                <CheckCircle2 size={14} aria-hidden="true" />
                <div>
                  <strong>1. 左手 1–5 指指挥乐队</strong>
                  <span>
                    {live.leftVisible
                      ? `当前识别 ${live.leftFingers} 指 · 亮度 ${live.leftHeightPct}%`
                      : '举起左手伸出 1–5 根手指'}
                  </span>
                </div>
              </div>

              <div className={`check-card ${checks.leftFist ? 'passed' : ''}`}>
                <CheckCircle2 size={14} aria-hidden="true" />
                <div>
                  <strong>2. 左手握拳 DROP</strong>
                  <span>{live.leftFist ? '已触发静音蓄力!' : '握紧左拳测试瞬时留白'}</span>
                </div>
              </div>

              <div className={`check-card ${checks.rightTap ? 'passed' : ''}`}>
                <CheckCircle2 size={14} aria-hidden="true" />
                <div>
                  <strong>3. 右手拇指触四指弹音</strong>
                  <span>
                    {activeTapIdx >= 0
                      ? `正在弹奏：${FINGER_NAMES[activeTapIdx]}!`
                      : live.rightTarget ?? '拇指轻触食/中/无名/小指'}
                  </span>
                </div>
              </div>

              <div className={`check-card ${checks.rightRegister ? 'passed' : ''}`}>
                <CheckCircle2 size={14} aria-hidden="true" />
                <div>
                  <strong>4. 抬高右手切高音区</strong>
                  <span>
                    {live.rightVisible
                      ? `当前：${live.rightHigh ? '高音区 (BRIGHT)' : '低音区 (WARM)'}`
                      : '将右手向上抬高测试八度切换'}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className="rack-card">
            <div className="rack-card-header">
              <h2 className="rack-title">REAL-TIME THRESHOLD METERS</h2>
              <span className="rack-meta-badge">越过竖线即触发</span>
            </div>

            <div className="gauge-stack">
              <div className="gauge-row">
                <div className="studio-slider-meta">
                  <span>右手四指轻触紧度（最近指尖）</span>
                  <span>
                    当前比值 {live.rightPinchRatio.toFixed(2)} / 阈值 &lt; {cal.pinchEnter.toFixed(2)}
                  </span>
                </div>
                <div className="gauge-track">
                  <div
                    className={`gauge-fill ${activeTapIdx >= 0 ? 'triggered' : ''}`}
                    style={{ width: `${live.rightVisible ? pinchMeterPct : 0}%` }}
                  />
                  <span
                    className="gauge-threshold-pin"
                    style={{ left: `${pinchThresholdPct}%` }}
                    title="当前轻触触发线"
                  />
                </div>
              </div>

              <div className="gauge-row">
                <div className="studio-slider-meta">
                  <span>左手握拳紧度（越右越紧）</span>
                  <span>
                    当前张开度 {live.leftOpenRatio.toFixed(2)} / 阈值 &lt; {cal.fistEnter.toFixed(2)}
                  </span>
                </div>
                <div className="gauge-track">
                  <div
                    className={`gauge-fill ${live.leftFist ? 'alert' : ''}`}
                    style={{ width: `${live.leftVisible ? fistMeterPct : 0}%` }}
                  />
                  <span
                    className="gauge-threshold-pin"
                    style={{ left: `${fistThresholdPct}%` }}
                    title="当前握拳触发线"
                  />
                </div>
              </div>
            </div>
          </section>
        </div>

        <div className="studio-stack">
          <section className="rack-card">
            <div className="rack-card-header">
              <h2 className="rack-title">TRACKING &amp; SENSITIVITY TUNING</h2>
              <span className="rack-meta-badge">AUTO-SAVED</span>
            </div>

            <div className="slider-grid">
              <label className="studio-slider-row">
                <div className="studio-slider-meta">
                  <span>右手四指轻触灵敏度（Finger Tap）</span>
                  <span>{cal.pinchEnter.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.32}
                  max={0.64}
                  step={0.02}
                  value={cal.pinchEnter}
                  onChange={(e) =>
                    controller.updateCalibration({ pinchEnter: Number(e.target.value) })
                  }
                />
                <span className="slider-hint">数值越大，拇指轻轻靠近食/中/无名/小指就发声（推荐 0.48）</span>
              </label>

              <label className="studio-slider-row">
                <div className="studio-slider-meta">
                  <span>单指连击防抖冷却（Tap Cooldown）</span>
                  <span>{cal.stringCooldownMs} ms</span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={150}
                  step={5}
                  value={cal.stringCooldownMs}
                  onChange={(e) =>
                    controller.updateCalibration({ stringCooldownMs: Number(e.target.value) })
                  }
                />
                <span className="slider-hint">防止手指轻轻颤动时连发两下重音（推荐 55–90 ms）</span>
              </label>

              <label className="studio-slider-row">
                <div className="studio-slider-meta">
                  <span>左手握拳 Drop 灵敏度（Fist Threshold）</span>
                  <span>{cal.fistEnter.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={1.05}
                  max={1.52}
                  step={0.02}
                  value={cal.fistEnter}
                  onChange={(e) =>
                    controller.updateCalibration({ fistEnter: Number(e.target.value) })
                  }
                />
                <span className="slider-hint">数值越大越容易半握即静音，调小防误触</span>
              </label>

              <label className="studio-slider-row">
                <div className="studio-slider-meta">
                  <span>握拳防抖确认时长（Fist Hold）</span>
                  <span>{cal.fistHoldMs} ms</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={140}
                  step={5}
                  value={cal.fistHoldMs}
                  onChange={(e) =>
                    controller.updateCalibration({ fistHoldMs: Number(e.target.value) })
                  }
                />
              </label>

              <label className="studio-slider-row">
                <div className="studio-slider-meta">
                  <span>高度与挥动平滑速度（OneEuro Cutoff）</span>
                  <span>{cal.minCutoff.toFixed(1)} Hz</span>
                </div>
                <input
                  type="range"
                  min={1.2}
                  max={6.0}
                  step={0.1}
                  value={cal.minCutoff}
                  onChange={(e) =>
                    controller.updateCalibration({ minCutoff: Number(e.target.value) })
                  }
                />
                <span className="slider-hint">越高越跟手，越低越柔顺防抖（推荐 3.6）</span>
              </label>

              <label className="studio-slider-row">
                <div className="studio-slider-meta">
                  <span>横挥琶音响应加速（Beta）</span>
                  <span>{cal.beta.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={1.2}
                  step={0.05}
                  value={cal.beta}
                  onChange={(e) => controller.updateCalibration({ beta: Number(e.target.value) })}
                />
                <span className="slider-hint">调高让右手横向轻挥琶音更干脆利落</span>
              </label>

              <label className="studio-slider-row">
                <div className="studio-slider-meta">
                  <span>摄像头舒适区边界（Active Margin）</span>
                  <span>{Math.round(cal.activeMargin * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.04}
                  max={0.24}
                  step={0.01}
                  value={cal.activeMargin}
                  onChange={(e) =>
                    controller.updateCalibration({ activeMargin: Number(e.target.value) })
                  }
                />
                <span className="slider-hint">适当增大后，手只需小幅上下移动即可切换高/低音区与空间亮度</span>
              </label>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
