import React from 'react';
import Link from 'next/link';
import { Metadata } from 'next';
import { ArrowRight } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Manifesto — The Philosophy of Artificial Scarcity | OneWishes',
  description: 'Why OneWishes limits how many wishes you can send. In a world of disposable messages, scarcity is the ultimate proof of love.',
};

export default function AboutPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-20 space-y-20">
      
      {/* Editorial Header */}
      <div className="space-y-4 text-center max-w-3xl mx-auto">
        <span className="font-courier text-[10px] uppercase tracking-[0.25em] text-[#B5892E] font-bold block">
          THE MANIFESTO
        </span>
        <h1 className="font-serif text-4xl sm:text-6xl text-[#181614] leading-tight">
          A Wish Worth Sending.
        </h1>
        <p className="text-sm sm:text-base text-[#6B655D] leading-relaxed">
          In an era of infinite disposable messages, scarcity remains the sole unforgeable proof of devotion.
        </p>
      </div>

      {/* Main Philosophy Narrative */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-stretch border-t border-[#E4DDD0] pt-14">
        <div className="space-y-5 text-[#6B655D] text-sm leading-relaxed">
          <h2 className="font-serif text-2xl sm:text-3xl text-[#181614]">
            The Demise of the Everyday Message
          </h2>
          <p>
            Every single day, billions of automated alerts fire across messaging apps and social feeds. People receive dozens of copy-pasted abbreviations from acquaintances they haven’t spoken to in years.
          </p>
          <p>
            When sending a sentiment costs zero consequence, zero thought, and zero scarcity, <strong className="text-[#181614] font-medium">receiving it carries zero weight</strong>.
          </p>
          <p>
            OneWishes was founded as a quiet sanctuary against infinite abundance. We asked a simple human question: <em className="text-[#B5892E] font-serif text-lg">What if sending a wish demanded something you can never repurchase?</em>
          </p>
        </div>

        <div className="atelier-card rounded-2xl p-8 sm:p-10 space-y-6 flex flex-col justify-between">
          <div className="space-y-4">
            <span className="font-courier text-[10px] font-bold uppercase tracking-[0.22em] text-[#B5892E] block">
              ✦ THE CORE AXIOM
            </span>
            <blockquote className="font-serif text-2xl sm:text-3xl text-[#181614] italic leading-relaxed">
              “If you can wish everyone, you have wished no one. If you can only wish three people across your entire life, you have given them a part of your soul.”
            </blockquote>
          </div>

          <div className="pt-4 border-t border-[#E4DDD0] font-courier text-[10px] uppercase text-[#9B948B]">
            — OneWishes Atelier
          </div>
        </div>
      </div>

      {/* The Two Constraints */}
      <div className="space-y-10 border-t border-[#E4DDD0] pt-14">
        <div className="text-center space-y-2">
          <h2 className="font-serif text-3xl sm:text-4xl text-[#181614]">
            Engineered Scarcity
          </h2>
          <p className="text-xs font-courier uppercase tracking-widest text-[#9B948B]">
            Permanently enforced at the foundation.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="atelier-card rounded-2xl p-8 space-y-4">
            <span className="font-courier text-[10px] font-bold uppercase tracking-widest text-[#B5892E]">
              TIER I • 3 PER LIFETIME
            </span>
            <h3 className="font-serif text-2xl text-[#181614]">
              The Golden Wish
            </h3>
            <p className="text-sm text-[#6B655D] leading-relaxed">
              Every verified person receives exactly three Golden Wishes for their entire lifetime. No subscriptions, no microtransactions, no resets. Once sealed, it lives forever in the permanent archive.
            </p>
            <div className="pt-3 border-t border-[#E4DDD0] text-xs font-medium text-[#7D5B16]">
              ✦ Reserved for the 3 people who defined your life.
            </div>
          </div>

          <div className="atelier-card rounded-2xl p-8 space-y-4">
            <span className="font-courier text-[10px] font-bold uppercase tracking-widest text-[#B5892E]">
              TIER II • 1 SLOT PER CALENDAR DAY
            </span>
            <h3 className="font-serif text-2xl text-[#181614]">
              The OneWish Spotlight
            </h3>
            <p className="text-sm text-[#6B655D] leading-relaxed">
              Every calendar date worldwide possesses a single front-page slot. Protected by chronological exclusivity, once a date is claimed, no one on Earth can ever overwrite it.
            </p>
            <div className="pt-3 border-t border-[#E4DDD0] text-xs font-medium text-[#7D5B16]">
              ✦ Etched into the worldwide registry for eternity.
            </div>
          </div>
        </div>
      </div>

      {/* CTA */}
      <div className="text-center pt-4">
        <Link
          href="/#inscription-studio"
          className="inline-flex items-center gap-2 px-8 py-3.5 bg-[#181614] hover:bg-[#2B2824] text-[#FBF9F5] text-xs font-medium rounded-full transition-all shadow-sm"
        >
          <span>Inscribe a Wish Now</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
