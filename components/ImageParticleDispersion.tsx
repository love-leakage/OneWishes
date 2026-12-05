'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Sparkles } from 'lucide-react';

interface ImageButterfly {
  homeX: number;
  homeY: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  flapSpeed: number;
  flapPhase: number;
  heading: number;
  color: string;
  accentColor: string;
  delay: number;
  swayPhase: number;
}

interface ImageParticleDispersionProps {
  src: string;
  alt?: string;
  className?: string;
  imgClassName?: string;
  interactive?: boolean;
  autoAssemble?: boolean;
  loading?: 'eager' | 'lazy';
}

const FALLBACK_COLORS = [
  'rgb(181, 137, 46)',
  'rgb(212, 175, 55)',
  'rgb(24, 22, 20)',
  'rgb(140, 35, 35)',
  'rgb(222, 200, 154)',
];

function smootherStep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * c * (c * (c * 6 - 15) + 10);
}

function drawButterfly(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  flapPhase: number,
  heading: number,
  color: string,
  accentColor: string,
  alpha: number
) {
  if (alpha <= 0.02) return;
  const raw = 0.5 + 0.5 * Math.cos(flapPhase);
  const wingOpen = 0.14 + 0.86 * Math.pow(raw, 0.72);
  const liftOffset = (1 - raw) * -2.5 * scale;

  ctx.save();
  ctx.translate(x, y + liftOffset);
  ctx.rotate(heading + Math.PI / 2);
  ctx.scale(scale, scale);

  const drawWingSide = (sign: number) => {
    const wx = sign * wingOpen;

    ctx.globalAlpha = alpha * 0.94;
    ctx.fillStyle = color;
    ctx.strokeStyle = '#1D1814';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(0, -1.5);
    ctx.quadraticCurveTo(11 * wx, -13, 15.5 * wx, -7.5);
    ctx.quadraticCurveTo(14 * wx, 0, 0, 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.globalAlpha = alpha * 0.86;
    ctx.fillStyle = accentColor;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.quadraticCurveTo(10 * wx, 2.5, 9 * wx, 9);
    ctx.quadraticCurveTo(4 * wx, 13, 0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  drawWingSide(-1);
  drawWingSide(1);

  ctx.globalAlpha = alpha * 0.96;
  ctx.fillStyle = '#181614';
  ctx.fillRect(-0.85, -4.5, 1.7, 9);

  ctx.restore();
  ctx.globalAlpha = 1;
}

export function ImageParticleDispersion({
  src,
  alt = 'Wish photograph',
  className = '',
  imgClassName = 'w-full h-full object-contain',
  interactive = true,
  autoAssemble = true,
  loading = 'eager',
}: ImageParticleDispersionProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);
  const butterfliesRef = useRef<ImageButterfly[]>([]);
  const phaseRef = useRef<'idle' | 'assembling' | 'dispersing'>('idle');
  const revealingFiredRef = useRef<boolean>(false);
  const startTimeRef = useRef<number>(0);
  const lastFrameRef = useRef<number>(0);

  const [phase, setPhase] = useState<'idle' | 'assembling' | 'dispersing'>('idle');
  const [imgRevealing, setImgRevealing] = useState(true);
  const [imgLoaded, setImgLoaded] = useState(false);

  const buildButterflies = useCallback(
    (mode: 'assembling' | 'dispersing') => {
      const wrapper = wrapperRef.current;
      const img = imgRef.current;
      const canvas = canvasRef.current;
      if (!wrapper || !img || !canvas) return false;

      const wrapRect = wrapper.getBoundingClientRect();
      const imgRect = img.getBoundingClientRect();
      const w = Math.max(1, Math.floor(wrapRect.width));
      const h = Math.max(1, Math.floor(wrapRect.height));
      if (w < 10 || h < 10 || imgRect.width < 10 || imgRect.height < 10) return false;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) return false;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const natW = img.naturalWidth || imgRect.width;
      const natH = img.naturalHeight || imgRect.height;
      const natRatio = natW / natH;
      const boxW = imgRect.width;
      const boxH = imgRect.height;
      const boxRatio = boxW / boxH;
      const isCover = imgClassName.includes('object-cover');

      let drawW = boxW;
      let drawH = boxH;
      if (!isCover) {
        if (natRatio > boxRatio) {
          drawW = boxW;
          drawH = boxW / natRatio;
        } else {
          drawH = boxH;
          drawW = boxH * natRatio;
        }
      }

      const offsetX = imgRect.left - wrapRect.left + (boxW - drawW) / 2;
      const offsetY = imgRect.top - wrapRect.top + (boxH - drawH) / 2;

      const cols = Math.min(13, Math.max(8, Math.round(drawW / 28)));
      const rows = Math.min(13, Math.max(8, Math.round(drawH / 28)));
      const cellW = drawW / cols;
      const cellH = drawH / rows;

      let sampledData: Uint8ClampedArray | null = null;
      try {
        const off = document.createElement('canvas');
        off.width = cols;
        off.height = rows;
        const offCtx = off.getContext('2d', { willReadFrequently: true });
        if (offCtx) {
          offCtx.drawImage(img, 0, 0, cols, rows);
          sampledData = offCtx.getImageData(0, 0, cols, rows).data;
        }
      } catch {
        sampledData = null;
      }

      const list: ImageButterfly[] = [];
      const cx = offsetX + drawW / 2;
      const cy = offsetY + drawH / 2;

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const homeX = offsetX + (col + 0.5) * cellW;
          const homeY = offsetY + (row + 0.5) * cellH;

          let colorStr = FALLBACK_COLORS[(row + col) % FALLBACK_COLORS.length];
          if (sampledData) {
            const idx = (row * cols + col) * 4;
            if (sampledData[idx + 3] < 25) continue;
            colorStr = `rgb(${sampledData[idx]},${sampledData[idx + 1]},${sampledData[idx + 2]})`;
          }

          const dx = homeX - cx;
          const dy = homeY - cy;
          const outAngle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.1;
          const scatterDist = 50 + Math.random() * 140;
          const startX = mode === 'assembling' ? homeX + Math.cos(outAngle) * scatterDist : homeX;
          const startY = mode === 'assembling' ? homeY + Math.sin(outAngle) * scatterDist - 18 : homeY;
          const inAngle = Math.atan2(homeY - startY, homeX - startX);
          const outSpeed = 55 + Math.random() * 95;

          list.push({
            homeX,
            homeY,
            startX,
            startY,
            x: startX,
            y: startY,
            vx: Math.cos(outAngle) * outSpeed,
            vy: Math.sin(outAngle) * outSpeed - 24,
            scale: 0.58 + Math.random() * 0.45,
            flapSpeed: 8.5 + Math.random() * 4.5,
            flapPhase: Math.random() * Math.PI * 2,
            heading: mode === 'assembling' ? inAngle : outAngle,
            color: colorStr,
            accentColor: 'rgb(212, 175, 55)',
            delay: (col / cols) * 0.25 + Math.random() * 0.18,
            swayPhase: Math.random() * Math.PI * 2,
          });
        }
      }

      butterfliesRef.current = list;
      return list.length > 0;
    },
    [imgClassName]
  );

  const startAnimation = useCallback(
    (mode: 'assembling' | 'dispersing') => {
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) {
        phaseRef.current = 'idle';
        setImgRevealing(true);
        setPhase('idle');
        return;
      }

      const ok = buildButterflies(mode);
      if (!ok) {
        phaseRef.current = 'idle';
        setImgRevealing(true);
        setPhase('idle');
        return;
      }

      if (rafRef.current) cancelAnimationFrame(rafRef.current);

      phaseRef.current = mode;
      revealingFiredRef.current = false;
      setImgRevealing(false);
      setPhase(mode);
      startTimeRef.current = performance.now();
      lastFrameRef.current = startTimeRef.current;

      const ASSEMBLE_MS = 2600;
      const DISPERSE_MS = 2400;

      const step = (now: number) => {
        const dt = Math.min(0.035, Math.max(0.004, (now - lastFrameRef.current) / 1000));
        lastFrameRef.current = now;

        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = canvas.width / dpr;
        const h = canvas.height / dpr;
        ctx.clearRect(0, 0, w, h);

        const elapsed = now - startTimeRef.current;
        const currentMode = phaseRef.current;

        if (currentMode === 'assembling') {
          let allDone = true;
          for (const b of butterfliesRef.current) {
            b.flapPhase += b.flapSpeed * dt;
            const t = Math.max(0, Math.min(1, (elapsed - b.delay * 650) / (ASSEMBLE_MS * 0.72)));
            if (t < 1) allDone = false;

            const ease = smootherStep(t);
            const sway = (1 - ease) * 24 * Math.sin(b.swayPhase + t * Math.PI * 1.5);
            const prevX = b.x;
            const prevY = b.y;
            b.x = b.startX + (b.homeX - b.startX) * ease + sway;
            b.y = b.startY + (b.homeY - b.startY) * ease;
            if (Math.hypot(b.x - prevX, b.y - prevY) > 0.1) {
              b.heading = Math.atan2(b.y - prevY, b.x - prevX);
            }

            const alpha = t < 0.72 ? Math.min(0.95, t * 2) : Math.max(0, (1 - t) / 0.28);
            drawButterfly(ctx, b.x, b.y, b.scale, b.flapPhase, b.heading, b.color, b.accentColor, alpha);
          }

          if (!revealingFiredRef.current && elapsed >= ASSEMBLE_MS * 0.56) {
            revealingFiredRef.current = true;
            setImgRevealing(true);
          }

          if (allDone || elapsed >= ASSEMBLE_MS + 180) {
            ctx.clearRect(0, 0, w, h);
            phaseRef.current = 'idle';
            setImgRevealing(true);
            setPhase('idle');
            return;
          }
        } else if (currentMode === 'dispersing') {
          const globalT = elapsed / DISPERSE_MS;
          let anyVisible = false;

          for (const b of butterfliesRef.current) {
            b.flapPhase += b.flapSpeed * dt;
            const activeSec = elapsed / 1000 - b.delay * 0.6;
            if (activeSec <= 0) {
              anyVisible = true;
              drawButterfly(ctx, b.homeX, b.homeY, b.scale * 0.85, b.flapPhase, b.heading, b.color, b.accentColor, 0.9);
              continue;
            }

            b.swayPhase += dt * 2.4;
            const prevX = b.x;
            const prevY = b.y;
            b.x += (b.vx + Math.sin(b.swayPhase) * 24) * dt;
            b.y += (b.vy + Math.cos(b.swayPhase * 0.8) * 14) * dt;
            b.vx *= Math.pow(0.9, dt);
            b.vy -= 14 * dt;
            b.heading = Math.atan2(b.y - prevY, b.x - prevX);

            const fade = Math.max(0, 1 - activeSec / 1.85);
            if (fade > 0.02) {
              anyVisible = true;
              drawButterfly(ctx, b.x, b.y, b.scale, b.flapPhase, b.heading, b.color, b.accentColor, fade * 0.95);
            }
          }

          if (!anyVisible || globalT >= 1.05) {
            startAnimation('assembling');
            return;
          }
        }

        rafRef.current = requestAnimationFrame(step);
      };

      rafRef.current = requestAnimationFrame(step);
    },
    [buildButterflies]
  );

  useEffect(() => {
    setImgLoaded(false);
    phaseRef.current = 'idle';
    setImgRevealing(true);
    setPhase('idle');

    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setImgLoaded(true);
      if (autoAssemble) {
        requestAnimationFrame(() => startAnimation('assembling'));
      }
    }

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [src, autoAssemble, startAnimation]);

  const handleImageLoad = () => {
    setImgLoaded(true);
    if (autoAssemble) {
      requestAnimationFrame(() => startAnimation('assembling'));
    }
  };

  const handleTriggerDisperse = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!imgLoaded) return;
    if (phaseRef.current === 'idle') {
      startAnimation('dispersing');
    }
  };

  return (
    <div
      ref={wrapperRef}
      onClick={interactive ? handleTriggerDisperse : undefined}
      className={`relative flex items-center justify-center overflow-visible ${interactive ? 'cursor-pointer' : ''} ${className}`}
    >
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        crossOrigin="anonymous"
        loading={loading}
        onLoad={handleImageLoad}
        onError={(e) => {
          const target = e.currentTarget;
          if (target.getAttribute('crossorigin')) {
            target.removeAttribute('crossorigin');
            target.src = src;
          }
        }}
        className={`${imgClassName} transition-opacity duration-500 ${
          imgRevealing || phase === 'idle' ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Butterfly-Only Particle Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 w-full h-full z-20 transition-opacity duration-200 ${
          phase === 'idle' ? 'opacity-0' : 'opacity-100'
        }`}
      />

      {interactive && imgLoaded && (
        <button
          type="button"
          onClick={handleTriggerDisperse}
          title="Animate Butterflies"
          className={`absolute bottom-3 right-3 z-30 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FBF9F5]/90 backdrop-blur-md border border-[#E4DDD0] hover:border-[#B5892E] text-[10px] font-courier font-bold uppercase tracking-wider text-[#181614] shadow-sm transition-all ${
            phase === 'idle' ? 'opacity-90 hover:opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <Sparkles className="w-3 h-3 text-[#B5892E]" />
          <span>Disperse</span>
        </button>
      )}
    </div>
  );
}
