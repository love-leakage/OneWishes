'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ButterflyFlightIcon } from '@/components/ButterflyFlightIcon';

interface HomeOpeningSplashProps {
  ready: boolean;
}

const EMERGING_ARCS = [
  { x: [0, -45, 70, 220, 420], y: [0, -35, -110, -240, -440], rot: [-8, -18, 18, 30, 40], delay: 0, size: 78 },
  { x: [0, -85, -180, -320], y: [0, -50, -140, -310], rot: [10, -12, -28, -38], delay: 0.08, size: 54 },
  { x: [0, 75, 160, 290], y: [0, -65, -170, -340], rot: [-14, 16, 26, 36], delay: 0.14, size: 50 },
  { x: [0, -25, 45, 140], y: [0, -90, -210, -390], rot: [4, -10, 12, 22], delay: 0.18, size: 42 },
];

/**
 * Full-viewport Cocoon Loading Screen in Deep Blue, Violet & Gold.
 * Shows a glowing golden silk cocoon breathing in the dark twilight.
 * Once initial content is ready, the cocoon opens and butterflies emerge
 * and scatter gracefully across the screen.
 */
export function HomeOpeningSplash({ ready }: HomeOpeningSplashProps) {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      setDismissed(true);
    }, 1150);
    return () => clearTimeout(timer);
  }, [ready]);

  if (dismissed) return null;

  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={ready ? { opacity: 0 } : { opacity: 1 }}
      transition={{ duration: 0.85, delay: ready ? 0.28 : 0, ease: [0.22, 1, 0.36, 1] }}
      style={{
        background: 'radial-gradient(circle at 50% 45%, #231942 0%, #090E20 55%, #050814 100%)',
      }}
      className={`fixed inset-0 z-[200] w-screen h-[100svh] flex flex-col items-center justify-center overflow-hidden ${
        ready ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
    >
      {/* Ambient Violet & Gold Glow */}
      <motion.div
        animate={ready ? { scale: 1.9, opacity: 0 } : { scale: [0.95, 1.12, 0.95], opacity: [0.4, 0.72, 0.4] }}
        transition={ready ? { duration: 0.8 } : { duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute w-64 h-64 rounded-full bg-[#6D4AFF]/25 blur-3xl pointer-events-none"
      />
      <motion.div
        animate={ready ? { scale: 2.2, opacity: 0 } : { scale: [1, 1.18, 1], opacity: [0.25, 0.55, 0.25] }}
        transition={ready ? { duration: 0.7 } : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute w-40 h-40 rounded-full bg-[#F4C752]/25 blur-2xl pointer-events-none"
      />

      {/* Glowing Golden Cocoon (splits open when ready) */}
      <motion.div
        initial={{ scale: 0.95, opacity: 1 }}
        animate={
          ready
            ? { scale: [1, 1.16, 0.7], opacity: [1, 0.9, 0], filter: 'blur(6px)' }
            : { scale: [0.96, 1.03, 0.96], rotate: [-1.5, 1.5, -1.5] }
        }
        transition={
          ready
            ? { duration: 0.55, ease: 'easeOut' }
            : { duration: 2.8, repeat: Infinity, ease: 'easeInOut' }
        }
        className="relative z-10 flex flex-col items-center"
      >
        <svg width="88" height="116" viewBox="0 0 88 116" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="splashCocoonGrad" x1="20" y1="8" x2="68" y2="108" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE082" />
              <stop offset="48%" stopColor="#D4AF37" />
              <stop offset="100%" stopColor="#6D4AFF" />
            </linearGradient>
          </defs>
          {/* Silk stem */}
          <path d="M44 2 L44 16" stroke="#F4C752" strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.7" />
          {/* Outer cocoon shell */}
          <path
            d="M44 14 C24 22, 16 48, 20 74 C24 96, 36 108, 44 110 C52 108, 64 96, 68 74 C72 48, 64 22, 44 14 Z"
            fill="url(#splashCocoonGrad)"
            fillOpacity="0.22"
            stroke="#F4C752"
            strokeWidth="1.8"
          />
          {/* Silk wrap threads */}
          <path
            d="M23 42 Q44 50 65 40 M20 60 Q44 70 68 58 M24 80 Q44 88 64 78"
            stroke="#F4C752"
            strokeWidth="1.1"
            strokeOpacity="0.55"
            fill="none"
          />
          {/* Inner pulsing butterfly heart */}
          <ellipse cx="44" cy="60" rx="10" ry="18" fill="#F4C752" fillOpacity="0.32" />
        </svg>

        {!ready && (
          <span className="mt-4 font-courier text-[11px] uppercase tracking-[0.26em] text-[#F4C752]/90">
            Awakening Sanctuary...
          </span>
        )}
      </motion.div>

      {/* Butterflies Emerging from the Cocoon */}
      {ready &&
        EMERGING_ARCS.map((b, idx) => (
          <motion.div
            key={idx}
            initial={{ x: 0, y: 0, scale: 0.35, opacity: 0 }}
            animate={{
              x: b.x,
              y: b.y,
              rotate: b.rot,
              scale: [0.35, 1.05, 0.95, 0.6],
              opacity: [0, 1, 1, 0],
            }}
            transition={{
              duration: 1.05,
              delay: b.delay,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="absolute z-20"
          >
            <ButterflyFlightIcon size={b.size} flapSpeed={0.4} />
          </motion.div>
        ))}
    </motion.div>
  );
}
