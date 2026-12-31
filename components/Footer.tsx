import React from 'react';
import Link from 'next/link';
import { Mail } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-[#E4DDD0] bg-[#F3EFE6] py-16 px-4 sm:px-6 lg:px-8 mt-24">
      <div className="max-w-7xl mx-auto space-y-10">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-8 h-8 rounded-full bg-[#181614] text-[#FBF9F5] flex items-center justify-center font-serif italic text-sm transition-transform group-hover:scale-105">
              ✦
            </div>
            <div>
              <span className="font-serif text-lg font-medium text-[#181614] block leading-none">
                OneWishes
              </span>
              <span className="font-courier text-[10px] uppercase tracking-[0.2em] text-[#6B655D]">
                Permanent Wish Studio
              </span>
            </div>
          </Link>

          {/* Nav Links */}
          <div className="flex flex-wrap items-center gap-6 sm:gap-8 text-xs font-medium text-[#6B655D]">
            <Link href="/" className="hover:text-[#181614] transition-colors">Home</Link>
            <Link href="/goldenwish" className="hover:text-[#181614] transition-colors">Golden Wish</Link>
            <Link href="/onewish" className="hover:text-[#181614] transition-colors">OneWish</Link>
            <Link href="/gallery" className="hover:text-[#181614] transition-colors">Archive</Link>
            <Link href="/about" className="hover:text-[#181614] transition-colors">Manifesto</Link>
            <Link href="/contact" className="hover:text-[#181614] transition-colors">Contact</Link>
          </div>

          {/* Contact Direct Link */}
          <a
            href="mailto:admin@onewishes.com"
            className="inline-flex items-center gap-2 px-4 py-2 border border-[#E4DDD0] hover:border-[#B5892E] rounded-full text-xs font-courier text-[#181614] bg-white transition-colors shadow-sm"
          >
            <Mail className="w-3.5 h-3.5 text-[#B5892E]" />
            <span>admin@onewishes.com</span>
          </a>
        </div>

        {/* Sub-footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-8 border-t border-[#E4DDD0] text-xs text-[#6B655D]">
          <div className="font-courier text-[11px]">
            © {new Date().getFullYear()} onewishes.com • Only 3 Golden Wishes in a lifetime. Choose who matters.
          </div>

          <div className="flex items-center gap-6 text-xs">
            <Link href="/privacy" className="hover:text-[#181614] transition-colors">Privacy Policy</Link>
            <span className="text-[#D6CFC2]">•</span>
            <Link href="/terms" className="hover:text-[#181614] transition-colors">Terms of Service</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
