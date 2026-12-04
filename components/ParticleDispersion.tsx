'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  driftPhase: number;
  ambient?: boolean;
}

const PALETTE = [
  'rgba(181, 137, 46,',  // Burnished Gold
  'rgba(212, 175, 55,',  // Luminous Gold
  'rgba(222, 200, 154,', // Soft Champagne
  'rgba(140, 35, 35,',   // Deep Wax Crimson
  'rgba(24, 22, 20,',    // Charcoal Ink Dust
];

interface ParticleDispersionProps {
  children: React.ReactNode;
  className?: string;
  intensity?: 'subtle' | 'normal' | 'rich';
  showReplayButton?: boolean;
}

export function ParticleDispersion({
  children,
  className = '',
  intensity = 'normal',
  showReplayButton = false,
}: ParticleDispersionProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const rafRef = useRef<number | null>(null);
  const [revealKey, setRevealKey] = useState(0);

  const spawnBurst = (width: number, height: number) => {
    const count = intensity === 'rich' ? 95 : intensity === 'normal' ? 70 : 40;
    const cx = width / 2;
    const cy = height / 2;
    const newParticles: Particle[] = [];

    for (let i = 0; i < count; i++) {
      // Distribute initial particles around the card silhouette and center
      const fromEdge = i % 3 === 0;
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.5 + Math.random() * 2.4;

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

      newParticles.push({
        x: startX,
        y: startY,
        vx: (dirX / len) * speed + Math.cos(angle) * 0.65,
        vy: (dirY / len) * speed + Math.sin(angle) * 0.65 - 0.35,
        size: 1.2 + Math.random() * 2.8,
        alpha: 0.75 + Math.random() * 0.25,
        decay: 0.0055 + Math.random() * 0.007,
        color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
        driftPhase: Math.random() * Math.PI * 2,
      });
    }

    particlesRef.current = [...particlesRef.current.slice(-40), ...newParticles];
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
    const ambientCap = intensity === 'subtle' ? 8 : 16;

    const render = () => {
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      // Gentle ambient drifting dust motes
      if (tick % 14 === 0 && particlesRef.current.filter((p) => p.ambient).length < ambientCap) {
        const edge = Math.random();
        const x = edge < 0.5 ? Math.random() * width : width * (0.1 + Math.random() * 0.8);
        const y = height * (0.15 + Math.random() * 0.75);
        particlesRef.current.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 0.45,
          vy: -0.25 - Math.random() * 0.45,
          size: 0.9 + Math.random() * 1.8,
          alpha: 0.5,
          decay: 0.004 + Math.random() * 0.004,
          color: PALETTE[Math.floor(Math.random() * 3)],
          driftPhase: Math.random() * Math.PI * 2,
          ambient: true,
        });
      }

      const alive: Particle[] = [];
      for (const p of particlesRef.current) {
        p.driftPhase += 0.04;
        p.x += p.vx + Math.sin(p.driftPhase) * 0.28;
        p.y += p.vy + Math.cos(p.driftPhase * 0.8) * 0.18;
        p.vx *= 0.985;
        p.vy *= 0.985;
        p.alpha -= p.decay;

        if (p.alpha > 0.02) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fillStyle = `${p.color}${p.alpha.toFixed(3)})`;
          ctx.fill();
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
      {/* Particle Dispersion Canvas Overlay */}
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
            <Sparkles className="w-3 h-3 text-[#B5892E]" />
            <span>Disperse Particles</span>
          </button>
        </div>
      )}
    </div>
  );
}
