'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { 
  ArrowRight, X, Upload, Loader2, Sparkles, 
  CheckCircle2, Calendar, Share2, Check, Send, Eye, Lock, Globe
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { WishLikeButton } from '@/components/WishLikeButton';
import { WishMediaGallery } from '@/components/WishMediaGallery';
import { ParticleDispersion } from '@/components/ParticleDispersion';
import { ImageParticleDispersion } from '@/components/ImageParticleDispersion';
import { sounds } from '@/lib/sounds';
import { compressMedia, formatBytes } from '@/lib/compressMedia';

interface MediaPreview {
  id: string;
  file: File;
  previewUrl: string;
  type: 'image' | 'video';
  originalSize: number;
  compressedSize: number;
  r2Url?: string;
  isUploading?: boolean;
  uploadError?: string;
}

function extractFirstMedia(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed[0]?.url || null;
      }
    } catch (e) {
      return null;
    }
  }
  return trimmed.startsWith('http') ? trimmed : null;
}

export default function HomePage() {
  const [selectedTier, setSelectedTier] = useState<'golden' | 'onewish'>('golden');

  // Form states
  const [toName, setToName] = useState('');
  const [toUsername, setToUsername] = useState('');
  const [message, setMessage] = useState('');
  const [fromName, setFromName] = useState('');
  const [mediaList, setMediaList] = useState<MediaPreview[]>([]);
  const [privacy, setPrivacy] = useState<'public' | 'private'>('public');
  const [copiedSpotlight, setCopiedSpotlight] = useState(false);

  const getLocalDateString = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [bookingDate, setBookingDate] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const queryDate = urlParams.get('date');
      if (queryDate && /^\d{4}-\d{2}-\d{2}$/.test(queryDate)) {
        return queryDate;
      }
    }
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });

  const [dateAvailability, setDateAvailability] = useState<'checking' | 'available' | 'booked' | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Today's Onewish & Recent Public Wishes
  const [todayOnewish, setTodayOnewish] = useState<any>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const today = new Date().toISOString().split('T')[0];
      const cached = sessionStorage.getItem(`onewishes_today_${today}`);
      return cached ? JSON.parse(cached) : null;
    } catch (e) {
      return null;
    }
  });

  const [recentWishes, setRecentWishes] = useState<any[]>([]);

  const [currentUserProfile, setCurrentUserProfile] = useState<any>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const cached = localStorage.getItem('onewishes_cached_profile');
      return cached ? JSON.parse(cached) : null;
    } catch (e) {
      return null;
    }
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const qTier = urlParams.get('tier');
      const qDate = urlParams.get('date');
      const qTo = urlParams.get('to');
      if (qTier === 'onewish' || qDate) {
        setSelectedTier('onewish');
      } else if (qTier === 'golden') {
        setSelectedTier('golden');
      }
      if (qDate && /^\d{4}-\d{2}-\d{2}$/.test(qDate)) {
        setBookingDate(qDate);
      }
      if (qTo) {
        setToUsername(qTo.replace(/^@/, ''));
      }
    }
  }, []);

  // Real-time booking date availability checker
  useEffect(() => {
    if (!bookingDate || selectedTier !== 'onewish') {
      setDateAvailability(null);
      return;
    }
    let active = true;
    setDateAvailability('checking');
    supabase
      .from('onewish_bookings')
      .select('id')
      .eq('booking_date', bookingDate)
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        setDateAvailability(data ? 'booked' : 'available');
      });
    return () => { active = false; };
  }, [bookingDate, selectedTier]);

  useEffect(() => {
    if (currentUserProfile?.username) {
      setFromName((prev) => prev || `@${currentUserProfile.username}`);
    }

    async function loadInitialData() {
      try {
        const today = new Date().toISOString().split('T')[0];
        const [bookingRes, sessionRes, recentRes] = await Promise.all([
          supabase
            .from('onewish_bookings')
            .select('wish_id, wishes (*)')
            .eq('booking_date', today)
            .maybeSingle(),
          supabase.auth.getSession(),
          supabase
            .from('wishes')
            .select('id, sender_username, tier, from_name, to_name, to_username, message, media_url, media_type, slug, likes_count, created_at')
            .eq('privacy', 'public')
            .order('created_at', { ascending: false })
            .limit(3),
        ]);

        if (recentRes.data) {
          setRecentWishes(recentRes.data);
        }

        let loadedWish: any = null;

        if (bookingRes.data?.wish_id) {
          const rawWish = (bookingRes.data as any).wishes;
          loadedWish = Array.isArray(rawWish) ? rawWish[0] : rawWish;
          if (!loadedWish) {
            const { data: directWish } = await supabase
              .from('wishes')
              .select('*')
              .eq('id', bookingRes.data.wish_id)
              .maybeSingle();
            loadedWish = directWish;
          }
        }

        // Fallback to latest public wish if today has no booking
        if (!loadedWish) {
          const { data: latestWish } = await supabase
            .from('wishes')
            .select('*')
            .eq('privacy', 'public')
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          loadedWish = latestWish;
        }

        if (loadedWish) {
          setTodayOnewish(loadedWish);
          try {
            sessionStorage.setItem(`onewishes_today_${today}`, JSON.stringify(loadedWish));
          } catch (e) {}
        }

        if (sessionRes.data?.session?.user) {
          const { data: prof } = await supabase
            .from('profiles')
            .select('username, golden_used')
            .eq('id', sessionRes.data.session.user.id)
            .maybeSingle();
          if (prof?.username) {
            setCurrentUserProfile(prof);
            setFromName((prev) => prev || `@${prof.username}`);
            try {
              localStorage.setItem('onewishes_cached_profile', JSON.stringify(prof));
            } catch (e) {}
          }
        }
      } catch (e) {
        console.error('Home load error:', e);
      }
    }

    loadInitialData();

    const handleProfileUpdate = (e: any) => {
      if (e.detail?.username) {
        setCurrentUserProfile(e.detail);
        setFromName((prev) => prev || `@${e.detail.username}`);
      }
    };
    window.addEventListener('onewishes:profile-updated', handleProfileUpdate);
    return () => window.removeEventListener('onewishes:profile-updated', handleProfileUpdate);
  }, []);

  const scrollToStudio = () => {
    sounds.playChime();
    document.getElementById('inscription-studio')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCopySpotlight = () => {
    if (typeof window === 'undefined') return;
    const url = todayOnewish?.slug
      ? `${window.location.origin}/w/${todayOnewish.slug}`
      : `${window.location.origin}/${getLocalDateString()}`;
    navigator.clipboard.writeText(url);
    sounds.playChime();
    setCopiedSpotlight(true);
    setTimeout(() => setCopiedSpotlight(false), 2200);
  };

  // Ultra-Fast Direct Presigned & Edge Media Upload (Single File Only)
  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset input value so the same file can be re-selected if removed
    e.target.value = '';

    sounds.playTypewriterStrike();

    // Clean up any previous preview URL before replacing
    mediaList.forEach((m) => {
      try {
        URL.revokeObjectURL(m.previewUrl);
      } catch {}
    });

    const isVideo = file.type.startsWith('video');
    const tempId = Math.random().toString(36).substring(7);
    const previewUrl = URL.createObjectURL(file);

    const newPreview: MediaPreview = {
      id: tempId,
      file,
      previewUrl,
      type: isVideo ? 'video' : 'image',
      originalSize: file.size,
      compressedSize: file.size,
      isUploading: true,
    };

    // Strictly enforce only 1 uploaded specimen at a time
    setMediaList([newPreview]);

    {

      try {
        const compressedResult = await compressMedia(file);
        const compSize = compressedResult.compressedSize;

        setMediaList((prev) =>
          prev.map((item) =>
            item.id === tempId ? { ...item, compressedSize: compSize } : item
          )
        );

        let uploadedUrl: string | null = null;

        try {
          const presignRes = await fetch(
            `/api/upload?filename=${encodeURIComponent(file.name)}&type=${encodeURIComponent(compressedResult.file.type || 'image/webp')}`
          );
          if (presignRes.ok) {
            const { uploadUrl, publicUrl } = await presignRes.json();
            const r2Put = await fetch(uploadUrl, {
              method: 'PUT',
              headers: {
                'Content-Type': compressedResult.file.type || 'image/webp',
              },
              body: compressedResult.file,
            });
            if (r2Put.ok) {
              uploadedUrl = publicUrl;
            }
          }
        } catch (presignErr) {
          console.warn('Direct R2 presign upload fallback:', presignErr);
        }

        if (!uploadedUrl) {
          const formData = new FormData();
          formData.append('file', compressedResult.file);

          const res = await fetch('/api/upload', {
            method: 'POST',
            body: formData,
          });

          if (!res.ok) {
            throw new Error('Upload to vault failed');
          }

          const data = await res.json();
          uploadedUrl = data.url;
        }

        setMediaList((prev) =>
          prev.map((item) =>
            item.id === tempId
              ? { ...item, r2Url: uploadedUrl!, isUploading: false }
              : item
          )
        );
      } catch (err: any) {
        setMediaList((prev) =>
          prev.map((item) =>
            item.id === tempId
              ? { ...item, isUploading: false, uploadError: err.message || 'Upload failed' }
              : item
          )
        );
      }
    }
  };

  const removeMedia = (id: string) => {
    sounds.playTypewriterStrike();
    setMediaList((prev) => prev.filter((item) => item.id !== id));
  };

  const handleWishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setStatusMsg('Sealing your wish into the permanent archive...');

    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      setIsSubmitting(false);
      await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.href }});
      return;
    }

    const { data: userProf } = await supabase
      .from('profiles')
      .select('username')
      .eq('id', session.user.id)
      .maybeSingle();

    const senderUsername = userProf?.username || session.user.email?.split('@')[0] || 'user';

    if (selectedTier === 'golden') {
      const { data: claimed, error: rpcErr } = await supabase.rpc('claim_golden_wish');
      if (rpcErr || !claimed) {
        setIsSubmitting(false);
        setStatusMsg('All 3 lifetime Golden Wishes have already been used.');
        return;
      }
    }

    const stillUploading = mediaList.some(m => m.isUploading);
    if (stillUploading) {
      setIsSubmitting(false);
      setStatusMsg('Please wait while your attached media finishes uploading...');
      return;
    }

    const activeMediaItems = mediaList.filter(m => m.r2Url);

    let finalMediaUrl: string | null = null;
    let finalMediaType: 'image' | 'video' | null = null;

    if (activeMediaItems.length === 1) {
      finalMediaUrl = activeMediaItems[0].r2Url!;
      finalMediaType = activeMediaItems[0].type;
    } else if (activeMediaItems.length > 1) {
      finalMediaUrl = JSON.stringify(
        activeMediaItems.map(m => ({ url: m.r2Url, type: m.type }))
      );
      finalMediaType = activeMediaItems.some(m => m.type === 'video') ? 'video' : 'image';
    }

    const slug = Math.random().toString(36).substring(2, 9);
    const cleanToUsername = toUsername ? toUsername.trim().replace(/^@/, '').toLowerCase() : null;

    if (selectedTier === 'golden' && !cleanToUsername && !toName.trim()) {
      setIsSubmitting(false);
      setStatusMsg('Please specify a Recipient Name or Username.');
      return;
    }

    const formattedMessage = message || 'May our hopes outlive the stars and time itself.';

    const wishData = {
      user_id: session.user.id,
      sender_username: senderUsername,
      tier: selectedTier,
      from_name: fromName || `@${senderUsername}`,
      to_name: toName || (cleanToUsername ? '' : 'Esteemed Recipient'),
      to_username: cleanToUsername,
      message: formattedMessage,
      media_url: finalMediaUrl,
      media_type: finalMediaType,
      privacy,
      slug,
    };

    const { data, error } = await supabase.from('wishes').insert([wishData]).select().single();

    if (error) {
      setIsSubmitting(false);
      setStatusMsg('Error archiving wish: ' + error.message);
      return;
    }

    sounds.playSeal();

    if (selectedTier === 'onewish') {
      const dateVal = bookingDate || getLocalDateString();
      const { error: bookErr } = await supabase.from('onewish_bookings').insert({
        booking_date: dateVal,
        user_id: session.user.id,
        wish_id: data.id,
      });

      if (bookErr) {
        setIsSubmitting(false);
        setStatusMsg('Wish created, but date allocation conflict: ' + bookErr.message);
        return;
      }
    }

    window.location.href = `/w/${slug}`;
  };

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const spotlightMediaUrl = extractFirstMedia(todayOnewish?.media_url);
  const goldenRemaining = typeof currentUserProfile?.golden_used === 'number'
    ? Math.max(0, 3 - currentUserProfile.golden_used)
    : 3;

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-[#181614] pb-20">
      
      {/* =====================================================================
          SECTION 1: EDITORIAL MASTHEAD & TODAY'S WORLDWIDE MONUMENT
         ===================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-16 space-y-10">
        
        {/* Top Masthead Bar */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#E4DDD0] pb-8">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F3EFE6] border border-[#E4DDD0] text-[11px] font-courier uppercase tracking-[0.2em] text-[#6B655D]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#B5892E]" />
              <span>Worldwide Monument • {todayFormatted}</span>
            </div>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-normal tracking-tight text-[#181614] leading-[1.08]">
              A wish worth sending, <br className="hidden sm:block" />
              <span className="italic text-[#B5892E]">sealed in scarcity.</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={scrollToStudio}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#181614] hover:bg-[#2B2824] text-[#FBF9F5] text-xs font-medium tracking-wide transition-all shadow-sm"
            >
              <span>Inscribe a Wish</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <Link
              href="/gallery"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white border border-[#E4DDD0] hover:border-[#B5892E] text-[#181614] text-xs font-medium transition-colors"
            >
              <span>Browse Archive</span>
            </Link>
          </div>
        </div>

        {/* Today's Featured Monument Exhibition Plate */}
        <ParticleDispersion intensity="subtle">
          <div className="atelier-card rounded-2xl overflow-hidden">
          <div className={`grid grid-cols-1 ${spotlightMediaUrl ? 'lg:grid-cols-12' : ''}`}>
            
            {/* Left / Main Text Column */}
            <div className={`${spotlightMediaUrl ? 'lg:col-span-7' : ''} p-7 sm:p-10 lg:p-14 flex flex-col justify-between space-y-8`}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4DDD0] pb-5">
                <div className="space-y-1">
                  <span className="font-courier text-[10px] uppercase tracking-[0.22em] text-[#B5892E] font-bold block">
                    {todayOnewish?.tier === 'onewish' ? 'TODAY’S WORLDWIDE ONEWISH' : 'FEATURED ARCHIVAL KEEPSAKE'}
                  </span>
                  <h2 className="font-serif text-2xl sm:text-3xl text-[#181614]">
                    For {todayOnewish?.to_name || 'Someone Extraordinary'}
                    {todayOnewish?.to_username && (
                      <Link href={`/${todayOnewish.to_username}`} className="text-[#6B655D] hover:text-[#B5892E] text-lg ml-2 font-normal transition-colors">
                        @{todayOnewish.to_username}
                      </Link>
                    )}
                  </h2>
                </div>

                <span className="px-3 py-1 rounded-full atelier-gold-badge font-courier text-[10px] font-bold uppercase tracking-widest">
                  ✦ Permanent Record
                </span>
              </div>

              {/* Wish Message */}
              <div className="py-2">
                <p className="font-serif italic text-2xl sm:text-3xl lg:text-4xl text-[#181614] leading-[1.35] font-normal">
                  “{todayOnewish?.message || 'May the rarest words you receive today outlive every fleeting notification.'}”
                </p>
              </div>

              {/* Footer Attribution & Actions */}
              <div className="pt-6 border-t border-[#E4DDD0] flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <span className="font-courier text-[10px] uppercase tracking-widest text-[#9B948B] block">
                    Sealed By
                  </span>
                  {todayOnewish?.sender_username ? (
                    <Link href={`/${todayOnewish.sender_username}`} className="text-sm font-medium text-[#181614] hover:text-[#B5892E] transition-colors">
                      {todayOnewish.from_name || `@${todayOnewish.sender_username}`}
                    </Link>
                  ) : (
                    <span className="text-sm font-medium text-[#181614]">OneWishes Registry</span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  {todayOnewish?.id && (
                    <WishLikeButton wishId={todayOnewish.id} initialLikes={todayOnewish.likes_count} showText />
                  )}

                  <button
                    onClick={handleCopySpotlight}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F3EFE6] hover:bg-[#EAE3D5] text-[#181614] text-xs font-medium transition-colors"
                  >
                    {copiedSpotlight ? <Check className="w-3.5 h-3.5 text-[#B5892E]" /> : <Share2 className="w-3.5 h-3.5 text-[#6B655D]" />}
                    <span>{copiedSpotlight ? 'Copied' : 'Share'}</span>
                  </button>

                  {todayOnewish?.slug && (
                    <Link
                      href={`/w/${todayOnewish.slug}`}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#181614] text-[#FBF9F5] text-xs font-medium hover:bg-[#2B2824] transition-colors"
                    >
                      <span>Inspect</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              </div>
            </div>

            {/* Right Media Specimen Column */}
            {spotlightMediaUrl && (
              <div className="lg:col-span-5 bg-[#F3EFE6] border-t lg:border-t-0 lg:border-l border-[#E4DDD0] p-6 sm:p-8 flex flex-col justify-center">
                <div className="bg-white p-3 rounded-xl border border-[#E4DDD0] shadow-sm overflow-hidden">
                  <WishMediaGallery
                    mediaUrl={todayOnewish.media_url}
                    mediaType={todayOnewish.media_type}
                    maxHeight="max-h-[380px]"
                  />
                </div>
                <div className="mt-3 flex items-center justify-between text-[10px] font-courier uppercase tracking-widest text-[#6B655D]">
                  <span>FIG. 01 — ARCHIVAL MEDIA</span>
                  <span>VERIFIED</span>
                </div>
              </div>
            )}
          </div>
        </div>
        </ParticleDispersion>
      </section>

      {/* =====================================================================
          SECTION 2: THE THREE PILLARS OF ARTIFICIAL SCARCITY
         ===================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 border-t border-b border-[#E4DDD0] py-12">
          <div className="space-y-2.5">
            <span className="font-courier text-[11px] font-bold text-[#B5892E] tracking-widest">
              01 / LIFETIME SCARCITY
            </span>
            <h3 className="font-serif text-xl font-medium text-[#181614]">
              Three Golden Wishes
            </h3>
            <p className="text-sm text-[#6B655D] leading-relaxed">
              Every person receives only three Golden Wishes for their entire lifetime. No top-ups, no subscriptions—pure human weight.
            </p>
          </div>

          <div className="space-y-2.5 md:border-l md:border-[#E4DDD0] md:pl-8">
            <span className="font-courier text-[11px] font-bold text-[#B5892E] tracking-widest">
              02 / GLOBAL EXCLUSIVITY
            </span>
            <h3 className="font-serif text-xl font-medium text-[#181614]">
              One Worldwide Day
            </h3>
            <p className="text-sm text-[#6B655D] leading-relaxed">
              Each calendar date on Earth holds a single OneWish Spotlight slot. Once claimed, that day belongs to your message forever.
            </p>
          </div>

          <div className="space-y-2.5 md:border-l md:border-[#E4DDD0] md:pl-8">
            <span className="font-courier text-[11px] font-bold text-[#B5892E] tracking-widest">
              03 / PERMANENT FOLIO
            </span>
            <h3 className="font-serif text-xl font-medium text-[#181614]">
              Preserved Without Noise
            </h3>
            <p className="text-sm text-[#6B655D] leading-relaxed">
              Zero algorithmic feeds or disappearing stories. Your inscribed words and photographs live at a dedicated permanent address.
            </p>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 3: THE INSCRIPTION ATELIER (2-COLUMN COMPOSER & LIVE PROOF)
         ===================================================================== */}
      <section id="inscription-studio" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div id="create-section" className="sr-only" />
        <div id="darkroom-studio" className="sr-only" />

        <div className="mb-10 max-w-2xl space-y-2">
          <span className="font-courier text-[11px] font-bold uppercase tracking-[0.22em] text-[#B5892E]">
            THE INSCRIPTION ATELIER
          </span>
          <h2 className="font-serif text-3xl sm:text-4xl text-[#181614]">
            Compose & Seal a Permanent Wish
          </h2>
          <p className="text-sm text-[#6B655D]">
            Choose between one of your 3 lifetime Golden Wishes or reserve an exclusive global date.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          
          {/* Left: Form */}
          <form
            onSubmit={handleWishSubmit}
            className="lg:col-span-7 atelier-card rounded-2xl p-6 sm:p-9 space-y-6"
          >
            {/* Tier Selection */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-[#181614] block">
                Select Format
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    sounds.playTypewriterStrike();
                    setSelectedTier('golden');
                  }}
                  className={`p-4 rounded-xl border text-left transition-all ${
                    selectedTier === 'golden'
                      ? 'bg-[#181614] text-[#FBF9F5] border-[#181614] shadow-md'
                      : 'bg-[#FBF9F5] text-[#181614] border-[#E4DDD0] hover:border-[#B5892E]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-serif text-base font-medium">Golden Wish</span>
                    <span className={`font-courier text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      selectedTier === 'golden' ? 'bg-[#B5892E] text-[#181614]' : 'bg-[#F6EFE0] text-[#7D5B16]'
                    }`}>
                      {goldenRemaining}/3 LEFT
                    </span>
                  </div>
                  <p className={`text-xs ${selectedTier === 'golden' ? 'text-[#D6CFC2]' : 'text-[#6B655D]'}`}>
                    1 of your 3 lifetime seals for someone irreplaceable.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sounds.playTypewriterStrike();
                    setSelectedTier('onewish');
                  }}
                  className={`p-4 rounded-xl border text-left transition-all ${
                    selectedTier === 'onewish'
                      ? 'bg-[#181614] text-[#FBF9F5] border-[#181614] shadow-md'
                      : 'bg-[#FBF9F5] text-[#181614] border-[#E4DDD0] hover:border-[#B5892E]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-serif text-base font-medium">OneWish Spotlight</span>
                    <span className={`font-courier text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      selectedTier === 'onewish' ? 'bg-[#B5892E] text-[#181614]' : 'bg-[#F6EFE0] text-[#7D5B16]'
                    }`}>
                      1/DAY GLOBAL
                    </span>
                  </div>
                  <p className={`text-xs ${selectedTier === 'onewish' ? 'text-[#D6CFC2]' : 'text-[#6B655D]'}`}>
                    Own the front page worldwide for one calendar date.
                  </p>
                </button>
              </div>
            </div>

            {/* Date Picker for OneWish */}
            {selectedTier === 'onewish' && (
              <div className="p-4 rounded-xl bg-[#F3EFE6] border border-[#E4DDD0] space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-[#181614] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#B5892E]" />
                    <span>Select Worldwide Date</span>
                  </label>
                  {dateAvailability === 'checking' && (
                    <span className="font-courier text-[10px] text-[#6B655D]">Checking ledger...</span>
                  )}
                  {dateAvailability === 'available' && (
                    <span className="font-courier text-[10px] font-bold text-emerald-700 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Available
                    </span>
                  )}
                  {dateAvailability === 'booked' && (
                    <span className="font-courier text-[10px] font-bold text-[#8C2323]">
                      Already Claimed
                    </span>
                  )}
                </div>
                <input
                  type="date"
                  value={bookingDate}
                  min={getLocalDateString()}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E4DDD0] rounded-lg text-sm font-courier text-[#181614] focus:outline-none focus:border-[#B5892E]"
                />
              </div>
            )}

            {/* Recipient Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#181614] block">
                  Recipient Name
                </label>
                <input
                  type="text"
                  value={toName}
                  onChange={(e) => setToName(e.target.value)}
                  placeholder="e.g. Elena Vance"
                  className="w-full px-3.5 py-2.5 bg-[#FBF9F5] border border-[#E4DDD0] rounded-lg text-sm text-[#181614] placeholder-[#9B948B] focus:outline-none focus:border-[#B5892E] focus:bg-white transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#181614] block">
                  Recipient @Handle <span className="text-[#9B948B] font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={toUsername}
                  onChange={(e) => setToUsername(e.target.value)}
                  placeholder="e.g. @elena"
                  className="w-full px-3.5 py-2.5 bg-[#FBF9F5] border border-[#E4DDD0] rounded-lg text-sm font-courier text-[#181614] placeholder-[#9B948B] focus:outline-none focus:border-[#B5892E] focus:bg-white transition-colors"
                />
              </div>
            </div>

            {/* Message */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#181614] block">
                Your Wish Inscription
              </label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write something worthy of permanence..."
                className="w-full px-4 py-3 bg-[#FBF9F5] border border-[#E4DDD0] rounded-xl font-serif text-base text-[#181614] placeholder-[#9B948B] focus:outline-none focus:border-[#B5892E] focus:bg-white transition-colors resize-none"
              />
            </div>

            {/* From Name & Privacy */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#181614] block">
                  Signed By (From)
                </label>
                <input
                  type="text"
                  value={fromName}
                  onChange={(e) => setFromName(e.target.value)}
                  placeholder="Your name or @handle"
                  className="w-full px-3.5 py-2.5 bg-[#FBF9F5] border border-[#E4DDD0] rounded-lg text-sm text-[#181614] placeholder-[#9B948B] focus:outline-none focus:border-[#B5892E] focus:bg-white transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#181614] block">
                  Archive Visibility
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPrivacy('public')}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                      privacy === 'public'
                        ? 'bg-[#F6EFE0] border-[#B5892E] text-[#7D5B16]'
                        : 'bg-[#FBF9F5] border-[#E4DDD0] text-[#6B655D]'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Public</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrivacy('private')}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                      privacy === 'private'
                        ? 'bg-[#F6EFE0] border-[#B5892E] text-[#7D5B16]'
                        : 'bg-[#FBF9F5] border-[#E4DDD0] text-[#6B655D]'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Private</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Media Attachment (Single File Only) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#181614]">
                  Attach Photo or Video <span className="text-[#9B948B] font-normal">(1 file only)</span>
                </label>
              </div>

              {mediaList.length === 0 ? (
                <label className="flex flex-col items-center justify-center p-5 rounded-xl border border-dashed border-[#D6CFC2] hover:border-[#B5892E] bg-[#FBF9F5] hover:bg-white cursor-pointer transition-colors text-center">
                  <Upload className="w-5 h-5 text-[#B5892E] mb-1.5" />
                  <span className="text-xs font-medium text-[#181614]">Click to upload 1 photo or video</span>
                  <span className="text-[11px] text-[#9B948B] mt-0.5">Automatically optimized for archival permanence</span>
                  <input
                    type="file"
                    accept="image/*,video/*"
                    onChange={handleMediaUpload}
                    className="hidden"
                  />
                </label>
              ) : (
                <div className="space-y-2.5">
                  {mediaList.slice(0, 1).map((m) => (
                    <div key={m.id} className="relative rounded-xl overflow-hidden border border-[#E4DDD0] bg-[#F3EFE6] h-48 group">
                      {m.type === 'video' ? (
                        <video src={m.previewUrl} className="w-full h-full object-cover" controls />
                      ) : (
                        <img src={m.previewUrl} alt="Upload preview" className="w-full h-full object-cover" />
                      )}

                      {m.isUploading && (
                        <div className="absolute inset-0 bg-[#181614]/60 flex flex-col items-center justify-center text-white text-[10px] font-courier">
                          <Loader2 className="w-4 h-4 animate-spin mb-1" />
                          <span>Saving</span>
                        </div>
                      )}

                      {m.uploadError && (
                        <div className="absolute inset-0 bg-[#8C2323]/80 flex items-center justify-center p-2 text-center text-[10px] text-white">
                          {m.uploadError}
                        </div>
                      )}

                      {!m.isUploading && !m.uploadError && (
                        <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-white/90 text-[10px] font-courier text-[#181614] shadow-sm">
                          {formatBytes(m.compressedSize)}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => removeMedia(m.id)}
                        title="Remove file"
                        className="absolute top-2 right-2 w-7 h-7 rounded-full bg-[#181614]/85 text-white flex items-center justify-center hover:bg-[#8C2323] transition-colors shadow-sm"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {statusMsg && (
              <div className="p-3.5 rounded-xl bg-[#F3EFE6] border border-[#E4DDD0] text-xs font-courier text-[#181614]">
                {statusMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting || (selectedTier === 'onewish' && dateAvailability === 'booked')}
              className="w-full py-3.5 rounded-full bg-[#181614] hover:bg-[#2B2824] disabled:opacity-50 text-[#FBF9F5] text-xs font-medium tracking-wide transition-all shadow-md flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Sealing Into Archive...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {selectedTier === 'golden'
                      ? 'Seal Golden Wish Forever'
                      : `Reserve ${bookingDate} Worldwide`}
                  </span>
                </>
              )}
            </button>
          </form>

          {/* Right: Live Paper Proof Preview */}
          <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-24">
            <div className="flex items-center justify-between text-xs text-[#6B655D]">
              <span className="font-courier uppercase tracking-widest text-[10px] flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-[#B5892E]" />
                <span>Live Archival Proof</span>
              </span>
              <span className="font-courier text-[10px]">
                {selectedTier === 'golden' ? 'GOLDEN EDITION' : 'DATE MONUMENT'}
              </span>
            </div>

            <div className="atelier-card rounded-2xl p-6 sm:p-8 space-y-6 relative overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#E4DDD0] pb-4">
                <div>
                  <span className="font-courier text-[9px] uppercase tracking-[0.2em] text-[#B5892E] font-bold block">
                    {selectedTier === 'golden' ? 'GOLDEN WISH FOLIO' : `MONUMENT • ${bookingDate}`}
                  </span>
                  <div className="font-serif text-xl text-[#181614] mt-0.5">
                    For {toName || (toUsername ? `@${toUsername.replace(/^@/, '')}` : 'Esteemed Recipient')}
                  </div>
                </div>
                <div className="w-9 h-9 rounded-full atelier-seal text-white flex items-center justify-center font-serif italic text-sm">
                  ✦
                </div>
              </div>

              {mediaList.length > 0 && (
                <div className="rounded-xl overflow-hidden border border-[#E4DDD0] bg-[#F3EFE6] aspect-[4/3]">
                  {mediaList[0].type === 'video' ? (
                    <video src={mediaList[0].previewUrl} className="w-full h-full object-cover" controls />
                  ) : (
                    <ImageParticleDispersion
                      key={mediaList[0].id}
                      src={mediaList[0].previewUrl}
                      alt="Proof preview"
                      className="w-full h-full"
                      imgClassName="w-full h-full object-cover"
                      interactive={true}
                      autoAssemble={true}
                    />
                  )}
                </div>
              )}

              <p className="font-serif italic text-xl sm:text-2xl text-[#181614] leading-relaxed">
                “{message || 'Your inscribed message will appear here in timeless serif ink.'}”
              </p>

              <div className="pt-4 border-t border-[#E4DDD0] flex items-center justify-between text-xs">
                <span className="text-[#6B655D]">
                  From <strong className="text-[#181614] font-medium">{fromName || '@you'}</strong>
                </span>
                <span className="font-courier text-[10px] uppercase tracking-wider text-[#9B948B]">
                  {privacy === 'public' ? 'Public Archive' : 'Private Link'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 4: RECENT PUBLIC KEEPSAKES
         ===================================================================== */}
      {recentWishes.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-8">
          <div className="flex items-end justify-between border-b border-[#E4DDD0] pb-4">
            <div>
              <span className="font-courier text-[10px] uppercase tracking-[0.22em] text-[#B5892E] font-bold block">
                RECENT INSCRIPTIONS
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl text-[#181614]">
                From the Public Archive
              </h2>
            </div>
            <Link
              href="/gallery"
              className="text-xs font-medium text-[#181614] hover:text-[#B5892E] inline-flex items-center gap-1 transition-colors"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {recentWishes.map((w) => {
              const href = w.slug ? `/w/${w.slug}` : `/${w.created_at?.split('T')[0] || 'gallery'}`;
              const thumb = extractFirstMedia(w.media_url);
              return (
                <Link
                  key={w.id}
                  href={href}
                  className="atelier-card rounded-2xl p-6 flex flex-col justify-between space-y-5 hover:border-[#B5892E] transition-all group"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="font-courier text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full atelier-gold-badge font-bold">
                        {w.tier === 'onewish' ? 'OneWish' : 'Golden'}
                      </span>
                      <span className="font-courier text-[10px] text-[#9B948B]">
                        {new Date(w.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    {thumb && (
                      <div className="rounded-xl overflow-hidden border border-[#E4DDD0] bg-[#F3EFE6] h-40">
                        {thumb.match(/\.(mp4|webm|mov|ogg)$/i) || w.media_type === 'video' ? (
                          <video src={thumb} muted loop autoPlay playsInline className="w-full h-full object-cover" />
                        ) : (
                          <ImageParticleDispersion
                            src={thumb}
                            alt={w.to_name || 'Wish photo'}
                            className="w-full h-full"
                            imgClassName="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                            interactive={false}
                            autoAssemble={true}
                            loading="lazy"
                          />
                        )}
                      </div>
                    )}

                    <p className="font-serif italic text-lg text-[#181614] line-clamp-3 leading-relaxed">
                      “{w.message}”
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#E4DDD0] flex items-center justify-between text-xs text-[#6B655D]">
                    <span className="truncate max-w-[160px]">
                      For <strong className="text-[#181614] font-medium">{w.to_name}</strong>
                    </span>
                    <span className="text-[#B5892E] font-medium group-hover:translate-x-0.5 transition-transform">
                      Read →
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
