import { useEffect, useRef } from 'react';
import { Camera, CameraOff, ChevronDown, ChevronUp } from 'lucide-react';
import { InputController } from '../input/InputController';
import { useWorkstationStore, workstationStore } from '../store/useWorkstationStore';

interface CameraPipWidgetProps {
  controller: InputController;
  hidden?: boolean;
}

/**
 * Bottom-right dark-glass CAM TRACKING mini monitor matching docs/UI_DESIGN.md.
 * Keeps its video element mounted even when visually tucked away on Gesture Lab so stream stays continuous.
 */
export function CameraPipWidget({ controller, hidden = false }: CameraPipWidgetProps) {
  const cameraStatus = useWorkstationStore((s) => s.cameraStatus);
  const cameraError = useWorkstationStore((s) => s.cameraError);
  const collapsed = useWorkstationStore((s) => s.cameraCollapsed);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    controller.handTracker.attachElements(videoRef.current, canvasRef.current);
  }, [controller, collapsed]);

  const isActive = cameraStatus === 'active';
  const isLoading = cameraStatus === 'loading';
  const isError = cameraStatus === 'denied' || cameraStatus === 'unsupported';

  const statusText = isActive
    ? 'CAM TRACKING'
    : isLoading
    ? 'LOADING MODEL...'
    : isError
    ? 'CAM UNAVAILABLE'
    : 'CAM OFF';

  const ledClass = isActive
    ? 'active'
    : isLoading
    ? 'loading'
    : isError
    ? 'error'
    : '';

  return (
    <aside
      className={`cam-widget ${isActive ? 'active' : ''} ${collapsed ? 'collapsed' : ''} ${
        hidden ? 'cam-hidden' : ''
      }`}
      aria-label="摄像头隔空手势追踪小窗"
      aria-hidden={hidden}
    >
      <div
        className="cam-preview-frame"
        style={{ display: collapsed ? 'none' : 'block' }}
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
              <span>正在初始化手部识别模型…</span>
            ) : isError ? (
              <span>{cameraError ?? '无法访问摄像头，已切换至鼠触双模'}</span>
            ) : (
              <>
                <Camera size={18} aria-hidden="true" />
                <span>点击下方开启摄像头隔空混音</span>
              </>
            )}
          </div>
        )}
      </div>

      <div className="cam-footer">
        <button
          type="button"
          className="cam-status-btn"
          aria-pressed={isActive}
          onClick={() => void controller.toggleCamera()}
          title={isActive ? '点击关闭摄像头追踪' : '点击开启摄像头隔空追踪'}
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

          <button
            type="button"
            className="cam-icon-btn"
            aria-label={collapsed ? '展开监控画面' : '折叠监控画面'}
            onClick={() => workstationStore.setCameraCollapsed(!collapsed)}
          >
            {collapsed ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
          </button>
        </div>
      </div>
    </aside>
  );
}
