import React from 'react';
import Link from 'next/link';
import { Mail } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-[#2C244D] bg-[#0A0E1E]/90 py-16 px-4 sm:px-6 lg:px-8 mt-24">
      <div className="max-w-7xl mx-auto space-y-10">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#F4C752] to-[#B5892E] text-[#090D1A] flex items-center justify-center font-serif italic text-sm font-bold transition-transform group-hover:scale-105">
              ✦
            </div>
            <div>
              <span className="font-serif text-lg font-medium text-[#F5F3EE] block leading-none">
                OneWishes
              </span>
              <span className="font-courier text-[10px] uppercase tracking-[0.2em] text-[#F4C752]/80">
                Permanent Wishes
              </span>
            </div>
          </Link>

          {/* Nav Links */}
          <div className="flex flex-wrap items-center gap-6 sm:gap-8 text-xs font-medium text-[#C7C2D6]">
            <Link href="/" className="hover:text-[#F4C752] transition-colors">Home</Link>
            <Link href="/goldenwish" className="hover:text-[#F4C752] transition-colors">Golden Wish</Link>
            <Link href="/onewish" className="hover:text-[#F4C752] transition-colors">OneWish</Link>
            <Link href="/gallery" className="hover:text-[#F4C752] transition-colors">Archive</Link>
            <Link href="/about" className="hover:text-[#F4C752] transition-colors">About</Link>
            <Link href="/contact" className="hover:text-[#F4C752] transition-colors">Contact</Link>
          </div>

          {/* Contact Direct Link */}
          <a
            href="mailto:admin@onewishes.com"
            className="inline-flex items-center gap-2 px-4 py-2 border border-[#2C244D] hover:border-[#F4C752] rounded-full text-xs font-courier text-[#F5F3EE] bg-[#131936] transition-colors shadow-sm"
          >
            <Mail className="w-3.5 h-3.5 text-[#F4C752]" />
            <span>admin@onewishes.com</span>
          </a>
        </div>

        {/* Sub-footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-8 border-t border-[#2C244D] text-xs text-[#9C95B5]">
          <div className="font-courier text-[11px]">
            © {new Date().getFullYear()} onewishes.com • Only 3 Golden Wishes in a lifetime. Choose who matters.
          </div>

          <div className="flex items-center gap-6 text-xs">
            <Link href="/privacy" className="hover:text-[#F4C752] transition-colors">Privacy Policy</Link>
            <span className="text-[#2C244D]">•</span>
            <Link href="/terms" className="hover:text-[#F4C752] transition-colors">Terms of Service</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
