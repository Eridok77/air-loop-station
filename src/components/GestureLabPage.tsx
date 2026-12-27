import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, CheckCircle2, RotateCcw } from 'lucide-react';
import { SCALES } from '../audio/scales';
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
  rightFist: boolean;
  rightPlaying: boolean;
  rightOpenRatio: number;
  rightPadIndex: number;
  rightDensity: number;
}

export function GestureLabPage({ controller }: GestureLabPageProps) {
  const cameraStatus = useWorkstationStore((s) => s.cameraStatus);
  const cameraError = useWorkstationStore((s) => s.cameraError);
  const cal = useWorkstationStore((s) => s.calibration);
  const scale = useWorkstationStore((s) => s.scale);
  const airPlayMode = useWorkstationStore((s) => s.airPlayMode);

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
    rightFist: false,
    rightPlaying: false,
    rightOpenRatio: 1.85,
    rightPadIndex: 0,
    rightDensity: 0.5,
  });

  const [checks, setChecks] = useState({
    leftLayers: false,
    leftFist: false,
    rightPlay: false,
    rightRest: false,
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
        rightFist: t.rightHand.fist,
        rightPlaying: t.rightHand.airPlaying,
        rightOpenRatio: t.rightHand.opennessRatio,
        rightPadIndex: t.rightHand.airPadIndex,
        rightDensity: t.rightHand.airDensity,
      });

      setChecks((prev) => {
        const nextLeftLayers =
          prev.leftLayers || (t.leftHand.visible && t.leftHand.fingerCount >= 1 && !t.leftHand.fist);
        const nextFist = prev.leftFist || (t.leftHand.visible && t.leftHand.fist);
        const nextRightPlay = prev.rightPlay || (t.rightHand.visible && t.rightHand.airPlaying);
        const nextRightRest = prev.rightRest || (t.rightHand.visible && t.rightHand.fist);
        if (
          nextLeftLayers === prev.leftLayers &&
          nextFist === prev.leftFist &&
          nextRightPlay === prev.rightPlay &&
          nextRightRest === prev.rightRest
        ) {
          return prev;
        }
        return {
          leftLayers: nextLeftLayers,
          leftFist: nextFist,
          rightPlay: nextRightPlay,
          rightRest: nextRightRest,
        };
      });
    }, 80);
    return () => window.clearInterval(id);
  }, []);

  const isActive = cameraStatus === 'active';
  const isLoading = cameraStatus === 'loading';

  const rightOpenPct = Math.max(0, Math.min(100, ((live.rightOpenRatio - 0.8) / 1.3) * 100));
  const rightOpenThresholdPct = Math.max(0, Math.min(100, ((cal.fistEnter - 0.8) / 1.3) * 100));

  const fistMeterPct = Math.max(0, Math.min(100, (1 - (live.leftOpenRatio - 0.7) / 1.4) * 100));
  const fistThresholdPct = Math.max(0, Math.min(100, (1 - (cal.fistEnter - 0.7) / 1.4) * 100));

  const activeNote = SCALES[scale].padNotes[live.rightPadIndex] ?? 'C4';
  const feelText =
    live.rightDensity < 0.35 ? '舒缓 (1/4)' : live.rightDensity < 0.72 ? '流畅 (1/8)' : '流光 (1/16)';

  return (
    <div className="studio-page-content">
      <div className="page-header-row">
        <div>
          <span className="page-eyebrow">ZERO-PINCH AIR RIBBON &amp; CONDUCTOR LAB</span>
          <h1 className="page-title">双手隔空手势调试室</h1>
          <p className="page-subtitle">
            彻底告别捏手指！右手自然张掌上下移动自动流淌 8 音旋律、轻握即停；左手 1–5 指指挥乐队层次
          </p>
        </div>

        <div className="page-header-actions">
          <div className="segmented" role="group" aria-label="右手演奏模式切换">
            <button
              type="button"
              className={`segmented-btn ${airPlayMode === 'arp' ? 'active' : ''}`}
              aria-pressed={airPlayMode === 'arp'}
              onClick={() => controller.setAirPlayMode('arp')}
              title="张掌悬停即按节拍自动织出和谐琶音"
            >
              AUTO-ARP 自动流淌
            </button>
            <button
              type="button"
              className={`segmented-btn ${airPlayMode === 'glide' ? 'active' : ''}`}
              aria-pressed={airPlayMode === 'glide'}
              onClick={() => controller.setAirPlayMode('glide')}
              title="悬停不连发，跨入新音区才奏响单音"
            >
              GLIDE 滑音独奏
            </button>
          </div>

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
                      ? '正在初始化本地手部识别模型…'
                      : cameraError ?? '点击下方按钮开启摄像头，实时测试左手 1–5 指指挥与右手隔空旋律'}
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

              <div className={`check-card ${checks.rightPlay ? 'passed' : ''}`}>
                <CheckCircle2 size={14} aria-hidden="true" />
                <div>
                  <strong>3. 右手张掌选音演奏</strong>
                  <span>
                    {live.rightVisible && live.rightPlaying
                      ? `PAD 0${live.rightPadIndex + 1} (${activeNote}) · ${feelText}`
                      : '自然张开右手掌上下移动'}
                  </span>
                </div>
              </div>

              <div className={`check-card ${checks.rightRest ? 'passed' : ''}`}>
                <CheckCircle2 size={14} aria-hidden="true" />
                <div>
                  <strong>4. 右手轻握拳休止</strong>
                  <span>
                    {live.rightVisible && live.rightFist
                      ? '已静音休止（张掌即续奏）'
                      : '轻握右拳测试随时停奏'}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className="rack-card">
            <div className="rack-card-header">
              <h2 className="rack-title">REAL-TIME GATE METERS</h2>
              <span className="rack-meta-badge">越过竖线切换张掌 / 握拳</span>
            </div>

            <div className="gauge-stack">
              <div className="gauge-row">
                <div className="studio-slider-meta">
                  <span>右手张掌演奏门限（越右越张开）</span>
                  <span>
                    张开度 {live.rightOpenRatio.toFixed(2)} / 演奏线 &gt; {cal.fistEnter.toFixed(2)}
                  </span>
                </div>
                <div className="gauge-track">
                  <div
                    className={`gauge-fill ${live.rightPlaying ? 'triggered' : ''}`}
                    style={{ width: `${live.rightVisible ? rightOpenPct : 0}%` }}
                  />
                  <span
                    className="gauge-threshold-pin"
                    style={{ left: `${rightOpenThresholdPct}%` }}
                    title="张掌演奏 / 握拳休止分界线"
                  />
                </div>
              </div>

              <div className="gauge-row">
                <div className="studio-slider-meta">
                  <span>左手握拳 DROP 紧度（越右越紧）</span>
                  <span>
                    张开度 {live.leftOpenRatio.toFixed(2)} / 握拳线 &lt; {cal.fistEnter.toFixed(2)}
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
                    title="握拳触发线"
                  />
                </div>
              </div>
            </div>
          </section>
        </div>

        <div className="studio-stack">
          <section className="rack-card">
            <div className="rack-card-header">
              <h2 className="rack-title">TRACKING &amp; ERGONOMICS TUNING</h2>
              <span className="rack-meta-badge">AUTO-SAVED</span>
            </div>

            <div className="slider-grid">
              <label className="studio-slider-row">
                <div className="studio-slider-meta">
                  <span>音符防抖冷却间隔（Note Cooldown）</span>
                  <span>{cal.stringCooldownMs} ms</span>
                </div>
                <input
                  type="range"
                  min={45}
                  max={160}
                  step={5}
                  value={cal.stringCooldownMs}
                  onChange={(e) =>
                    controller.updateCalibration({ stringCooldownMs: Number(e.target.value) })
                  }
                />
                <span className="slider-hint">防止上下滑音时同一拍重复连击（推荐 55–85 ms）</span>
              </label>

              <label className="studio-slider-row">
                <div className="studio-slider-meta">
                  <span>握拳判定灵敏度（Fist Gate）</span>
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
                <span className="slider-hint">同时控制左手 DROP 与右手握拳休止：越大越容易轻握触发</span>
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
                  <span>手部高度平滑速度（OneEuro Cutoff）</span>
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
                  <span>快速滑音加速度响应（Beta）</span>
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
              </label>

              <label className="studio-slider-row">
                <div className="studio-slider-meta">
                  <span>摄像头舒适活动区（Active Margin）</span>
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
                <span className="slider-hint">适当增大后，右手只需小幅上下移动即可轻松覆盖全部 8 个音高</span>
              </label>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
