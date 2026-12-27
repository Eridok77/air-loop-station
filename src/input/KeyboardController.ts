import { TrackId } from '../store/types';
import { InputController } from './InputController';

const KEY_TO_NOTE_INDEX: Record<string, number> = {
  KeyA: 0,
  KeyS: 1,
  KeyD: 2,
  KeyF: 3,
  KeyG: 4,
  KeyH: 5,
  KeyJ: 6,
  KeyK: 7,
};

const DIGIT_TO_TRACK: Record<string, TrackId> = {
  Digit1: 'drums',
  Digit2: 'bass',
  Digit3: 'chords',
  Digit4: 'arp',
  Digit5: 'perc',
  Digit6: 'lead',
};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

/**
 * Pure TypeScript global keyboard performance & studio shortcut controller.
 * - A S D F G H J K : Play 8-note harmonic scale (syncs 3D strings & overdub)
 * - Space           : Start / Pause Transport
 * - 1..6            : Toggle Tracks 1..6 (Shift+1..5 cycles Pattern A/B/C)
 * - B (hold)        : Momentary Beat Drop
 * - O               : Toggle Overdub
 * - T               : Tap Tempo
 * - Z / Ctrl+Z      : Undo last Overdub phrase
 * - C               : Toggle Webcam
 * - ? or /          : Toggle Guide Drawer
 */
export function bindStudioKeyboard(
  controller: InputController,
  onToggleGuide: () => void
): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    if (isEditableTarget(e.target)) return;

    // Undo Overdub (Ctrl+Z or plain Z without repeat)
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
      e.preventDefault();
      controller.undoOverdub();
      return;
    }

    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) void controller.togglePowerPlayback();
      return;
    }

    if (e.code in KEY_TO_NOTE_INDEX) {
      if (!e.repeat) {
        void controller.playKeyboardNote(KEY_TO_NOTE_INDEX[e.code]);
      }
      return;
    }

    if (e.code in DIGIT_TO_TRACK) {
      if (!e.repeat) {
        const trackId = DIGIT_TO_TRACK[e.code];
        if (e.shiftKey && trackId !== 'lead') {
          void controller.cycleTrackPattern(trackId);
        } else {
          void controller.toggleTrack(trackId);
        }
      }
      return;
    }

    if (e.repeat) return;

    switch (e.code) {
      case 'KeyB':
        void controller.setMomentaryBeatDrop(true);
        break;
      case 'KeyO':
        void controller.toggleOverdub();
        break;
      case 'KeyT':
        controller.tapTempo();
        break;
      case 'KeyZ':
        controller.undoOverdub();
        break;
      case 'KeyC':
        void controller.toggleCamera();
        break;
      case 'KeyM':
        controller.toggleAirPlayMode();
        break;
      case 'Slash':
        onToggleGuide();
        break;
      default:
        break;
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (e.code === 'KeyB') {
      void controller.setMomentaryBeatDrop(false);
    }
  };

  const onWindowBlur = () => {
    void controller.setMomentaryBeatDrop(false);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onWindowBlur);

  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onWindowBlur);
  };
}
