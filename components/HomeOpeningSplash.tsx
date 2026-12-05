'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ButterflyFlightIcon } from '@/components/ButterflyFlightIcon';

interface HomeOpeningSplashProps {
  ready: boolean;
}

/**
 * Full-viewport blank alabaster veil for Desktop & Mobile initial Home load.
 * Keeps screen completely blank with 1 centered animated butterfly until all
 * site content finishes preloading, then flies away smoothly as content enters.
 */
export function HomeOpeningSplash({ ready }: HomeOpeningSplashProps) {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      setDismissed(true);
    }, 950);
    return () => clearTimeout(timer);
  }, [ready]);

  if (dismissed) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 1 }}
        animate={ready ? { opacity: 0 } : { opacity: 1 }}
        transition={{ duration: 0.78, delay: ready ? 0.14 : 0, ease: [0.22, 1, 0.36, 1] }}
        className={`fixed inset-0 z-[200] w-screen h-[100svh] bg-[#FBF9F5] flex items-center justify-center overflow-hidden ${
          ready ? 'pointer-events-none' : 'pointer-events-auto'
        }`}
      >
        <motion.div
          initial={{ x: 0, y: 0, scale: 0.95, rotate: 0, opacity: 1 }}
          animate={
            ready
              ? {
                  x: [0, 75, 220, 440],
                  y: [0, -55, -180, -390],
                  rotate: [0, 20, 32, 42],
                  scale: [1, 1.15, 0.95, 0.65],
                  opacity: [1, 1, 0.85, 0],
                }
              : {
                  y: [0, -8, 0],
                  scale: [1, 1.04, 1],
                  opacity: 1,
                }
          }
          transition={
            ready
              ? { duration: 0.9, ease: [0.22, 1, 0.36, 1] }
              : { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
          }
        >
          <ButterflyFlightIcon size={72} flapSpeed={ready ? 0.22 : 0.36} />
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
