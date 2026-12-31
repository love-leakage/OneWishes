'use client';

import React, { useId } from 'react';
import { motion } from 'framer-motion';

interface ButterflyFlightIconProps {
  size?: number;
  flapSpeed?: number;
  variant?: 'mono' | 'gold';
  className?: string;
}

/**
 * Realistic Monarch Butterfly with unique scoped gradients, scalloped wings,
 * dark branching vein tracery, ivory border spots, and 3D asymmetric wingbeat.
 * Uses pure monochrome silver-ivory by default, or soft gold when variant="gold".
 */
export function ButterflyFlightIcon({
  size = 64,
  flapSpeed = 0.62,
  variant = 'mono',
  className = '',
}: ButterflyFlightIconProps) {
  const uid = useId().replace(/:/g, '');
  const foreGradId = `monarchFore-${uid}`;
  const hindGradId = `monarchHind-${uid}`;

  const foreStops =
    variant === 'gold'
      ? ['#F6E2A1', '#E5C158', '#9E7C1E']
      : ['#FFFFFF', '#D4D4D4', '#737373'];
  const hindStops =
    variant === 'gold'
      ? ['#EED17B', '#C9A13B', '#876716']
      : ['#F5F5F5', '#A3A3A3', '#525252'];

  return (
    <motion.div
      animate={{
        y: [2, -5.5, -1, 2.5, 2],
        rotateX: [18, 28, 22, 16, 18],
      }}
      transition={{
        duration: flapSpeed,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
      style={{
        width: size,
        height: size,
        perspective: 360,
        transformStyle: 'preserve-3d',
      }}
      className={`relative inline-flex items-center justify-center select-none ${className}`}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="overflow-visible drop-shadow-[0_10px_14px_rgba(0,0,0,0.45)]"
      >
        <defs>
          <linearGradient id={foreGradId} x1="20" y1="20" x2="60" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={foreStops[0]} />
            <stop offset="52%" stopColor={foreStops[1]} />
            <stop offset="100%" stopColor={foreStops[2]} />
          </linearGradient>
          <linearGradient id={hindGradId} x1="28" y1="58" x2="60" y2="100" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={hindStops[0]} />
            <stop offset="65%" stopColor={hindStops[1]} />
            <stop offset="100%" stopColor={hindStops[2]} />
          </linearGradient>
        </defs>

        {/* Left Wing Pair */}
        <motion.g
          style={{ transformOrigin: '60px 58px', transformStyle: 'preserve-3d' }}
          animate={{ rotateY: [8, 72, 20, 4, 8] }}
          transition={{
            duration: flapSpeed,
            times: [0, 0.34, 0.68, 0.9, 1],
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        >
          <path
            d="M58 52 C48 27, 17 12, 9 23 C3 31, 10 52, 26 58 C39 62, 50 58, 58 55 Z"
            fill="#141414"
          />
          <path
            d="M56 52 C47 32, 22 19, 15 26 C11 32, 17 49, 30 54 C40 57, 49 55, 56 53 Z"
            fill={`url(#${foreGradId})`}
          />
          <path
            d="M55 52 L24 29 M54 53 L17 38 M54 54 L26 49 M44 43 L34 24"
            stroke="#141414"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle cx="13.5" cy="23.5" r="1.45" fill="#FAFAFA" />
          <circle cx="10.5" cy="29" r="1.25" fill="#FAFAFA" />
          <circle cx="10.8" cy="35" r="1.15" fill="#FAFAFA" />
          <circle cx="15" cy="43" r="1.15" fill="#FAFAFA" />
          <circle cx="20.5" cy="19.5" r="1.3" fill="#FAFAFA" />

          <path
            d="M58 57 C45 58, 25 63, 21 76 C18 89, 30 99, 43 94 C52 91, 56 76, 58 63 Z"
            fill="#141414"
          />
          <path
            d="M56 59 C45 60, 29 65, 26.5 75 C24.5 84, 33 91, 42 88 C49 85, 54 74, 56 63 Z"
            fill={`url(#${hindGradId})`}
          />
          <path
            d="M55 61 L30 72 M54 62 L32 82 M54 63 L42 87"
            stroke="#141414"
            strokeWidth="1.45"
            strokeLinecap="round"
          />
          <circle cx="23.5" cy="76" r="1.15" fill="#FAFAFA" />
          <circle cx="25.5" cy="84" r="1.15" fill="#FAFAFA" />
          <circle cx="32" cy="91.5" r="1.1" fill="#FAFAFA" />
          <circle cx="39" cy="93.5" r="1.05" fill="#FAFAFA" />
        </motion.g>

        {/* Right Wing Pair */}
        <motion.g
          style={{ transformOrigin: '60px 58px', transformStyle: 'preserve-3d' }}
          animate={{ rotateY: [-8, -72, -20, -4, -8] }}
          transition={{
            duration: flapSpeed,
            times: [0, 0.34, 0.68, 0.9, 1],
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        >
          <path
            d="M62 52 C72 27, 103 12, 111 23 C117 31, 110 52, 94 58 C81 62, 70 58, 62 55 Z"
            fill="#141414"
          />
          <path
            d="M64 52 C73 32, 98 19, 105 26 C109 32, 103 49, 90 54 C80 57, 71 55, 64 53 Z"
            fill={`url(#${foreGradId})`}
          />
          <path
            d="M65 52 L96 29 M66 53 L103 38 M66 54 L94 49 M76 43 L86 24"
            stroke="#141414"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle cx="106.5" cy="23.5" r="1.45" fill="#FAFAFA" />
          <circle cx="109.5" cy="29" r="1.25" fill="#FAFAFA" />
          <circle cx="109.2" cy="35" r="1.15" fill="#FAFAFA" />
          <circle cx="105" cy="43" r="1.15" fill="#FAFAFA" />
          <circle cx="99.5" cy="19.5" r="1.3" fill="#FAFAFA" />

          <path
            d="M62 57 C75 58, 95 63, 99 76 C102 89, 90 99, 77 94 C68 91, 64 76, 62 63 Z"
            fill="#141414"
          />
          <path
            d="M64 59 C75 60, 91 65, 93.5 75 C95.5 84, 87 91, 78 88 C71 85, 66 74, 64 63 Z"
            fill={`url(#${hindGradId})`}
          />
          <path
            d="M65 61 L90 72 M66 62 L88 82 M66 63 L78 87"
            stroke="#141414"
            strokeWidth="1.45"
            strokeLinecap="round"
          />
          <circle cx="96.5" cy="76" r="1.15" fill="#FAFAFA" />
          <circle cx="94.5" cy="84" r="1.15" fill="#FAFAFA" />
          <circle cx="88" cy="91.5" r="1.1" fill="#FAFAFA" />
          <circle cx="81" cy="93.5" r="1.05" fill="#FAFAFA" />
        </motion.g>

        <ellipse cx="60" cy="54" rx="2.6" ry="5.5" fill="#0D0D0D" />
        <ellipse cx="60" cy="69" rx="1.9" ry="11.5" fill="#1C1C1C" />
        <circle cx="60" cy="46.5" r="2.7" fill="#0D0D0D" />

        <path d="M59 44 C55 34, 49 27, 44 25" stroke="#D4D4D4" strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="43.5" cy="24.8" r="1.3" fill="#FAFAFA" />
        <path d="M61 44 C65 34, 71 27, 76 25" stroke="#D4D4D4" strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="76.5" cy="24.8" r="1.3" fill="#FAFAFA" />
      </svg>
    </motion.div>
  );
}
