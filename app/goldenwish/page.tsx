'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ButterflyFlightIcon } from '@/components/ButterflyFlightIcon';

export default function GoldenPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-20 space-y-12 text-center">
      
      <div className="inline-flex items-center gap-2 px-4 py-1.5 border border-[#DEC89A] bg-[#F6EFE0] text-[#7D5B16] text-[10px] font-courier font-bold uppercase tracking-[0.22em] rounded-full">
        <ButterflyFlightIcon size={15} flapSpeed={0.62} />
        <span>Tier I • 3 Per Lifetime</span>
      </div>

      <div className="space-y-4">
        <h1 className="font-serif text-4xl sm:text-6xl text-[#181614]">
          The Golden Wish
        </h1>
        <p className="text-[#6B655D] text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
          In a world of infinite disposable messages, scarcity is the only honest proof of devotion. You receive exactly three Golden Wishes for your entire lifetime.
        </p>
      </div>

      <div className="atelier-card rounded-2xl p-8 sm:p-12 text-left space-y-5 max-w-3xl mx-auto">
        <div className="flex items-center justify-between border-b border-[#E4DDD0] pb-4">
          <span className="font-courier text-[10px] uppercase tracking-[0.22em] text-[#B5892E] font-bold">
            THE LIFETIME COVENANT
          </span>
          <div className="w-8 h-8 rounded-full atelier-seal text-white flex items-center justify-center font-serif italic text-xs">
            ✦
          </div>
        </div>

        <h2 className="font-serif text-2xl sm:text-3xl text-[#181614]">
          Irreversible Weight
        </h2>
        <p className="text-sm text-[#6B655D] leading-relaxed">
          Every Golden Wish is permanently recorded in the archive. Once your three lifetime seals are committed, no additional Golden Wishes can ever be issued to your account.
        </p>
        <p className="text-xs font-medium text-[#8C2323]">
          ✦ Reserved exclusively for the three people who defined your life.
        </p>
      </div>

      <div className="pt-2">
        <Link
          href="/#inscription-studio"
          className="inline-flex items-center gap-2 px-8 py-3.5 bg-[#181614] hover:bg-[#2B2824] text-[#FBF9F5] text-xs font-medium rounded-full transition-all shadow-sm"
        >
          <span>Inscribe a Golden Wish</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
