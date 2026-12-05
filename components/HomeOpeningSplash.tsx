'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ButterflyFlightIcon } from '@/components/ButterflyFlightIcon';

interface HomeOpeningSplashProps {
  ready: boolean;
}

/**
 * Full-viewport blank alabaster veil for Desktop & Mobile initial Home load.
 * Shows 1 realistic Monarch butterfly hovering/fluttering naturally at center,
 * then swooping off along an organic banked flight arc as content enters.
 */
export function HomeOpeningSplash({ ready }: HomeOpeningSplashProps) {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      setDismissed(true);
    }, 1050);
    return () => clearTimeout(timer);
  }, [ready]);

  if (dismissed) return null;

  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={ready ? { opacity: 0 } : { opacity: 1 }}
      transition={{ duration: 0.78, delay: ready ? 0.2 : 0, ease: [0.22, 1, 0.36, 1] }}
      className={`fixed inset-0 z-[200] w-screen h-[100svh] bg-[#FBF9F5] flex items-center justify-center overflow-hidden ${
        ready ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
    >
      <motion.div
        initial={{ x: 0, y: 0, scale: 1, rotate: -6, opacity: 1 }}
        animate={
          ready
            ? {
                x: [0, -36, 55, 195, 420],
                y: [0, -28, -95, -210, -420],
                rotate: [-6, -18, 22, 34, 42],
                scale: [1, 1.08, 1.02, 0.85, 0.6],
                opacity: [1, 1, 1, 0.78, 0],
              }
            : {
                x: [0, -10, 6, -4, 0],
                y: [0, -10, -3, -8, 0],
                rotate: [-8, -14, 4, -5, -8],
              }
        }
        transition={
          ready
            ? { duration: 0.98, ease: [0.25, 1, 0.35, 1] }
            : { duration: 3.6, repeat: Infinity, ease: 'easeInOut' }
        }
      >
        <ButterflyFlightIcon size={82} flapSpeed={ready ? 0.42 : 0.64} />
      </motion.div>
    </motion.div>
  );
}
