import React from 'react';
import Link from 'next/link';

export const metadata = {
  title: 'Terms of Service — OneWishes',
  description: 'Terms of Service for OneWishes platform.',
};

export default function TermsOfService() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20 space-y-10">
      <div className="space-y-3 border-b border-[#2A2A2A] pb-8">
        <Link href="/" className="text-xs font-medium text-[#D4D4D4] hover:text-[#FAFAFA] transition-colors">
          ← Back to Home
        </Link>
        <h1 className="font-serif text-4xl sm:text-5xl text-[#FAFAFA]">
          Terms of Service
        </h1>
        <p className="font-courier text-xs uppercase tracking-widest text-[#737373]">
          Last Updated: November 2026
        </p>
      </div>

      <div className="space-y-8 text-sm leading-relaxed text-[#A3A3A3]">
        <section className="space-y-2.5">
          <h2 className="font-serif text-xl text-[#FAFAFA]">
            1. Acceptance of Terms
          </h2>
          <p>
            By accessing or using OneWishes (onewishes.com), you agree to be bound by these Terms of Service. If you disagree with any part of these terms, you may not use our service.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-serif text-xl text-[#FAFAFA]">
            2. Scarcity & Platform Rules
          </h2>
          <p>OneWishes operates on intentional digital scarcity:</p>
          <ul className="list-disc list-inside space-y-1 pl-2">
            <li>Each user account is tied to exactly one unique, permanent username.</li>
            <li>Golden Wishes are strictly capped at 3 lifetime wishes per identity.</li>
            <li>OneWish Spotlight wishes are reserved for individual calendar dates.</li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-serif text-xl text-[#FAFAFA]">
            3. User Conduct & Content
          </h2>
          <p>
            You agree not to post abusive, unlawful, or infringing content in wish messages or profiles. OneWishes reserves the right to moderate or remove content that violates community safety standards.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-serif text-xl text-[#FAFAFA]">
            4. Contact
          </h2>
          <p>
            For inquiries regarding these terms, reach out to{' '}
            <a href="mailto:admin@onewishes.com" className="text-[#FAFAFA] underline hover:text-[#D4D4D4]">
              admin@onewishes.com
            </a>.
          </p>
        </section>
      </div>
    </div>
  );
}
