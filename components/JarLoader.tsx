'use client';

import React from 'react';

interface JarLoaderProps {
  text?: string;
  subtext?: string;
  fullScreen?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const MINI_PARTICLES = [
  { angle: 0, dist: 28, size: 3.5, delay: 0, dur: 1.7, color: '#B5892E' },
  { angle: 24, dist: 34, size: 2.5, delay: 0.2, dur: 1.9, color: '#D4AF37' },
  { angle: 50, dist: 26, size: 3, delay: 0.55, dur: 1.6, color: '#8C2323' },
  { angle: 75, dist: 32, size: 2, delay: 0.15, dur: 2.0, color: '#B5892E' },
  { angle: 100, dist: 30, size: 3.5, delay: 0.75, dur: 1.8, color: '#DEC89A' },
  { angle: 128, dist: 35, size: 2.5, delay: 0.35, dur: 1.7, color: '#B5892E' },
  { angle: 155, dist: 27, size: 3, delay: 0.9, dur: 1.9, color: '#8C2323' },
  { angle: 182, dist: 33, size: 2.5, delay: 0.45, dur: 1.6, color: '#D4AF37' },
  { angle: 210, dist: 29, size: 3.5, delay: 1.05, dur: 1.85, color: '#B5892E' },
  { angle: 235, dist: 36, size: 2, delay: 0.6, dur: 1.75, color: '#DEC89A' },
  { angle: 262, dist: 28, size: 3, delay: 0.1, dur: 1.95, color: '#8C2323' },
  { angle: 290, dist: 33, size: 2.5, delay: 0.8, dur: 1.65, color: '#D4AF37' },
  { angle: 315, dist: 26, size: 3.5, delay: 0.3, dur: 1.85, color: '#B5892E' },
  { angle: 340, dist: 31, size: 2, delay: 0.65, dur: 2.0, color: '#DEC89A' },
];

export function JarLoader({
  text = 'ONEWISHES',
  subtext = 'Unsealing keepsake...',
  fullScreen = false,
  size = 'md',
}: JarLoaderProps) {
  const sizeMap = {
    sm: { stage: 52, scale: 0.72, core: 'w-5 h-5 text-[10px]', textClass: 'text-[11px]', subClass: 'text-[11px]' },
    md: { stage: 68, scale: 0.92, core: 'w-7 h-7 text-xs', textClass: 'text-xs', subClass: 'text-xs' },
    lg: { stage: 84, scale: 1.12, core: 'w-8 h-8 text-sm', textClass: 'text-sm', subClass: 'text-xs' },
  };

  const { stage, scale, core, textClass, subClass } = sizeMap[size];

  const content = (
    <div className="flex flex-col items-center justify-center text-center select-none py-6 px-4">
      {/* Compact Miniature Particle Dispersion Core */}
      <div
        className="relative flex items-center justify-center mb-4"
        style={{ width: stage, height: stage }}
      >
        {/* Subtle soft golden aura */}
        <div className="absolute inset-3 rounded-full bg-[#F6EFE0] blur-md opacity-80 animate-core-breathe" />

        {/* Dispersing Micro-Particles */}
        {MINI_PARTICLES.map((p, idx) => {
          const rad = (p.angle * Math.PI) / 180;
          const dx = `${(Math.cos(rad) * p.dist * scale).toFixed(1)}px`;
          const dy = `${(Math.sin(rad) * p.dist * scale).toFixed(1)}px`;
          return (
            <span
              key={idx}
              className="absolute left-1/2 top-1/2 rounded-full animate-particle-disperse pointer-events-none"
              style={
                {
                  width: p.size,
                  height: p.size,
                  backgroundColor: p.color,
                  '--dx': dx,
                  '--dy': dy,
                  '--delay': `${p.delay}s`,
                  '--dur': `${p.dur}s`,
                } as React.CSSProperties
              }
            />
          );
        })}

        {/* Central Seal Crest */}
        <div
          className={`relative z-10 rounded-full bg-[#181614] text-[#FBF9F5] border border-[#DEC89A]/60 flex items-center justify-center font-serif italic shadow-sm animate-core-breathe ${core}`}
        >
          ✦
        </div>
      </div>

      <div className="space-y-0.5">
        <div className={`font-courier font-bold tracking-[0.24em] uppercase text-[#181614] ${textClass}`}>
          {text}
        </div>
        {subtext && (
          <p className={`font-serif italic text-[#6B655D] ${subClass}`}>
            {subtext}
          </p>
        )}
      </div>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-[100] bg-[#FBF9F5]/95 backdrop-blur-md flex items-center justify-center">
        {content}
      </div>
    );
  }

  return content;
}
