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
 * Universal route & section loader using the Flying Butterfly animation
 * WITHOUT blanking the background (transparent stage).
 */
export function JarLoader({
  text = 'ONEWISHES',
  subtext = 'Unsealing keepsake...',
  fullScreen = false,
  size = 'md',
}: JarLoaderProps) {
  const sizeMap = {
    sm: { butterfly: 40, textClass: 'text-[10px]', subClass: 'text-[11px]' },
    md: { butterfly: 52, textClass: 'text-xs', subClass: 'text-xs' },
    lg: { butterfly: 64, textClass: 'text-xs', subClass: 'text-xs' },
  };

  const { butterfly, textClass, subClass } = sizeMap[size];

  const content = (
    <div className="flex flex-col items-center justify-center text-center select-none py-6 px-4 bg-transparent">
      {/* Graceful Flying Figure-Eight Butterfly (Background Never Blanked) */}
      <motion.div
        animate={{
          x: [-22, 0, 22, 0, -22],
          y: [4, -10, 4, 10, 4],
          rotate: [-14, 0, 14, 0, -14],
        }}
        transition={{
          duration: 3.2,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="mb-3"
      >
        <ButterflyFlightIcon size={butterfly} flapSpeed={0.3} />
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
