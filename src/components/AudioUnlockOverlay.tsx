import { Power } from 'lucide-react';
import { InputController } from '../input/InputController';
import { useWorkstationStore } from '../store/useWorkstationStore';

interface AudioUnlockOverlayProps {
  controller: InputController;
}

/**
 * Restrained lower-center hardware activation bar shown until the browser AudioContext is unlocked.
 */
export function AudioUnlockOverlay({ controller }: AudioUnlockOverlayProps) {
  const poweredOn = useWorkstationStore((s) => s.poweredOn);

  if (poweredOn) return null;

  return (
    <button
      type="button"
      className="unlock-strip"
      onClick={() => void controller.ensureAudioUnlocked(true)}
      aria-label="启动 AIR LOOP 音频引擎"
    >
      <Power size={14} aria-hidden="true" />
      <span>点击启动模拟音频引擎，或按 Space / 直接敲击 3D 打击垫</span>
      <span className="unlock-pill">POWER ON</span>
    </button>
  );
}
