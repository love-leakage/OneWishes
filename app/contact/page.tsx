'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Mail, Check, Copy, Send, ArrowLeft, ShieldCheck, Calendar } from 'lucide-react';
import { sounds } from '@/lib/sounds';

export default function ContactPage() {
  const [copied, setCopied] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: 'General Inquiry',
    message: '',
  });

  const email = 'welcome@onewishes.com';

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(email);
    setCopied(true);
    sounds.playChime();
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sounds.playSeal();
    const mailtoUrl = `mailto:${email}?subject=${encodeURIComponent(
      `[${formData.subject}] from ${formData.name}`
    )}&body=${encodeURIComponent(
      `From: ${formData.name} (${formData.email})\n\n${formData.message}`
    )}`;
    window.location.href = mailtoUrl;
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
      
      {/* Header */}
      <div className="space-y-3 text-center">
        <Link href="/" className="inline-flex items-center gap-2 text-xs font-medium text-[#6B655D] hover:text-[#181614] transition-colors mb-2">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Atelier</span>
        </Link>
        <span className="font-courier text-[10px] uppercase tracking-[0.25em] text-[#B5892E] font-bold block">
          CORRESPONDENCE
        </span>
        <h1 className="font-serif text-4xl sm:text-5xl text-[#181614]">
          Contact OneWishes
        </h1>
        <p className="text-sm text-[#6B655D] max-w-lg mx-auto">
          Direct human correspondence with the OneWishes archive team.
        </p>
      </div>

      {/* Primary Contact Card */}
      <div className="atelier-card rounded-2xl p-6 sm:p-10 space-y-8">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6 border-b border-[#E4DDD0] pb-6">
          <div className="space-y-1 text-center sm:text-left">
            <span className="text-[10px] font-courier uppercase tracking-[0.2em] text-[#B5892E] font-bold block">
              DIRECT EMAIL
            </span>
            <div className="font-serif text-2xl sm:text-3xl text-[#181614] break-all">
              {email}
            </div>
            <p className="text-xs text-[#6B655D]">
              We respond to every message within 24 hours.
            </p>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              onClick={handleCopyEmail}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-2.5 border border-[#E4DDD0] hover:border-[#B5892E] bg-[#FBF9F5] text-xs font-medium text-[#181614] transition-all rounded-full"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#B5892E]" /> : <Copy className="w-3.5 h-3.5 text-[#6B655D]" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <a
              href={`mailto:${email}`}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#181614] hover:bg-[#2B2824] text-[#FBF9F5] text-xs font-medium transition-all rounded-full shadow-sm"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Email Us</span>
            </a>
          </div>
        </div>

        {/* Channels Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="space-y-1">
            <div className="text-xs font-medium text-[#181614] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#B5892E]" />
              <span>Account & Credits</span>
            </div>
            <p className="text-xs text-[#6B655D] leading-relaxed">
              Help with lifetime Golden Wish credits and @username folios.
            </p>
          </div>

          <div className="space-y-1">
            <div className="text-xs font-medium text-[#181614] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#B5892E]" />
              <span>Date Monuments</span>
            </div>
            <p className="text-xs text-[#6B655D] leading-relaxed">
              Questions regarding worldwide OneWish date reservations.
            </p>
          </div>

          <div className="space-y-1">
            <div className="text-xs font-medium text-[#181614] flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#B5892E]" />
              <span>Press & Inquiries</span>
            </div>
            <p className="text-xs text-[#6B655D] leading-relaxed">
              Editorial features, partnerships, and archival requests.
            </p>
          </div>
        </div>
      </div>

      {/* Message Form */}
      <div className="atelier-card rounded-2xl p-7 sm:p-10 space-y-6">
        <div className="space-y-1 border-b border-[#E4DDD0] pb-4">
          <span className="text-[10px] font-courier text-[#B5892E] uppercase tracking-[0.22em] font-bold">
            SEND A NOTE
          </span>
          <h2 className="font-serif text-2xl sm:text-3xl text-[#181614]">
            Direct Inquiry Form
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[#181614] font-medium block">Your Name</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Jane Doe"
                className="w-full px-3.5 py-2.5 bg-[#FBF9F5] border border-[#E4DDD0] rounded-lg text-sm text-[#181614] focus:outline-none focus:border-[#B5892E]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[#181614] font-medium block">Email Address</label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 bg-[#FBF9F5] border border-[#E4DDD0] rounded-lg text-sm text-[#181614] focus:outline-none focus:border-[#B5892E]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[#181614] font-medium block">Subject</label>
            <input
              type="text"
              required
              value={formData.subject}
              onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
              placeholder="How can we help?"
              className="w-full px-3.5 py-2.5 bg-[#FBF9F5] border border-[#E4DDD0] rounded-lg text-sm text-[#181614] focus:outline-none focus:border-[#B5892E]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[#181614] font-medium block">Message</label>
            <textarea
              required
              rows={5}
              value={formData.message}
              onChange={(e) => setFormData({ ...formData, message: e.target.value })}
              placeholder="Write your message..."
              className="w-full px-3.5 py-2.5 bg-[#FBF9F5] border border-[#E4DDD0] rounded-lg text-sm text-[#181614] focus:outline-none focus:border-[#B5892E]"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3.5 bg-[#181614] hover:bg-[#2B2824] text-[#FBF9F5] font-medium text-xs tracking-wide transition-all shadow-sm rounded-full flex items-center justify-center gap-2"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send Message</span>
          </button>
        </form>
      </div>
    </div>
  );
}
