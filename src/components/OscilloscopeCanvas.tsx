import { useEffect, useRef } from 'react';
import { realtimeTelemetry, useWorkstationStore } from '../store/useWorkstationStore';

interface OscilloscopeCanvasProps {
  height?: number;
}

const DISPLAY_POINTS = 512;

/**
 * Vintage warm-amber phosphor CRT oscilloscope with rising-edge zero-crossing trigger lock
 * and adaptive soft-knee display gain so bass, drums, and handpan harmonics display crisp standing waves.
 */
export function OscilloscopeCanvas({ height = 96 }: OscilloscopeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const poweredOn = useWorkstationStore((s) => s.poweredOn);

  useEffect(() => {
    let rafId = 0;
    let smoothGain = 1.6;

    const draw = () => {
      rafId = window.requestAnimationFrame(draw);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Dark CRT recessed phosphor bed
      ctx.fillStyle = '#0c0e10';
      ctx.fillRect(0, 0, w, h);

      // Subtle analog graticule grid
      ctx.strokeStyle = 'rgba(232, 225, 213, 0.07)';
      ctx.lineWidth = 1;
      for (let gx = 1; gx < 8; gx++) {
        const x = (w / 8) * gx;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let gy = 1; gy < 4; gy++) {
        const y = (h / 4) * gy;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Center zero-axis reference
      ctx.strokeStyle = 'rgba(240, 165, 69, 0.16)';
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      const samples = realtimeTelemetry.waveformSamples;
      const totalLen = samples.length;
      const windowLen = Math.min(DISPLAY_POINTS, totalLen);
      const searchLimit = Math.max(1, totalLen - windowLen - 8);
      const midY = h / 2;

      // Rising-edge zero-crossing trigger search for rock-steady analog waveform lock
      let triggerIdx = 0;
      let peak = 0;
      if (poweredOn) {
        for (let i = 0; i < totalLen; i += 2) {
          const a = Math.abs(samples[i]);
          if (a > peak) peak = a;
        }
        const noiseGate = 0.008;
        if (peak > noiseGate) {
          for (let i = 4; i < searchLimit; i++) {
            if (samples[i] <= 0 && samples[i + 1] > 0 && samples[i + 6] > noiseGate * 0.5) {
              triggerIdx = i;
              break;
            }
          }
        }
      }

      const targetGain = peak > 0.01 ? Math.max(1.05, Math.min(2.7, 0.72 / peak)) : 1.5;
      smoothGain += (targetGain - smoothGain) * 0.14;

      // Soft warm outer phosphor bloom pass
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < windowLen; i++) {
        const x = (i / (windowLen - 1)) * w;
        const raw = poweredOn ? samples[triggerIdx + i] * smoothGain : 0;
        const clamped = Math.tanh(raw * 1.15);
        const y = midY - clamped * (h * 0.42);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = poweredOn ? 'rgba(240, 165, 69, 0.32)' : 'rgba(154, 148, 138, 0.16)';
      ctx.lineWidth = 5.5;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Crisp warm amber beam core
      ctx.strokeStyle = poweredOn ? '#ffd998' : '#6e6961';
      ctx.lineWidth = 1.9;
      ctx.stroke();
      ctx.restore();
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [poweredOn]);

  return (
    <div className="scope-shell">
      <canvas
        ref={canvasRef}
        className="scope-canvas"
        width={640}
        height={height * 2}
        style={{ height }}
        aria-label="主总线实时模拟示波器"
      />
      <span className="scope-tag">TRIG LOCK · 1024-PT ANALOG BUS</span>
    </div>
  );
}
