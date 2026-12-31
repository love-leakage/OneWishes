'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ButterflyFlightIcon } from '@/components/ButterflyFlightIcon';
import { drawOriginalButterfly } from '@/lib/drawOriginalButterfly';

interface ButterflyParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  alpha: number;
  decay: number;
  color: string;
  accentColor: string;
  flapPhase: number;
  flapSpeed: number;
  heading: number;
  driftPhase: number;
  ambient?: boolean;
}

const MONO_COLORS = [
  '#FAFAFA', // White
  '#D4D4D4', // Silver
  '#A3A3A3', // Soft Silver
  '#737373', // Slate
];

const GOLD_COLORS = [
  '#E5C158',
  '#F3D98B',
  '#D4AF37',
];

interface ParticleDispersionProps {
  children: React.ReactNode;
  className?: string;
  intensity?: 'subtle' | 'normal' | 'rich';
  showReplayButton?: boolean;
  isGolden?: boolean;
}

export function ParticleDispersion({
  children,
  className = '',
  intensity = 'normal',
  showReplayButton = false,
  isGolden = false,
}: ParticleDispersionProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<ButterflyParticle[]>([]);
  const rafRef = useRef<number | null>(null);
  const [revealKey, setRevealKey] = useState(0);

  const spawnBurst = (width: number, height: number) => {
    const count = intensity === 'rich' ? 28 : intensity === 'normal' ? 18 : 12;
    const cx = width / 2;
    const cy = height / 2;
    const newButterflies: ButterflyParticle[] = [];

    for (let i = 0; i < count; i++) {
      const fromEdge = i % 3 === 0;
      const angle = Math.random() * Math.PI * 2;
      const speed = 18 + Math.random() * 38;

      let startX = cx + (Math.random() - 0.5) * width * 0.55;
      let startY = cy + (Math.random() - 0.5) * height * 0.55;

      if (fromEdge) {
        const edgeAngle = Math.random() * Math.PI * 2;
        startX = cx + Math.cos(edgeAngle) * (width * 0.42);
        startY = cy + Math.sin(edgeAngle) * (height * 0.42);
      }

      const dirX = startX - cx;
      const dirY = startY - cy;
      const len = Math.hypot(dirX, dirY) || 1;
      const vx = (dirX / len) * speed + Math.cos(angle) * 14;
      const vy = (dirY / len) * speed + Math.sin(angle) * 14 - 12;

      const palette = isGolden ? GOLD_COLORS : MONO_COLORS;
      newButterflies.push({
        x: startX,
        y: startY,
        vx,
        vy,
        scale: 0.52 + Math.random() * 0.46,
        alpha: 0.88 + Math.random() * 0.12,
        decay: 0.24 + Math.random() * 0.16,
        color: palette[Math.floor(Math.random() * palette.length)],
        accentColor: isGolden ? '#D4AF37' : '#A3A3A3',
        flapPhase: Math.random() * Math.PI * 2,
        flapSpeed: 7.5 + Math.random() * 4.5,
        heading: Math.atan2(vy, vx),
        driftPhase: Math.random() * Math.PI * 2,
      });
    }

    particlesRef.current = [...particlesRef.current.slice(-12), ...newButterflies];
  };

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { width: rect.width, height: rect.height };
    };

    let { width, height } = updateSize();
    spawnBurst(width, height);

    const resizeObserver = new ResizeObserver(() => {
      const next = updateSize();
      width = next.width;
      height = next.height;
    });
    resizeObserver.observe(container);

    let tick = 0;
    let lastNow = performance.now();
    const ambientCap = intensity === 'subtle' ? 4 : 7;

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.008, (now - lastNow) / 1000));
      lastNow = now;
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      // Gentle ambient original Monarch butterflies drifting across card margins
      if (tick % 36 === 0 && particlesRef.current.filter((p) => p.ambient).length < ambientCap) {
        const edge = Math.random();
        const x = edge < 0.5 ? Math.random() * width : width * (0.1 + Math.random() * 0.8);
        const y = height * (0.15 + Math.random() * 0.75);
        const vx = (Math.random() - 0.5) * 28;
        const vy = -16 - Math.random() * 18;
        const palette = isGolden ? GOLD_COLORS : MONO_COLORS;
        particlesRef.current.push({
          x,
          y,
          vx,
          vy,
          scale: 0.48 + Math.random() * 0.36,
          alpha: 0.78,
          decay: 0.14 + Math.random() * 0.1,
          color: palette[Math.floor(Math.random() * palette.length)],
          accentColor: isGolden ? '#D4AF37' : '#A3A3A3',
          flapPhase: Math.random() * Math.PI * 2,
          flapSpeed: 6.5 + Math.random() * 3.5,
          heading: Math.atan2(vy, vx),
          driftPhase: Math.random() * Math.PI * 2,
          ambient: true,
        });
      }

      const alive: ButterflyParticle[] = [];
      for (const p of particlesRef.current) {
        p.flapPhase += p.flapSpeed * dt;
        p.driftPhase += dt * 2.2;
        const prevX = p.x;
        const prevY = p.y;
        p.x += (p.vx + Math.sin(p.driftPhase) * 18) * dt;
        p.y += (p.vy + Math.cos(p.driftPhase * 0.85) * 10) * dt;
        p.vx *= Math.pow(0.92, dt);
        p.vy -= 8 * dt;
        if (Math.hypot(p.x - prevX, p.y - prevY) > 0.05) {
          p.heading = Math.atan2(p.y - prevY, p.x - prevX);
        }
        p.alpha -= p.decay * dt;

        if (p.alpha > 0.03) {
          drawOriginalButterfly(
            ctx,
            p.x,
            p.y,
            p.scale,
            p.flapPhase,
            p.heading,
            p.color,
            p.accentColor,
            Math.min(0.94, p.alpha)
          );
          alive.push(p);
        }
      }

      particlesRef.current = alive;
      rafRef.current = requestAnimationFrame(render);
    };

    rafRef.current = requestAnimationFrame(render);

    return () => {
      resizeObserver.disconnect();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [intensity, revealKey]);

  const triggerDispersion = () => {
    const container = containerRef.current;
    if (container) {
      const rect = container.getBoundingClientRect();
      spawnBurst(rect.width, rect.height);
    }
    setRevealKey((k) => k + 1);
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {/* Original Butterfly Dispersion Canvas Overlay */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 sm:-inset-8 w-[calc(100%+2rem)] sm:w-[calc(100%+4rem)] h-[calc(100%+2rem)] sm:h-[calc(100%+4rem)] z-20"
      />

      {/* Synchronized Materializing Content */}
      <motion.div
        key={revealKey}
        initial={{ opacity: 0, scale: 0.965, y: 12, filter: 'blur(8px)' }}
        animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
        transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10"
      >
        {children}
      </motion.div>

      {showReplayButton && (
        <div className="mt-4 flex justify-center relative z-30">
          <button
            type="button"
            onClick={triggerDispersion}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/80 border border-[#E4DDD0] hover:border-[#B5892E] text-[11px] font-courier uppercase tracking-wider text-[#6B655D] hover:text-[#181614] transition-all shadow-sm"
          >
            <ButterflyFlightIcon size={16} flapSpeed={0.62} />
            <span>Disperse Butterflies</span>
          </button>
        </div>
      )}
    </div>
  );
}
