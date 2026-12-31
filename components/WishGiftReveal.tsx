'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ButterflyFlightIcon } from '@/components/ButterflyFlightIcon';
import { sounds } from '@/lib/sounds';

interface WishGiftRevealProps {
  toName: string;
  fromName: string;
  hasVideo?: boolean;
  isGolden?: boolean;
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
 * Pure Black & White monochrome by default; soft gold only for Golden Wish.
 */
export function WishGiftReveal({
  toName,
  fromName,
  hasVideo = false,
  isGolden = false,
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

  const accentStroke = isGolden ? '#E5C158' : '#FAFAFA';
  const threadStroke = isGolden ? '#E5C158' : '#A3A3A3';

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
            className={`atelier-card rounded-2xl p-8 sm:p-14 text-center cursor-pointer group transition-all select-none overflow-hidden relative ${
              isGolden ? 'hover:border-[#E5C158]/60' : 'hover:border-white/40'
            }`}
          >
            {/* Ambient Glow */}
            <div
              className={`pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 rounded-full blur-3xl ${
                isGolden ? 'bg-[#E5C158]/15' : 'bg-white/10'
              }`}
            />

            <div className="relative z-10 flex flex-col items-center space-y-6">
              {/* Silk Cocoon */}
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
                      <linearGradient id="receiverCocoonTheme" x1="20" y1="8" x2="68" y2="108" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor={isGolden ? '#F3D98B' : '#FFFFFF'} />
                        <stop offset="55%" stopColor={isGolden ? '#D4AF37' : '#A3A3A3'} />
                        <stop offset="100%" stopColor={isGolden ? '#876716' : '#404040'} />
                      </linearGradient>
                    </defs>
                    <path d="M44 2 L44 16" stroke={threadStroke} strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.7" />
                    <path
                      d="M44 14 C24 22, 16 48, 20 74 C24 96, 36 108, 44 110 C52 108, 64 96, 68 74 C72 48, 64 22, 44 14 Z"
                      fill="url(#receiverCocoonTheme)"
                      fillOpacity="0.22"
                      stroke={accentStroke}
                      strokeWidth="1.8"
                    />
                    <path
                      d="M23 42 Q44 50 65 40 M20 60 Q44 70 68 58 M24 80 Q44 88 64 78"
                      stroke={threadStroke}
                      strokeWidth="1.15"
                      strokeOpacity="0.55"
                      fill="none"
                    />
                    <ellipse cx="44" cy="60" rx="11" ry="19" fill={accentStroke} fillOpacity="0.26" />
                  </svg>

                  {phase === 'sealed' && (
                    <div className="absolute -top-2 -right-5">
                      <ButterflyFlightIcon size={38} flapSpeed={0.58} variant={isGolden ? 'gold' : 'mono'} />
                    </div>
                  )}
                </motion.div>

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
                      <ButterflyFlightIcon size={b.size} flapSpeed={0.38} variant={isGolden ? 'gold' : 'mono'} />
                    </motion.div>
                  ))}
              </div>

              <div className="space-y-2 max-w-md">
                <span
                  className={`font-courier text-[10px] uppercase tracking-[0.22em] font-bold block ${
                    isGolden ? 'text-[#E5C158]' : 'text-[#D4D4D4]'
                  }`}
                >
                  {isGolden ? 'A GOLDEN WISH FOR YOU' : 'A PERMANENT WISH FOR YOU'}
                </span>
                <h2 className="font-serif text-2xl sm:text-4xl text-[#FAFAFA]">
                  For {toName}
                </h2>
                <p className="text-xs sm:text-sm text-[#A3A3A3]">
                  Sent with care by <strong className="text-[#FAFAFA] font-medium">{fromName}</strong>
                </p>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenCocoon();
                }}
                className={`inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full text-xs font-semibold tracking-wide shadow-md transition-all group-hover:scale-[1.03] ${
                  isGolden
                    ? 'bg-gradient-to-r from-[#F3D98B] to-[#D4AF37] text-[#050505]'
                    : 'bg-[#FAFAFA] hover:bg-[#E5E5E5] text-[#050505]'
                }`}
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
