'use client';

import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { ButterflyFlightIcon } from '@/components/ButterflyFlightIcon';

interface WishSealButterflyAnimationProps {
  toName: string;
  isGolden?: boolean;
  onComplete: () => void;
}

/**
 * Plays when a wish is sealed: the sealed card dissolves into light
 * and transforms into a Monarch butterfly flying into the monochrome sky.
 */
export function WishSealButterflyAnimation({
  toName,
  isGolden = false,
  onComplete,
}: WishSealButterflyAnimationProps) {
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const timer = setTimeout(() => {
      onCompleteRef.current();
    }, 1650);
    return () => clearTimeout(timer);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        background: 'radial-gradient(circle at 50% 50%, rgba(24, 24, 24, 0.96) 0%, rgba(5, 5, 5, 0.98) 75%)',
      }}
      className="fixed inset-0 z-[220] flex flex-col items-center justify-center p-6 text-center backdrop-blur-md overflow-hidden"
    >
      {/* Wish Card Folding into Light */}
      <motion.div
        initial={{ scale: 1, opacity: 1, y: 0 }}
        animate={{ scale: [1, 0.72, 0.25, 0], opacity: [1, 0.9, 0.4, 0], y: [0, -10, -24, -40] }}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        className={`atelier-card rounded-2xl px-8 py-6 max-w-xs w-full ${
          isGolden ? 'border-[#E5C158]/60' : 'border-white/25'
        }`}
      >
        <span
          className={`font-courier text-[10px] uppercase tracking-[0.22em] block ${
            isGolden ? 'text-[#E5C158]' : 'text-[#D4D4D4]'
          }`}
        >
          WISH SEALED
        </span>
        <div className="font-serif text-xl text-[#FAFAFA] mt-1">
          For {toName}
        </div>
      </motion.div>

      {/* Butterfly Emerging & Taking Flight */}
      <motion.div
        initial={{ scale: 0.25, opacity: 0, y: 10, rotate: -10 }}
        animate={{
          scale: [0.25, 1.15, 1.0, 0.75],
          opacity: [0, 1, 1, 0],
          x: [0, -24, 48, 160],
          y: [10, -35, -135, -340],
          rotate: [-10, -18, 16, 32],
        }}
        transition={{ duration: 1.45, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className={`absolute ${
          isGolden
            ? 'drop-shadow-[0_0_24px_rgba(229,193,88,0.55)]'
            : 'drop-shadow-[0_0_24px_rgba(255,255,255,0.4)]'
        }`}
      >
        <ButterflyFlightIcon size={92} flapSpeed={0.36} variant={isGolden ? 'gold' : 'mono'} />
      </motion.div>

      <motion.p
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: [0, 1, 1, 0.7], y: 0 }}
        transition={{ duration: 1.2, delay: 0.45 }}
        className={`mt-16 font-serif italic text-xl sm:text-2xl ${
          isGolden ? 'text-[#E5C158]' : 'text-[#FAFAFA]'
        }`}
      >
        Your wish has taken flight...
      </motion.p>
    </motion.div>
  );
}
