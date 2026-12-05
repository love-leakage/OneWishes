'use client';

import React from 'react';
import { motion } from 'framer-motion';

interface ButterflyFlightIconProps {
  size?: number;
  flapSpeed?: number;
  className?: string;
}

/**
 * Reusable crisp SVG Butterfly with realistic 3D-foreshortened wing flapping.
 */
export function ButterflyFlightIcon({
  size = 56,
  flapSpeed = 0.34,
  className = '',
}: ButterflyFlightIconProps) {
  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="overflow-visible drop-shadow-[0_6px_14px_rgba(181,137,46,0.28)]"
      >
        {/* Left Wings */}
        <motion.g
          style={{ transformOrigin: '32px 32px' }}
          animate={{ scaleX: [1, 0.22, 1] }}
          transition={{ duration: flapSpeed, repeat: Infinity, ease: 'easeInOut' }}
        >
          {/* Left Forewing */}
          <path
            d="M31 30C22 14 7 12 8 25C9 32 19 35 31 32Z"
            fill="url(#wingGold)"
            stroke="#9A7222"
            strokeWidth="0.8"
          />
          {/* Left Hindwing */}
          <path
            d="M31 33C20 35 12 43 17 50C22 55 29 47 31 36Z"
            fill="url(#wingAmber)"
            stroke="#9A7222"
            strokeWidth="0.7"
          />
          {/* Wing highlight dot */}
          <circle cx="17" cy="24" r="2" fill="#FBF9F5" opacity="0.65" />
        </motion.g>

        {/* Right Wings */}
        <motion.g
          style={{ transformOrigin: '32px 32px' }}
          animate={{ scaleX: [1, 0.22, 1] }}
          transition={{ duration: flapSpeed, repeat: Infinity, ease: 'easeInOut' }}
        >
          {/* Right Forewing */}
          <path
            d="M33 30C42 14 57 12 56 25C55 32 45 35 33 32Z"
            fill="url(#wingGold)"
            stroke="#9A7222"
            strokeWidth="0.8"
          />
          {/* Right Hindwing */}
          <path
            d="M33 33C44 35 52 43 47 50C42 55 35 47 33 36Z"
            fill="url(#wingAmber)"
            stroke="#9A7222"
            strokeWidth="0.7"
          />
          {/* Wing highlight dot */}
          <circle cx="47" cy="24" r="2" fill="#FBF9F5" opacity="0.65" />
        </motion.g>

        {/* Central Body & Antennae */}
        <ellipse cx="32" cy="34" rx="1.6" ry="9" fill="#181614" />
        <circle cx="32" cy="23.5" r="1.9" fill="#181614" />
        <path d="M31 22C29 17 26 15 24 15" stroke="#181614" strokeWidth="1" strokeLinecap="round" />
        <path d="M33 22C35 17 38 15 40 15" stroke="#181614" strokeWidth="1" strokeLinecap="round" />

        <defs>
          <linearGradient id="wingGold" x1="8" y1="14" x2="32" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#D4AF37" />
            <stop offset="60%" stopColor="#B5892E" />
            <stop offset="100%" stopColor="#7D5B16" />
          </linearGradient>
          <linearGradient id="wingAmber" x1="14" y1="34" x2="32" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#DEC89A" />
            <stop offset="100%" stopColor="#B5892E" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
