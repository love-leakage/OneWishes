import React from 'react';
import Link from 'next/link';
import { Mail } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-white/15 bg-[#050505] py-16 px-4 sm:px-6 lg:px-8 mt-24">
      <div className="max-w-7xl mx-auto space-y-10">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-8 h-8 rounded-full bg-[#FAFAFA] text-[#050505] flex items-center justify-center font-serif italic text-sm font-bold transition-transform group-hover:scale-105">
              ✦
            </div>
            <div>
              <span className="font-serif text-lg font-medium text-[#FAFAFA] block leading-none">
                OneWishes
              </span>
              <span className="font-courier text-[10px] uppercase tracking-[0.2em] text-[#A3A3A3]">
                Permanent Wishes
              </span>
            </div>
          </Link>

          {/* Nav Links */}
          <div className="flex flex-wrap items-center gap-6 sm:gap-8 text-xs font-medium text-[#A3A3A3]">
            <Link href="/" className="hover:text-[#FAFAFA] transition-colors">Home</Link>
            <Link href="/goldenwish" className="hover:text-[#E5C158] transition-colors">Golden Wish</Link>
            <Link href="/onewish" className="hover:text-[#FAFAFA] transition-colors">OneWish</Link>
            <Link href="/gallery" className="hover:text-[#FAFAFA] transition-colors">Archive</Link>
            <Link href="/about" className="hover:text-[#FAFAFA] transition-colors">About</Link>
            <Link href="/contact" className="hover:text-[#FAFAFA] transition-colors">Contact</Link>
          </div>

          {/* Contact Direct Link */}
          <a
            href="mailto:admin@onewishes.com"
            className="inline-flex items-center gap-2 px-4 py-2 border border-white/15 hover:border-white/50 rounded-full text-xs font-courier text-[#FAFAFA] bg-[#111111] transition-colors shadow-sm"
          >
            <Mail className="w-3.5 h-3.5 text-[#A3A3A3]" />
            <span>admin@onewishes.com</span>
          </a>
        </div>

        {/* Sub-footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-8 border-t border-white/15 text-xs text-[#737373]">
          <div className="font-courier text-[11px]">
            © {new Date().getFullYear()} onewishes.com • Only 3 Golden Wishes in a lifetime. Choose who matters.
          </div>

          <div className="flex items-center gap-6 text-xs">
            <Link href="/privacy" className="hover:text-[#FAFAFA] transition-colors">Privacy Policy</Link>
            <span className="text-white/20">•</span>
            <Link href="/terms" className="hover:text-[#FAFAFA] transition-colors">Terms of Service</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
