'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Sparkles } from 'lucide-react';

interface PixelParticle {
  homeX: number;
  homeY: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  r: number;
  g: number;
  b: number;
  delay: number;
  turbulence: number;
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

const FALLBACK_COLORS: [number, number, number][] = [
  [181, 137, 46],  // Burnished Gold
  [212, 175, 55],  // Luminous Gold
  [24, 22, 20],    // Charcoal Ink
  [140, 35, 35],   // Crimson Seal
  [222, 200, 154], // Champagne
];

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
  const particlesRef = useRef<PixelParticle[]>([]);
  const phaseRef = useRef<'idle' | 'assembling' | 'dispersing'>('idle');
  const startTimeRef = useRef<number>(0);

  const [phase, setPhase] = useState<'idle' | 'assembling' | 'dispersing'>('idle');
  const [imgLoaded, setImgLoaded] = useState(false);

  const buildParticles = useCallback(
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

      // Compute exact image box inside wrapper (respecting object-contain/cover)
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

      // Grid sampling resolution (~1,600 - 2,200 particles for crisp 60fps performance)
      const cols = Math.min(54, Math.max(26, Math.round(drawW / 8)));
      const rows = Math.min(54, Math.max(26, Math.round(drawH / 8)));
      const cellW = drawW / cols;
      const cellH = drawH / rows;
      const pSize = Math.max(2.2, Math.min(cellW, cellH) * 0.92);

      // Try sampling real image pixel colors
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

      const list: PixelParticle[] = [];
      const cx = offsetX + drawW / 2;
      const cy = offsetY + drawH / 2;

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const homeX = offsetX + (col + 0.5) * cellW;
          const homeY = offsetY + (row + 0.5) * cellH;

          let r = 181;
          let g = 137;
          let b = 46;

          if (sampledData) {
            const idx = (row * cols + col) * 4;
            const a = sampledData[idx + 3];
            if (a < 25) continue;
            r = sampledData[idx];
            g = sampledData[idx + 1];
            b = sampledData[idx + 2];
          } else {
            const fallback = FALLBACK_COLORS[(row + col) % FALLBACK_COLORS.length];
            [r, g, b] = fallback;
          }

          const dx = homeX - cx;
          const dy = homeY - cy;
          const dist = Math.hypot(dx, dy) || 1;
          const angle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.1;
          const scatterDist = 45 + Math.random() * 130;

          const startX = mode === 'assembling' ? homeX + Math.cos(angle) * scatterDist : homeX;
          const startY = mode === 'assembling' ? homeY + Math.sin(angle) * scatterDist - 18 : homeY;

          const burstSpeed = 1.1 + (dist / Math.max(drawW, drawH)) * 2.8 + Math.random() * 2.2;

          list.push({
            homeX,
            homeY,
            startX,
            startY,
            x: startX,
            y: startY,
            vx: Math.cos(angle) * burstSpeed + (Math.random() - 0.35) * 1.4,
            vy: Math.sin(angle) * burstSpeed - 1.1 - Math.random() * 1.5,
            size: pSize,
            color: `rgb(${r},${g},${b})`,
            r,
            g,
            b,
            delay: (col / cols) * 0.28 + Math.random() * 0.14,
            turbulence: Math.random() * Math.PI * 2,
          });
        }
      }

      particlesRef.current = list;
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
        setPhase('idle');
        return;
      }

      const ok = buildParticles(mode);
      if (!ok) {
        phaseRef.current = 'idle';
        setPhase('idle');
        return;
      }

      if (rafRef.current) cancelAnimationFrame(rafRef.current);

      phaseRef.current = mode;
      setPhase(mode);
      startTimeRef.current = performance.now();

      const assembleDuration = 1350;
      const disperseDuration = 1550;

      const step = (now: number) => {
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
          for (const p of particlesRef.current) {
            const localT = Math.max(0, Math.min(1, (elapsed - p.delay * 550) / (assembleDuration * 0.72)));
            if (localT < 1) allDone = false;

            // Smooth cubic ease-out back to exact home pixel
            const ease = 1 - Math.pow(1 - localT, 3);
            const swirl = (1 - ease) * 18 * Math.sin(p.turbulence + localT * Math.PI);
            const px = p.startX + (p.homeX - p.startX) * ease + swirl;
            const py = p.startY + (p.homeY - p.startY) * ease;
            const alpha = Math.min(1, localT * 1.35);
            const s = p.size * (0.55 + 0.45 * ease);

            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;
            ctx.fillRect(px - s / 2, py - s / 2, s, s);
          }
          ctx.globalAlpha = 1;

          if (allDone || elapsed >= assembleDuration + 180) {
            ctx.clearRect(0, 0, w, h);
            phaseRef.current = 'idle';
            setPhase('idle');
            return;
          }
        } else if (currentMode === 'dispersing') {
          const globalT = elapsed / disperseDuration;
          let anyVisible = false;

          for (const p of particlesRef.current) {
            const activeT = elapsed / 1000 - p.delay * 0.65;
            if (activeT <= 0) {
              anyVisible = true;
              ctx.globalAlpha = 1;
              ctx.fillStyle = p.color;
              ctx.fillRect(p.homeX - p.size / 2, p.homeY - p.size / 2, p.size, p.size);
              continue;
            }

            p.turbulence += 0.08;
            p.x += p.vx + Math.sin(p.turbulence) * 0.45;
            p.y += p.vy + Math.cos(p.turbulence * 0.7) * 0.25;
            p.vx *= 0.992;
            p.vy -= 0.015; // Gentle buoyant wind lift

            const fade = Math.max(0, 1 - activeT / 1.18);
            if (fade > 0.02) {
              anyVisible = true;
              const s = p.size * (0.35 + 0.65 * fade);
              ctx.globalAlpha = fade;
              ctx.fillStyle = p.color;
              ctx.beginPath();
              ctx.arc(p.x, p.y, Math.max(0.8, s * 0.58), 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.globalAlpha = 1;

          if (!anyVisible || globalT >= 1.15) {
            // Reform back from dispersed particles smoothly!
            startAnimation('assembling');
            return;
          }
        }

        rafRef.current = requestAnimationFrame(step);
      };

      rafRef.current = requestAnimationFrame(step);
    },
    [buildParticles]
  );

  useEffect(() => {
    setImgLoaded(false);
    phaseRef.current = 'idle';
    setPhase('idle');

    // If image is already synchronously cached by the browser, trigger assemble immediately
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
      // Wait a micro-tick so layout rect is settled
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
      className={`relative flex items-center justify-center overflow-hidden ${interactive ? 'cursor-pointer' : ''} ${className}`}
    >
      {/* Hidden CORS-enabled probe or direct crossOrigin when same/CORS domain */}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        crossOrigin="anonymous"
        loading={loading}
        onLoad={handleImageLoad}
        onError={(e) => {
          // Fallback if external domain rejects crossOrigin="anonymous"
          const target = e.currentTarget;
          if (target.getAttribute('crossorigin')) {
            target.removeAttribute('crossorigin');
            target.src = src;
          }
        }}
        className={`${imgClassName} transition-opacity duration-300 ${
          phase === 'idle' ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Pixel-Color Particle Dispersion Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 w-full h-full z-20 transition-opacity duration-200 ${
          phase === 'idle' ? 'opacity-0' : 'opacity-100'
        }`}
      />

      {/* Interactive Disperse Trigger Pill */}
      {interactive && imgLoaded && (
        <button
          type="button"
          onClick={handleTriggerDisperse}
          title="Trigger Particle Dispersion on Photo"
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
