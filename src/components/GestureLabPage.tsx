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
  leftOpenRatio: number;
  leftHeightPct: number;
  rightVisible: boolean;
  rightPinching: boolean;
  rightPinchRatio: number;
  rightTarget: string | null;
}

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
    leftOpenRatio: 1.85,
    leftHeightPct: 50,
    rightVisible: false,
    rightPinching: false,
    rightPinchRatio: 1.0,
    rightTarget: null,
  });

  // Self-check achievements that light up as the user tests each gesture live
  const [checks, setChecks] = useState({
    leftSeen: false,
    leftFist: false,
    rightSeen: false,
    rightPinch: false,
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
        leftOpenRatio: t.leftHand.opennessRatio,
        leftHeightPct: Math.round((1 - t.leftHand.y) * 100),
        rightVisible: t.rightHand.visible,
        rightPinching: t.rightHand.pinching,
        rightPinchRatio: t.rightHand.pinchRatio,
        rightTarget: t.rightHoverTarget,
      });

      setChecks((prev) => {
        const nextLeft = prev.leftSeen || t.leftHand.visible;
        const nextFist = prev.leftFist || (t.leftHand.visible && t.leftHand.fist);
        const nextRight = prev.rightSeen || t.rightHand.visible;
        const nextPinch = prev.rightPinch || (t.rightHand.visible && t.rightHand.pinching);
        if (
          nextLeft === prev.leftSeen &&
          nextFist === prev.leftFist &&
          nextRight === prev.rightSeen &&
          nextPinch === prev.rightPinch
        ) {
          return prev;
        }
        return {
          leftSeen: nextLeft,
          leftFist: nextFist,
          rightSeen: nextRight,
          rightPinch: nextPinch,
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

  return (
    <div className="studio-page-content">
      <div className="page-header-row">
        <div>
          <span className="page-eyebrow">OPTICAL TRACKING &amp; CALIBRATION</span>
          <h1 className="page-title">隔空手势调试实验室</h1>
          <p className="page-subtitle">
            微调摄像头舒适区、捏合/握拳触发阈值与平滑响应速度，改动实时生效并自动保存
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
        {/* Left: Large Live Camera Viewport + Self-Check Targets */}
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
                      : cameraError ?? '点击右上角“开启摄像头调试”，实时观察舒适区与 21 点骨架'}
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

            {/* Live Gesture Verification Targets */}
            <div className="check-grid" aria-label="手势实时自检靶场">
              <div className={`check-card ${checks.leftSeen ? 'passed' : ''}`}>
                <CheckCircle2 size={14} aria-hidden="true" />
                <div>
                  <strong>1. 左手入镜 [L]</strong>
                  <span>{live.leftVisible ? `高度 ${live.leftHeightPct}%` : '举起左手至虚线左侧'}</span>
                </div>
              </div>

              <div className={`check-card ${checks.leftFist ? 'passed' : ''}`}>
                <CheckCircle2 size={14} aria-hidden="true" />
                <div>
                  <strong>2. 左手握拳 DROP</strong>
                  <span>{live.leftFist ? '已触发静音!' : '握紧左拳测试'}</span>
                </div>
              </div>

              <div className={`check-card ${checks.rightSeen ? 'passed' : ''}`}>
                <CheckCircle2 size={14} aria-hidden="true" />
                <div>
                  <strong>3. 右手入镜 [R]</strong>
                  <span>{live.rightVisible ? live.rightTarget ?? '已锁定指尖' : '举起右手至中右侧'}</span>
                </div>
              </div>

              <div className={`check-card ${checks.rightPinch ? 'passed' : ''}`}>
                <CheckCircle2 size={14} aria-hidden="true" />
                <div>
                  <strong>4. 右手捏合 PINCH</strong>
                  <span>{live.rightPinching ? '已触发捏合!' : '拇指+食指轻捏测试'}</span>
                </div>
              </div>
            </div>
          </section>

          {/* Live Threshold Gauges */}
          <section className="rack-card">
            <div className="rack-card-header">
              <h2 className="rack-title">REAL-TIME THRESHOLD METERS</h2>
              <span className="rack-meta-badge">越过竖线即触发</span>
            </div>

            <div className="gauge-stack">
              <div className="gauge-row">
                <div className="studio-slider-meta">
                  <span>右手捏合紧度（越右越紧）</span>
                  <span>
                    当前比值 {live.rightPinchRatio.toFixed(2)} / 阈值 &lt; {cal.pinchEnter.toFixed(2)}
                  </span>
                </div>
                <div className="gauge-track">
                  <div
                    className={`gauge-fill ${live.rightPinching ? 'triggered' : ''}`}
                    style={{ width: `${live.rightVisible ? pinchMeterPct : 0}%` }}
                  />
                  <span
                    className="gauge-threshold-pin"
                    style={{ left: `${pinchThresholdPct}%` }}
                    title="当前捏合触发线"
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

        {/* Right: Precision Calibration Sliders */}
        <div className="studio-stack">
          <section className="rack-card">
            <div className="rack-card-header">
              <h2 className="rack-title">TRACKING &amp; SENSITIVITY TUNING</h2>
              <span className="rack-meta-badge">AUTO-SAVED</span>
            </div>

            <div className="slider-grid">
              <label className="studio-slider-row">
                <div className="studio-slider-meta">
                  <span>基础跟手速度（OneEuro Cutoff）</span>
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
                <span className="slider-hint">越高越跟手，越低越平滑防抖（推荐 3.6）</span>
              </label>

              <label className="studio-slider-row">
                <div className="studio-slider-meta">
                  <span>快速扫弦动态加速（Beta）</span>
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
                <span className="slider-hint">调高可消除快速挥手划弦时的尾随延迟</span>
              </label>

              <label className="studio-slider-row">
                <div className="studio-slider-meta">
                  <span>右手捏合灵敏度（Pinch Threshold）</span>
                  <span>{cal.pinchEnter.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={0.64}
                  step={0.02}
                  value={cal.pinchEnter}
                  onChange={(e) =>
                    controller.updateCalibration({ pinchEnter: Number(e.target.value) })
                  }
                />
                <span className="slider-hint">数值越大越容易轻捏触发（推荐 0.48）</span>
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
                  <span>舒适区边界收缩（Active Zone Margin）</span>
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
                <span className="slider-hint">适当增大后，手移动幅度更小即可覆盖 6 根弦全宽</span>
              </label>

              <label className="studio-slider-row">
                <div className="studio-slider-meta">
                  <span>单手模式左右分区线（Split X）</span>
                  <span>{Math.round(cal.singleHandSplitX * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={0.55}
                  step={0.02}
                  value={cal.singleHandSplitX}
                  onChange={(e) =>
                    controller.updateCalibration({ singleHandSplitX: Number(e.target.value) })
                  }
                />
                <span className="slider-hint">单手入镜时，竖线左侧控滤波，右侧直接弹琴切轨</span>
              </label>

              <label className="studio-slider-row">
                <div className="studio-slider-meta">
                  <span>琴弦重触发冷却（String Cooldown）</span>
                  <span>{cal.stringCooldownMs} ms</span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={140}
                  step={5}
                  value={cal.stringCooldownMs}
                  onChange={(e) =>
                    controller.updateCalibration({ stringCooldownMs: Number(e.target.value) })
                  }
                />
              </label>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
