'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { ButterflyFlightIcon } from '@/components/ButterflyFlightIcon';

interface JarLoaderProps {
  text?: string;
  subtext?: string;
  fullScreen?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Universal route & section loader using a natural-flying Monarch Butterfly
 * WITHOUT blanking the background (transparent stage).
 */
export function JarLoader({
  text = 'ONEWISHES',
  subtext = 'Unsealing keepsake...',
  fullScreen = false,
  size = 'md',
}: JarLoaderProps) {
  const sizeMap = {
    sm: { butterfly: 46, textClass: 'text-[10px]', subClass: 'text-[11px]' },
    md: { butterfly: 60, textClass: 'text-xs', subClass: 'text-xs' },
    lg: { butterfly: 72, textClass: 'text-xs', subClass: 'text-xs' },
  };

  const { butterfly, textClass, subClass } = sizeMap[size];

  const content = (
    <div className="flex flex-col items-center justify-center text-center select-none py-6 px-4 bg-transparent">
      {/* Organic Bobbing & Banking Butterfly Flight (Background Never Blanked) */}
      <motion.div
        animate={{
          x: [-28, -12, 16, 30, 12, -16, -28],
          y: [4, -14, -6, -18, 6, 12, 4],
          rotate: [-22, 14, 24, 18, -18, -28, -22],
        }}
        transition={{
          duration: 4.4,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="mb-3"
      >
        <ButterflyFlightIcon size={butterfly} flapSpeed={0.56} />
      </motion.div>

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
      <div className="fixed inset-0 z-[100] bg-transparent pointer-events-none flex items-center justify-center">
        {content}
      </div>
    );
  }

  return content;
}
