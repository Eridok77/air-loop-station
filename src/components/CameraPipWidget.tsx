import { useEffect, useRef } from 'react';
import { Camera, CameraOff, ChevronDown, ChevronUp } from 'lucide-react';
import { InputController } from '../input/InputController';
import { useWorkstationStore, workstationStore } from '../store/useWorkstationStore';

interface CameraPipWidgetProps {
  controller: InputController;
  hidden?: boolean;
}

/**
 * Bottom-right dark-glass CAM TRACKING mini monitor.
 * Stays tucked as a compact brass-accent pill when cameraStatus === 'off' so an empty black box
 * never occludes bottom console controls on laptops/tablets; smoothly expands once active.
 */
export function CameraPipWidget({ controller, hidden = false }: CameraPipWidgetProps) {
  const cameraStatus = useWorkstationStore((s) => s.cameraStatus);
  const cameraError = useWorkstationStore((s) => s.cameraError);
  const collapsed = useWorkstationStore((s) => s.cameraCollapsed);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    controller.handTracker.attachElements(videoRef.current, canvasRef.current);
  }, [controller, collapsed, cameraStatus]);

  const isActive = cameraStatus === 'active';
  const isLoading = cameraStatus === 'loading';
  const isError = cameraStatus === 'denied' || cameraStatus === 'unsupported';
  const isOff = cameraStatus === 'off';

  // Auto-compact when completely off so no empty black box covers the stage or bottom dock!
  const showFrame = !isOff && !collapsed;

  const statusText = isActive
    ? 'CAM TRACKING'
    : isLoading
    ? 'LOADING MODEL...'
    : isError
    ? 'CAM UNAVAILABLE'
    : 'CAM OFF · 开启隔空手势';

  const ledClass = isActive
    ? 'active'
    : isLoading
    ? 'loading'
    : isError
    ? 'error'
    : '';

  return (
    <aside
      className={`cam-widget ${isActive ? 'active' : ''} ${!showFrame ? 'collapsed' : ''} ${
        hidden ? 'cam-hidden' : ''
      }`}
      aria-label="摄像头隔空手势追踪小窗"
      aria-hidden={hidden}
    >
      <div
        className="cam-preview-frame"
        style={{ display: showFrame ? 'block' : 'none' }}
      >
        <video
          ref={videoRef}
          className="cam-video"
          playsInline
          muted
          autoPlay
          style={{ opacity: isActive ? 0.88 : 0 }}
        />
        <canvas
          ref={canvasRef}
          className="cam-overlay-canvas"
          width={224}
          height={126}
        />

        {!isActive && (
          <div className="cam-placeholder">
            {isLoading ? (
              <span>正在加载本地手势模型…</span>
            ) : isError ? (
              <span>{cameraError ?? '无法访问摄像头，鼠触模式完整可用'}</span>
            ) : null}
          </div>
        )}
      </div>

      <div className="cam-footer">
        <button
          type="button"
          className="cam-status-btn"
          aria-pressed={isActive}
          onClick={() => void controller.toggleCamera()}
          title={isActive ? '点击关闭摄像头追踪 (快捷键 C)' : '点击开启摄像头隔空手势 (快捷键 C)'}
        >
          <span className={`cam-led ${ledClass}`} aria-hidden="true" />
          <span>{statusText}</span>
        </button>

        <div className="cam-actions">
          <button
            type="button"
            className="cam-icon-btn"
            aria-label={isActive ? '关闭摄像头' : '开启摄像头'}
            onClick={() => void controller.toggleCamera()}
          >
            {isActive ? <CameraOff size={13} aria-hidden="true" /> : <Camera size={13} aria-hidden="true" />}
          </button>

          {!isOff && (
            <button
              type="button"
              className="cam-icon-btn"
              aria-label={collapsed ? '展开监控画面' : '折叠监控画面'}
              onClick={() => workstationStore.setCameraCollapsed(!collapsed)}
            >
              {collapsed ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
