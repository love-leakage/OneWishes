'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ButterflyFlightIcon } from '@/components/ButterflyFlightIcon';
import { sounds } from '@/lib/sounds';

interface WishGiftRevealProps {
  toName: string;
  fromName: string;
  hasVideo?: boolean;
  onOpen?: () => void;
  children: React.ReactNode;
}

const EMERGING_BUTTERFLIES = [
  { x: [0, -50, -110], y: [0, -45, -130], rot: [-8, -22, -32], size: 52, delay: 0.04 },
  { x: [0, 48, 120], y: [0, -55, -145], rot: [8, 22, 34], size: 48, delay: 0.1 },
  { x: [0, -15, 25], y: [0, -75, -175], rot: [-4, 12, 18], size: 62, delay: 0 },
];

/**
 * Interactive Cocoon Reveal wrapper for wish receivers.
 * Tapping splits the glowing golden cocoon open, butterflies emerge,
 * the message is revealed, and any attached video begins playing.
 */
export function WishGiftReveal({
  toName,
  fromName,
  hasVideo = false,
  onOpen,
  children,
}: WishGiftRevealProps) {
  const [phase, setPhase] = useState<'sealed' | 'opening' | 'opened'>('sealed');

  const handleOpenCocoon = () => {
    if (phase !== 'sealed') return;
    sounds.playChime();
    setPhase('opening');
    setTimeout(() => {
      setPhase('opened');
      onOpen?.();
    }, 780);
  };

  return (
    <div className="relative">
      <AnimatePresence mode="wait">
        {phase !== 'opened' ? (
          <motion.div
            key="receiver-cocoon"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={
              phase === 'opening'
                ? { opacity: 0, scale: 1.06, y: -16, filter: 'blur(6px)' }
                : { opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }
            }
            exit={{ opacity: 0, scale: 1.06, y: -16 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            onClick={handleOpenCocoon}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleOpenCocoon();
              }
            }}
            className="atelier-card rounded-2xl p-8 sm:p-14 text-center cursor-pointer group hover:border-[#F4C752] transition-all select-none overflow-hidden relative"
          >
            {/* Ambient Violet & Gold Aura */}
            <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 rounded-full bg-[#6D4AFF]/20 blur-3xl" />
            <div className="pointer-events-none absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 w-40 h-40 rounded-full bg-[#F4C752]/20 blur-2xl" />

            <div className="relative z-10 flex flex-col items-center space-y-6">
              {/* Glowing Silk Cocoon */}
              <div className="relative flex items-center justify-center">
                <motion.div
                  animate={
                    phase === 'opening'
                      ? { scale: [1, 1.2, 0.6], opacity: [1, 0.9, 0] }
                      : { scale: [0.97, 1.03, 0.97], rotate: [-1.5, 1.5, -1.5] }
                  }
                  transition={
                    phase === 'opening'
                      ? { duration: 0.55 }
                      : { duration: 2.8, repeat: Infinity, ease: 'easeInOut' }
                  }
                  className="relative flex items-center justify-center"
                >
                  <svg width="92" height="118" viewBox="0 0 88 116" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <defs>
                      <linearGradient id="receiverCocoonGrad" x1="20" y1="8" x2="68" y2="108" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#FFE082" />
                        <stop offset="50%" stopColor="#D4AF37" />
                        <stop offset="100%" stopColor="#6D4AFF" />
                      </linearGradient>
                    </defs>
                    <path d="M44 2 L44 16" stroke="#F4C752" strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.7" />
                    <path
                      d="M44 14 C24 22, 16 48, 20 74 C24 96, 36 108, 44 110 C52 108, 64 96, 68 74 C72 48, 64 22, 44 14 Z"
                      fill="url(#receiverCocoonGrad)"
                      fillOpacity="0.25"
                      stroke="#F4C752"
                      strokeWidth="1.8"
                    />
                    <path
                      d="M23 42 Q44 50 65 40 M20 60 Q44 70 68 58 M24 80 Q44 88 64 78"
                      stroke="#F4C752"
                      strokeWidth="1.15"
                      strokeOpacity="0.6"
                      fill="none"
                    />
                    <ellipse cx="44" cy="60" rx="11" ry="19" fill="#F4C752" fillOpacity="0.34" />
                  </svg>

                  {/* Resting Butterfly Guardian */}
                  {phase === 'sealed' && (
                    <div className="absolute -top-2 -right-5">
                      <ButterflyFlightIcon size={38} flapSpeed={0.58} />
                    </div>
                  )}
                </motion.div>

                {/* Butterflies Emerging on Open */}
                {phase === 'opening' &&
                  EMERGING_BUTTERFLIES.map((b, i) => (
                    <motion.div
                      key={i}
                      initial={{ x: 0, y: 0, scale: 0.3, opacity: 0 }}
                      animate={{
                        x: b.x,
                        y: b.y,
                        rotate: b.rot,
                        scale: [0.3, 1.05, 0.85],
                        opacity: [0, 1, 0],
                      }}
                      transition={{ duration: 0.72, delay: b.delay, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute"
                    >
                      <ButterflyFlightIcon size={b.size} flapSpeed={0.38} />
                    </motion.div>
                  ))}
              </div>

              <div className="space-y-2 max-w-md">
                <span className="font-courier text-[10px] uppercase tracking-[0.22em] text-[#F4C752] font-bold block">
                  A PERMANENT WISH FOR YOU
                </span>
                <h2 className="font-serif text-2xl sm:text-4xl text-[#F5F3EE]">
                  For {toName}
                </h2>
                <p className="text-xs sm:text-sm text-[#C7C2D6]">
                  Sent with care by <strong className="text-[#F5F3EE] font-medium">{fromName}</strong>
                </p>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenCocoon();
                }}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-gradient-to-r from-[#F4C752] to-[#D4AF37] text-[#090D1A] text-xs font-semibold tracking-wide shadow-md transition-all group-hover:scale-[1.03]"
              >
                <span>{hasVideo ? 'Tap to Open Cocoon & Play Video' : 'Tap to Open Cocoon'}</span>
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="opened-wish"
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
