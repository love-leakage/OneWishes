'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Gift } from 'lucide-react';
import { ButterflyFlightIcon } from '@/components/ButterflyFlightIcon';
import { sounds } from '@/lib/sounds';

interface WishGiftRevealProps {
  toName: string;
  fromName: string;
  hasVideo?: boolean;
  onOpen?: () => void;
  children: React.ReactNode;
}

/**
 * Interactive wax-sealed Gift Box wrapper for wish receivers.
 * Tapping opens the box with a smooth unwrapping animation and triggers video playback.
 */
export function WishGiftReveal({
  toName,
  fromName,
  hasVideo = false,
  onOpen,
  children,
}: WishGiftRevealProps) {
  const [phase, setPhase] = useState<'sealed' | 'opening' | 'opened'>('sealed');

  const handleOpenGift = () => {
    if (phase !== 'sealed') return;
    sounds.playChime();
    setPhase('opening');
    setTimeout(() => {
      setPhase('opened');
      onOpen?.();
    }, 650);
  };

  return (
    <div className="relative">
      <AnimatePresence mode="wait">
        {phase !== 'opened' ? (
          <motion.div
            key="gift-box"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={
              phase === 'opening'
                ? { opacity: 0, scale: 1.06, y: -24, filter: 'blur(6px)' }
                : { opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }
            }
            exit={{ opacity: 0, scale: 1.06, y: -24 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            onClick={handleOpenGift}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleOpenGift();
              }
            }}
            className="atelier-card rounded-2xl p-8 sm:p-14 text-center cursor-pointer group hover:border-[#B5892E] transition-all select-none overflow-hidden relative"
          >
            {/* Subtle Gold Ribbon Lines */}
            <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-10 bg-gradient-to-b from-[#F6EFE0]/60 via-[#DEC89A]/35 to-[#F6EFE0]/60" />
            <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-10 bg-gradient-to-r from-[#F6EFE0]/60 via-[#DEC89A]/35 to-[#F6EFE0]/60" />

            <div className="relative z-10 flex flex-col items-center space-y-6">
              {/* Animated Gift Box + Butterfly */}
              <div className="relative flex items-center justify-center">
                <motion.div
                  animate={
                    phase === 'opening'
                      ? { y: -32, rotate: -8, opacity: 0 }
                      : { y: [0, -4, 0] }
                  }
                  transition={
                    phase === 'opening'
                      ? { duration: 0.45 }
                      : { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }
                  }
                  className="w-24 h-24 rounded-2xl bg-gradient-to-br from-[#FBF9F5] to-[#EFE2C4] border-2 border-[#DEC89A] shadow-lg flex items-center justify-center relative"
                >
                  <Gift className="w-10 h-10 text-[#B5892E]" />
                  <div className="absolute -top-3 -right-3">
                    <ButterflyFlightIcon size={34} flapSpeed={0.55} />
                  </div>
                </motion.div>
              </div>

              <div className="space-y-2 max-w-md">
                <span className="font-courier text-[10px] uppercase tracking-[0.22em] text-[#B5892E] font-bold block">
                  A PERMANENT GIFT FOR YOU
                </span>
                <h2 className="font-serif text-2xl sm:text-4xl text-[#181614]">
                  For {toName}
                </h2>
                <p className="text-xs sm:text-sm text-[#6B655D]">
                  Sent with care by <strong className="text-[#181614] font-medium">{fromName}</strong>
                </p>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenGift();
                }}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-[#181614] group-hover:bg-[#2B2824] text-[#FBF9F5] text-xs font-medium tracking-wide shadow-md transition-all group-hover:scale-[1.03]"
              >
                <Gift className="w-4 h-4 text-[#F4C752]" />
                <span>{hasVideo ? 'Tap to Open Gift & Play Video' : 'Tap to Open Your Gift'}</span>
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
