import { useEffect, useRef } from 'react';

export type VisualizerMode = 'idle' | 'connecting' | 'speaking' | 'listening';

interface AudioWaveformVisualizerProps {
  mode: VisualizerMode;
  isMuted: boolean;
  getInputByteFrequencyData: () => Uint8Array;
  getOutputByteFrequencyData: () => Uint8Array;
}

const BAR_COUNT = 34;

export function AudioWaveformVisualizer({
  mode,
  isMuted,
  getInputByteFrequencyData,
  getOutputByteFrequencyData,
}: AudioWaveformVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const smoothedBarsRef = useRef<number[]>(Array(BAR_COUNT).fill(0.12));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;
    let width = canvas.clientWidth || 320;
    let height = canvas.clientHeight || 116;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(180, canvas.clientWidth || 320);
      height = Math.max(88, canvas.clientHeight || 116);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const sampleFrequencyLevel = (
      data: Uint8Array | undefined,
      barIndex: number,
    ): number => {
      if (!data || data.length === 0) return 0;
      const binIndex = Math.min(
        data.length - 1,
        Math.floor((barIndex / BAR_COUNT) * Math.min(data.length, 64)),
      );
      return (data[binIndex] ?? 0) / 255;
    };

    const draw = () => {
      const styles = getComputedStyle(document.documentElement);
      const colorAna = styles.getPropertyValue('--ana-fg').trim() || '#5b3df5';
      const colorListen =
        styles.getPropertyValue('--low-bar').trim() || '#10b981';
      const colorConnect =
        styles.getPropertyValue('--med-bar').trim() || '#f59e0b';
      const colorIdle =
        styles.getPropertyValue('--ink-muted').trim() || '#7f8592';

      let frequencyData: Uint8Array | undefined;
      try {
        if (mode === 'speaking') {
          frequencyData = getOutputByteFrequencyData();
        } else if (mode === 'listening' && !isMuted) {
          frequencyData = getInputByteFrequencyData();
        }
      } catch {
        frequencyData = undefined;
      }

      let peak = 0;
      if (frequencyData) {
        for (let i = 0; i < Math.min(frequencyData.length, 64); i += 1) {
          if (frequencyData[i] > peak) peak = frequencyData[i];
        }
      }
      const hasLiveAudio = peak > 6;

      ctx.clearRect(0, 0, width, height);

      const barWidth = Math.max(3, Math.min(5.5, width / (BAR_COUNT * 1.9)));
      const gap = (width - BAR_COUNT * barWidth) / (BAR_COUNT - 1);
      const centerY = height / 2;
      const maxBarHeight = height * 0.78;
      const bars = smoothedBarsRef.current;

      if (mode === 'speaking') {
        ctx.fillStyle = colorAna;
      } else if (mode === 'listening' && !isMuted) {
        ctx.fillStyle = colorListen;
      } else if (mode === 'connecting') {
        ctx.fillStyle = colorConnect;
      } else {
        ctx.fillStyle = colorIdle;
      }

      for (let i = 0; i < BAR_COUNT; i += 1) {
        const norm = i / (BAR_COUNT - 1);
        const envelope = Math.sin(norm * Math.PI);
        let target = 0.08 + envelope * 0.08;

        if (mode === 'speaking') {
          if (hasLiveAudio) {
            const level = sampleFrequencyLevel(frequencyData, i);
            target = 0.14 + envelope * (0.2 + level * 0.72);
          } else {
            target =
              0.14 +
              envelope *
                (0.28 +
                  0.38 *
                    Math.abs(
                      Math.sin(phase * 2.2 + i * 0.42) *
                        Math.cos(phase * 1.15 - i * 0.2),
                    ));
          }
        } else if (mode === 'listening' && !isMuted) {
          if (hasLiveAudio) {
            const level = sampleFrequencyLevel(frequencyData, i);
            target = 0.12 + envelope * (0.14 + level * 0.75);
          } else {
            target =
              0.1 +
              envelope * (0.12 + 0.14 * Math.abs(Math.sin(phase * 1.3 + i * 0.4)));
          }
        } else if (mode === 'connecting') {
          target =
            0.12 +
            envelope * (0.18 + 0.22 * Math.sin(phase * 2.4 - i * 0.35) ** 2);
        } else {
          target =
            0.08 + envelope * (0.06 + 0.04 * Math.sin(phase * 0.8 + i * 0.25));
        }

        bars[i] += (target - bars[i]) * 0.22;

        const barHeight = Math.max(6, bars[i] * maxBarHeight);
        const x = i * (barWidth + gap);
        const y = centerY - barHeight / 2;

        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, barWidth / 2);
        ctx.fill();
      }

      phase += 0.045;
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [mode, isMuted, getInputByteFrequencyData, getOutputByteFrequencyData]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="h-[116px] w-full max-w-[380px]"
    />
  );
}
