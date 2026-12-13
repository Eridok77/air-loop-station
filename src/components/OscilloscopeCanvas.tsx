import { useEffect, useRef } from 'react';
import { realtimeTelemetry, useWorkstationStore } from '../store/useWorkstationStore';

interface OscilloscopeCanvasProps {
  height?: number;
}

/**
 * Vintage warm-amber phosphor CRT oscilloscope visualizing Tone.js master audio in real time.
 */
export function OscilloscopeCanvas({ height = 96 }: OscilloscopeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const poweredOn = useWorkstationStore((s) => s.poweredOn);

  useEffect(() => {
    let rafId = 0;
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
      ctx.fillStyle = '#0e1012';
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
      const midY = h / 2;

      // Soft warm outer phosphor bloom pass
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < samples.length; i++) {
        const x = (i / (samples.length - 1)) * w;
        const v = poweredOn ? samples[i] : 0;
        const y = midY - v * (h * 0.44);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = poweredOn ? 'rgba(240, 165, 69, 0.32)' : 'rgba(154, 148, 138, 0.16)';
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Crisp warm amber beam core
      ctx.strokeStyle = poweredOn ? '#ffd28a' : '#6e6961';
      ctx.lineWidth = 1.75;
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
      <span className="scope-tag">MASTER SCOPE · 128-PT ANALOG BUS</span>
    </div>
  );
}
