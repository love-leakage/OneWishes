'use client';

import React from 'react';
import { motion } from 'framer-motion';

interface ButterflyFlightIconProps {
  size?: number;
  flapSpeed?: number;
  className?: string;
}

/**
 * Realistic Monarch/Emperor Butterfly with scalloped wings, dark vein tracery,
 * ivory border spots, 3D rotateY asymmetric wingbeat (fast downstroke + open-wing glide),
 * and subtle lift-and-coast vertical bobbing.
 */
export function ButterflyFlightIcon({
  size = 64,
  flapSpeed = 0.65,
  className = '',
}: ButterflyFlightIconProps) {
  return (
    <motion.div
      animate={{
        y: [2, -6, -1, 3, 2],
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
        className="overflow-visible drop-shadow-[0_12px_18px_rgba(24,22,20,0.18)]"
      >
        <defs>
          <linearGradient id="monarchGold" x1="20" y1="20" x2="60" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F4C752" />
            <stop offset="55%" stopColor="#C98D26" />
            <stop offset="100%" stopColor="#8F5B10" />
          </linearGradient>
          <linearGradient id="monarchHind" x1="28" y1="58" x2="60" y2="100" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ECC056" />
            <stop offset="100%" stopColor="#A96E18" />
          </linearGradient>
        </defs>

        {/* Left Wing Pair (3D Flap along thorax axis x=60) */}
        <motion.g
          style={{ transformOrigin: '60px 58px', transformStyle: 'preserve-3d' }}
          animate={{ rotateY: [8, 72, 22, 4, 8] }}
          transition={{
            duration: flapSpeed,
            times: [0, 0.34, 0.68, 0.9, 1],
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        >
          {/* Left Forewing Outer Black Border & Shape */}
          <path
            d="M58 52 C48 28, 18 14, 10 24 C4 32, 11 52, 26 58 C39 62, 50 58, 58 55 Z"
            fill="#1D1814"
          />
          {/* Left Forewing Amber Cells */}
          <path
            d="M56 52 C47 32, 22 20, 16 27 C12 33, 18 49, 30 54 C40 57, 49 55, 56 53 Z"
            fill="url(#monarchGold)"
          />
          {/* Forewing Dark Venation */}
          <path
            d="M55 52 L24 30 M54 53 L18 39 M54 54 L26 49 M44 43 L34 25"
            stroke="#1D1814"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          {/* Forewing Margin Ivory Spots */}
          <circle cx="14" cy="24" r="1.4" fill="#FBF9F5" />
          <circle cx="11" cy="29" r="1.2" fill="#FBF9F5" />
          <circle cx="11" cy="35" r="1.1" fill="#FBF9F5" />
          <circle cx="15" cy="43" r="1.1" fill="#FBF9F5" />
          <circle cx="21" cy="20" r="1.3" fill="#FBF9F5" />

          {/* Left Scalloped Hindwing Outer Black Border */}
          <path
            d="M58 57 C45 58, 25 63, 22 76 C19 88, 30 98, 42 94 C51 91, 56 76, 58 63 Z"
            fill="#1D1814"
          />
          {/* Left Hindwing Amber Inner */}
          <path
            d="M56 59 C45 60, 29 65, 27 75 C25 84, 33 91, 42 88 C49 85, 54 74, 56 63 Z"
            fill="url(#monarchHind)"
          />
          {/* Hindwing Veins */}
          <path
            d="M55 61 L30 72 M54 62 L32 82 M54 63 L42 87"
            stroke="#1D1814"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          {/* Hindwing Margin White Spots */}
          <circle cx="24" cy="76" r="1.1" fill="#FBF9F5" />
          <circle cx="26" cy="84" r="1.1" fill="#FBF9F5" />
          <circle cx="32" cy="91" r="1.1" fill="#FBF9F5" />
          <circle cx="39" cy="93" r="1" fill="#FBF9F5" />
        </motion.g>

        {/* Right Wing Pair (Mirrored 3D Flap along thorax axis x=60) */}
        <motion.g
          style={{ transformOrigin: '60px 58px', transformStyle: 'preserve-3d' }}
          animate={{ rotateY: [-8, -72, -22, -4, -8] }}
          transition={{
            duration: flapSpeed,
            times: [0, 0.34, 0.68, 0.9, 1],
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        >
          {/* Right Forewing Outer Black Border */}
          <path
            d="M62 52 C72 28, 102 14, 110 24 C116 32, 109 52, 94 58 C81 62, 70 58, 62 55 Z"
            fill="#1D1814"
          />
          {/* Right Forewing Amber Cells */}
          <path
            d="M64 52 C73 32, 98 20, 104 27 C108 33, 102 49, 90 54 C80 57, 71 55, 64 53 Z"
            fill="url(#monarchGold)"
          />
          {/* Right Forewing Veins */}
          <path
            d="M65 52 L96 30 M66 53 L102 39 M66 54 L94 49 M76 43 L86 25"
            stroke="#1D1814"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          {/* Right Forewing White Spots */}
          <circle cx="106" cy="24" r="1.4" fill="#FBF9F5" />
          <circle cx="109" cy="29" r="1.2" fill="#FBF9F5" />
          <circle cx="109" cy="35" r="1.1" fill="#FBF9F5" />
          <circle cx="105" cy="43" r="1.1" fill="#FBF9F5" />
          <circle cx="99" cy="20" r="1.3" fill="#FBF9F5" />

          {/* Right Scalloped Hindwing Outer Black Border */}
          <path
            d="M62 57 C75 58, 95 63, 98 76 C101 88, 90 98, 78 94 C69 91, 64 76, 62 63 Z"
            fill="#1D1814"
          />
          {/* Right Hindwing Amber Inner */}
          <path
            d="M64 59 C75 60, 91 65, 93 75 C95 84, 87 91, 78 88 C71 85, 66 74, 64 63 Z"
            fill="url(#monarchHind)"
          />
          {/* Right Hindwing Veins */}
          <path
            d="M65 61 L90 72 M66 62 L88 82 M66 63 L78 87"
            stroke="#1D1814"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          {/* Right Hindwing White Spots */}
          <circle cx="96" cy="76" r="1.1" fill="#FBF9F5" />
          <circle cx="94" cy="84" r="1.1" fill="#FBF9F5" />
          <circle cx="88" cy="91" r="1.1" fill="#FBF9F5" />
          <circle cx="81" cy="93" r="1" fill="#FBF9F5" />
        </motion.g>

        {/* Central Head, Thorax & Tapered Abdomen */}
        <ellipse cx="60" cy="54" rx="2.6" ry="5.5" fill="#181614" />
        <ellipse cx="60" cy="69" rx="1.9" ry="11.5" fill="#231F1B" />
        <circle cx="60" cy="46.5" r="2.7" fill="#181614" />

        {/* Graceful Clubbed Antennae */}
        <path
          d="M59 44 C55 34, 49 27, 44 25"
          stroke="#181614"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <circle cx="43.5" cy="24.8" r="1.3" fill="#181614" />
        <path
          d="M61 44 C65 34, 71 27, 76 25"
          stroke="#181614"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <circle cx="76.5" cy="24.8" r="1.3" fill="#181614" />
      </svg>
    </motion.div>
  );
}
