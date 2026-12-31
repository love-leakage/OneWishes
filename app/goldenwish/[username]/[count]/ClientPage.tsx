'use client';

import React, { useEffect, useState } from 'react';
import { useParams, usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';
import { JarLoader } from '@/components/JarLoader';
import { WishLikeButton } from '@/components/WishLikeButton';
import { AdminDeleteWishButton } from '@/components/AdminDeleteWishButton';
import { WishMediaGallery } from '@/components/WishMediaGallery';
import { WishGiftReveal } from '@/components/WishGiftReveal';
import { ParticleDispersion } from '@/components/ParticleDispersion';
import { WishUniqueEmblem } from '@/components/WishUniqueEmblem';
import { sounds } from '@/lib/sounds';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { ButterflyFlightIcon } from '@/components/ButterflyFlightIcon';

export default function GoldenWishPage() {
  const params = useParams();
  const pathname = usePathname();
  const parts = pathname ? pathname.split('/').filter(Boolean) : [];
  const rawUser = params?.username ? decodeURIComponent(String(params.username)) : '';
  const rawCount = params?.count ? decodeURIComponent(String(params.count)) : '';
  const username =
    rawUser && rawUser !== '_'
      ? rawUser
      : parts[0] === 'goldenwish' && parts[1] && parts[1] !== '_'
        ? decodeURIComponent(parts[1])
        : '';
  const countStr =
    rawCount && rawCount !== '_'
      ? rawCount
      : parts[0] === 'goldenwish' && parts[2] && parts[2] !== '_'
        ? decodeURIComponent(parts[2])
        : '1';
  const countIndex = parseInt(countStr || '1', 10) - 1;

  const [loading, setLoading] = useState(true);
  const [wish, setWish] = useState<any>(null);
  const [isTimeLocked, setIsTimeLocked] = useState(false);
  const [giftOpened, setGiftOpened] = useState(false);

  const loadData = React.useCallback(async () => {
    try {
      setLoading(true);
      const cleanUser = username?.toLowerCase().replace(/^@/, '') || '';
      if (!cleanUser) return;

      let selected: any = null;
      let lockedFromServer = false;

      try {
        const apiRes = await fetch(
          `/api/wish?username=${encodeURIComponent(cleanUser)}&count=${encodeURIComponent(String(countIndex + 1))}`,
          { cache: 'no-store' }
        );
        if (apiRes.ok) {
          const payload = await apiRes.json();
          if (payload?.found && payload?.wish) {
            selected = payload.wish;
            lockedFromServer = Boolean(payload.locked);
          }
        }
      } catch {
        // Fallback for local next dev without Cloudflare Worker
      }

      if (!selected) {
        const { data, error } = await supabase
          .from('wishes')
          .select('*')
          .or(`to_username.ilike.${cleanUser},slug.eq.${cleanUser}`)
          .eq('tier', 'golden')
          .order('created_at', { ascending: true });

        if (error) {
          console.error('Error fetching golden wish:', error);
        }

        if (data && data.length > 0) {
          selected = data[countIndex] || data[0];
          if (selected?.unlock_at && Date.parse(selected.unlock_at) > Date.now()) {
            lockedFromServer = true;
            selected = { ...selected, message: '', media_url: undefined, voice_url: null };
          }
        }
      }

      if (selected) {
        setIsTimeLocked(lockedFromServer);
        setWish(selected);
        sounds.playChime();
      }
    } catch (err) {
      console.error('Failed to load golden wish:', err);
    } finally {
      setLoading(false);
    }
  }, [username, countIndex]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <JarLoader text="GOLDEN WISH" subtext={`Opening Golden Wish for @${username}...`} size="md" />
      </div>
    );
  }

  if (!wish) {
    return (
      <div className="py-32 text-center space-y-5 max-w-md mx-auto px-4">
        <div className="w-12 h-12 mx-auto rounded-full bg-[#161616] border border-[#2A2A2A] flex items-center justify-center text-[#E5C158] font-serif text-lg">
          ✦
        </div>
        <h1 className="font-serif text-3xl text-[#FAFAFA]">No Golden Wish Yet</h1>
        <p className="text-xs text-[#A3A3A3] leading-relaxed">
          @{username} has not yet received this Golden Wish.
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
  const shareUrl =
    typeof window !== 'undefined'
      ? window.location.href
      : `https://onewishes.com/goldenwish/${username}/${countStr}`;
  const whatsappText = `A Golden Wish for ${wish.to_name} on OneWishes: ${shareUrl}`;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 space-y-10">
      
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full atelier-gold-badge text-[10px] font-courier font-bold uppercase tracking-[0.2em]">
          <ButterflyFlightIcon size={15} flapSpeed={0.62} />
          <span>GOLDEN WISH • SEAL {countIndex + 1} OF 3</span>
        </div>
        <h1 className="font-serif text-4xl sm:text-5xl text-[#FAFAFA]">
          The Golden Wish
        </h1>
        <p className="text-xs font-courier uppercase tracking-widest text-[#737373]">
          {formattedDate}
        </p>
      </div>
      
      <WishGiftReveal
        toName={wish.to_name}
        fromName={wish.from_name || `@${wish.sender_username}`}
        hasVideo={hasVideo}
        isGolden={true}
        locked={isTimeLocked}
        unlockAt={wish.unlock_at}
        onUnlockComplete={loadData}
        onOpen={() => setGiftOpened(true)}
      >
        <ParticleDispersion intensity="subtle" isGolden={true}>
          <div className="atelier-card rounded-2xl p-7 sm:p-12 md:p-14 space-y-8">
          <div className="flex flex-wrap items-center justify-between border-b border-[#2A2A2A] pb-6 gap-4">
            <div>
              <span className="font-courier text-[10px] uppercase tracking-[0.2em] text-[#E5C158] font-bold block">
                LIFETIME GOLDEN WISH
              </span>
              <Link href={`/${wish.to_username}`} className="font-serif text-2xl sm:text-3xl text-[#FAFAFA] hover:text-[#E5C158] transition-colors">
                For {wish.to_name} (@{wish.to_username})
              </Link>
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
              <span className="font-courier text-[10px] uppercase tracking-[0.2em] text-[#E5C158] block">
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
            <Link href={`/${wish.sender_username}`} className="text-sm text-[#A3A3A3] hover:text-[#E5C158] transition-colors">
              Sealed by <strong className="text-[#FAFAFA] font-medium">@{wish.sender_username}</strong>
            </Link>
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
        slug={wish.slug || `${username}-${countStr}`}
        shareUrl={`/goldenwish/${username}/${countStr}`}
        isGolden={true}
        voiceWaveform={wish.voice_waveform}
        arAvailable={!isTimeLocked}
        toName={wish.to_name}
        fromName={wish.from_name || `@${wish.sender_username}`}
      />

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <a
          href={`https://api.whatsapp.com/send?text=${encodeURIComponent(whatsappText)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-7 py-3 bg-[#161616] border border-[#2A2A2A] hover:border-emerald-400 text-[#FAFAFA] text-xs font-medium rounded-full transition-colors shadow-sm w-full sm:w-auto"
        >
          <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
          <span>Share on WhatsApp</span>
        </a>

        <Link
          href={`/${wish.to_username}`}
          className="inline-flex items-center justify-center gap-2 px-7 py-3 bg-[#161616] border border-[#2A2A2A] hover:border-[#E5C158] text-[#FAFAFA] text-xs font-medium rounded-full transition-colors shadow-sm w-full sm:w-auto"
        >
          <span>View @{wish.to_username}’s Full Page</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
