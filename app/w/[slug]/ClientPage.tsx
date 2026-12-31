'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Share2, ArrowRight, Check, MessageCircle } from 'lucide-react';
import { JarLoader } from '@/components/JarLoader';
import { WishLikeButton } from '@/components/WishLikeButton';
import { AdminDeleteWishButton } from '@/components/AdminDeleteWishButton';
import { WishMediaGallery } from '@/components/WishMediaGallery';
import { WishGiftReveal } from '@/components/WishGiftReveal';
import { ParticleDispersion } from '@/components/ParticleDispersion';
import { WishUniqueEmblem } from '@/components/WishUniqueEmblem';
import { sounds } from '@/lib/sounds';

interface Wish {
  id: string;
  sender_username: string;
  tier: string;
  from_name: string;
  to_name: string;
  to_username?: string;
  message: string;
  media_url?: string;
  media_type?: string;
  slug: string;
  likes_count: number;
  created_at?: string;
  unlock_at?: string | null;
  voice_url?: string | null;
  voice_waveform?: number[] | null;
}

export default function ViewWishPage() {
  const params = useParams();
  const pathname = usePathname();
  const parts = pathname ? pathname.split('/').filter(Boolean) : [];
  const pathSlug = parts[0] === 'w' && parts[1] ? decodeURIComponent(parts[1]) : '';
  const rawSlug = params?.slug ? decodeURIComponent(String(params.slug)) : '';
  const slug = rawSlug && rawSlug !== '_' ? rawSlug : pathSlug && pathSlug !== '_' ? pathSlug : '';

  const [wish, setWish] = useState<Wish | null>(null);
  const [isTimeLocked, setIsTimeLocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [giftOpened, setGiftOpened] = useState(false);

  const fetchWish = React.useCallback(async () => {
    if (!slug) return;
    try {
      setLoading(true);
      let data: Wish | null = null;
      let lockedFromServer = false;

      // 1. Prefer server-enforced /api/wish (enforces Time Capsule & signs R2 URLs)
      try {
        const apiRes = await fetch(`/api/wish?slug=${encodeURIComponent(slug)}`, { cache: 'no-store' });
        if (apiRes.ok) {
          const payload = await apiRes.json();
          if (payload?.found && payload?.wish) {
            data = payload.wish;
            lockedFromServer = Boolean(payload.locked);
          }
        }
      } catch {
        // Fallback for local next dev without Cloudflare Worker
      }

      if (!data) {
        let { data: rpcData, error } = await supabase
          .rpc('get_wish_by_slug', { target_slug: slug })
          .maybeSingle<Wish>();

        if (error || !rpcData) {
          const fallback = await supabase.from('wishes').select('*').eq('slug', slug).maybeSingle();
          rpcData = fallback.data;
        }
        data = rpcData;
        if (data?.unlock_at && Date.parse(data.unlock_at) > Date.now()) {
          lockedFromServer = true;
          data = { ...data, message: '', media_url: undefined, voice_url: null };
        }
      }

      if (data) {
        if (data.tier === 'onewish') {
          const { data: booking } = await supabase
            .from('onewish_bookings')
            .select('booking_date')
            .eq('wish_id', data.id)
            .maybeSingle();
          const targetDate = booking?.booking_date || data.created_at?.split('T')[0];
          if (targetDate) {
            window.location.replace(`/${targetDate}`);
            return;
          }
        }

        if (data.tier === 'golden') {
          const targetUser = data.to_username || data.slug;
          const { count } = await supabase
            .from('wishes')
            .select('*', { count: 'exact', head: true })
            .or(`to_username.eq.${targetUser},slug.eq.${data.slug}`)
            .eq('tier', 'golden');
          const wishNum = count && count > 0 ? count : 1;
          window.location.replace(`/goldenwish/${targetUser}/${wishNum}`);
          return;
        }

        setIsTimeLocked(lockedFromServer);
        setWish(data);
        sounds.playChime();
        if (!lockedFromServer) {
          supabase.rpc('increment_wish_views', { target_wish_id: data.id });
        }
      }
    } catch (err) {
      console.error('Failed to load wish:', err);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    fetchWish();
  }, [fetchWish]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    sounds.playChime();
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <JarLoader text="ONEWISHES" subtext="Opening wish page..." size="md" />
      </div>
    );
  }

  if (!wish) {
    return (
      <div className="max-w-md mx-auto px-4 py-32 text-center space-y-5">
        <div className="w-12 h-12 mx-auto rounded-full bg-[#161616] border border-[#2A2A2A] flex items-center justify-center text-[#E5C158] font-serif text-lg">
          ✦
        </div>
        <h2 className="font-serif text-3xl text-[#FAFAFA]">Wish Not Found</h2>
        <p className="text-xs text-[#A3A3A3] leading-relaxed">
          This wish link may have been mistyped or no longer exists in the archive.
        </p>
        <Link
          href="/"
          className="inline-block px-7 py-3 bg-gradient-to-r from-[#E5C158] to-[#D4AF37] text-[#050505] text-xs font-semibold rounded-full transition-opacity hover:opacity-95"
        >
          Return Home
        </Link>
      </div>
    );
  }

  const formattedDate = wish.created_at
    ? new Date(wish.created_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    : 'PERMANENT ARCHIVE';
  const hasVideo =
    wish.media_type === 'video' ||
    !!(wish.media_url && wish.media_url.match(/\.(mp4|webm|mov|ogg)/i));
  const shareUrl = typeof window !== 'undefined' ? window.location.href : `https://onewishes.com/w/${wish.slug}`;
  const whatsappText = `A permanent wish for ${wish.to_name} on OneWishes: ${shareUrl}`;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 space-y-10">
      
      <div className="text-center space-y-2">
        <span className="font-courier text-[10px] uppercase tracking-[0.22em] text-[#E5C158] font-bold block">
          PERMANENT WISH • {formattedDate}
        </span>
        <h1 className="font-serif text-3xl sm:text-5xl text-[#FAFAFA]">
          A Wish for {wish.to_name}
        </h1>
      </div>

      <WishGiftReveal
        toName={wish.to_name}
        fromName={wish.from_name || `@${wish.sender_username}`}
        hasVideo={hasVideo}
        isGolden={wish.tier === 'golden'}
        locked={isTimeLocked}
        unlockAt={wish.unlock_at}
        onUnlockComplete={fetchWish}
        onOpen={() => setGiftOpened(true)}
      >
        <ParticleDispersion intensity="subtle" isGolden={wish.tier === 'golden'}>
          <div className="atelier-card rounded-2xl p-7 sm:p-12 md:p-14 space-y-8">
          <div className="flex flex-wrap items-center justify-between border-b border-[#2A2A2A] pb-6 gap-4">
            <div className="space-y-1">
              <span className="font-courier text-[10px] uppercase tracking-[0.2em] text-[#737373] block">
                WISH REF • {wish.id.slice(0, 8).toUpperCase()}
              </span>
              <div className="font-serif text-2xl text-[#FAFAFA]">
                Dedicated to {wish.to_name}
              </div>
            </div>

            <div className="w-10 h-10 rounded-full atelier-seal flex items-center justify-center font-serif italic text-base font-bold shrink-0">
              ✦
            </div>
          </div>

          <div className="py-4">
            <p className="font-serif italic text-2xl sm:text-4xl text-[#FAFAFA] leading-[1.4] text-center font-normal">
              “{wish.message}”
            </p>
          </div>

          {wish.voice_url && (
            <div className="max-w-md mx-auto rounded-xl border border-[#2A2A2A] bg-[#111111] p-3.5 space-y-2">
              <span className="font-courier text-[10px] uppercase tracking-[0.2em] text-[#A3A3A3] block">
                Voice Wing Note
              </span>
              <audio src={wish.voice_url} controls className="w-full h-9" />
            </div>
          )}

          {wish.media_url && (
            <div className="max-w-xl mx-auto">
              <WishMediaGallery
                mediaUrl={wish.media_url}
                mediaType={wish.media_type}
                autoPlayVideo={giftOpened}
              />
            </div>
          )}

          <div className="pt-6 border-t border-[#2A2A2A] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-sm text-[#A3A3A3]">
              Sealed by <strong className="text-[#FAFAFA] font-medium">{wish.from_name || `@${wish.sender_username}`}</strong>
            </div>
            <div className="flex items-center gap-3">
              <AdminDeleteWishButton wishId={wish.id} mediaUrl={wish.media_url} redirectTo="/gallery" />
              <WishLikeButton wishId={wish.id} initialLikes={wish.likes_count} showText />
            </div>
          </div>
          </div>
        </ParticleDispersion>
      </WishGiftReveal>

      <WishUniqueEmblem
        wishId={wish.id}
        slug={wish.slug}
        shareUrl={`/w/${wish.slug}`}
        isGolden={wish.tier === 'golden'}
        voiceWaveform={wish.voice_waveform}
        arAvailable={!isTimeLocked}
        toName={wish.to_name}
        fromName={wish.from_name || `@${wish.sender_username}`}
      />

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <button
          onClick={handleCopyLink}
          className="inline-flex items-center gap-2 px-7 py-3 bg-[#161616] border border-[#2A2A2A] hover:border-[#E5C158] text-[#FAFAFA] text-xs font-medium rounded-full transition-colors w-full sm:w-auto justify-center shadow-sm"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#E5C158]" /> : <Share2 className="w-3.5 h-3.5 text-[#A3A3A3]" />}
          <span>{copied ? 'Link Copied' : 'Copy Link'}</span>
        </button>

        <a
          href={`https://api.whatsapp.com/send?text=${encodeURIComponent(whatsappText)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-7 py-3 bg-[#161616] border border-[#2A2A2A] hover:border-emerald-400 text-[#FAFAFA] text-xs font-medium rounded-full transition-colors w-full sm:w-auto justify-center shadow-sm"
        >
          <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
          <span>Share on WhatsApp</span>
        </a>

        <Link
          href="/#inscription-studio"
          className="inline-flex items-center justify-center gap-2 px-7 py-3 bg-gradient-to-r from-[#E5C158] to-[#D4AF37] hover:opacity-95 text-[#050505] text-xs font-semibold rounded-full transition-all w-full sm:w-auto shadow-sm"
        >
          <span>Write Your Own</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
