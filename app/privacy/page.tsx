import React from 'react';
import Link from 'next/link';

export const metadata = {
  title: 'Privacy Policy — OneWishes',
  description: 'Privacy Policy for OneWishes application.',
};

export default function PrivacyPolicy() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20 space-y-10">
      <div className="space-y-3 border-b border-[#E4DDD0] pb-8">
        <Link href="/" className="text-xs font-medium text-[#B5892E] hover:text-[#181614] transition-colors">
          ← Back to Atelier
        </Link>
        <h1 className="font-serif text-4xl sm:text-5xl text-[#181614]">
          Privacy Policy
        </h1>
        <p className="font-courier text-xs uppercase tracking-widest text-[#9B948B]">
          Last Updated: November 2026
        </p>
      </div>

      <div className="space-y-8 text-sm leading-relaxed text-[#6B655D]">
        <section className="space-y-2.5">
          <h2 className="font-serif text-xl text-[#181614]">
            1. Information We Collect
          </h2>
          <p>
            When you sign in to OneWishes using Google OAuth, we collect basic profile information provided by Google, including your name, email address, and profile picture avatar. We also store the public username and optional Instagram handle you choose during onboarding.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-serif text-xl text-[#181614]">
            2. How We Use Information
          </h2>
          <p>We use your information exclusively to:</p>
          <ul className="list-disc list-inside space-y-1 pl-2">
            <li>Authenticate your account and maintain secure sessions.</li>
            <li>Enforce scarcity rules (1 permanent username per user, lifetime Golden Wish limits).</li>
            <li>Display your created wishes and personalized wish paths.</li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-serif text-xl text-[#181614]">
            3. Data Sharing & Third Parties
          </h2>
          <p>
            We do not sell, rent, or trade your personal data.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-serif text-xl text-[#181614]">
            4. Contact Us
          </h2>
          <p>
            If you have questions regarding your privacy or wish to request data deletion, please contact us at{' '}
            <a href="mailto:admin@onewishes.com" className="text-[#181614] underline hover:text-[#B5892E]">
              admin@onewishes.com
            </a>.
          </p>
        </section>
      </div>
    </div>
  );
}
