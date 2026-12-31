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
import { sounds } from '@/lib/sounds';

interface Wish {
  id: string;
  sender_username: string;
  tier: string;
  from_name: string;
  to_name: string;
  message: string;
  media_url?: string;
  media_type?: string;
  slug: string;
  likes_count: number;
  created_at?: string;
}

export default function ViewWishPage() {
  const params = useParams();
  const pathname = usePathname();
  const parts = pathname ? pathname.split('/').filter(Boolean) : [];
  const pathSlug = parts[0] === 'w' && parts[1] ? decodeURIComponent(parts[1]) : '';
  const rawSlug = params?.slug ? decodeURIComponent(String(params.slug)) : '';
  const slug = rawSlug && rawSlug !== '_' ? rawSlug : pathSlug && pathSlug !== '_' ? pathSlug : '';

  const [wish, setWish] = useState<Wish | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [giftOpened, setGiftOpened] = useState(false);

  useEffect(() => {
    if (!slug) return;

    async function fetchWish() {
      try {
        setLoading(true);
        const { data, error } = await supabase.from('wishes').select('*').eq('slug', slug).maybeSingle();

        if (error) {
          console.error('Error fetching wish:', error);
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

          setWish(data);
          sounds.playChime();
          supabase.rpc('increment_wish_views', { target_wish_id: data.id });
        }
      } catch (err) {
        console.error('Failed to load wish:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchWish();
  }, [slug]);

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
        <div className="w-12 h-12 mx-auto rounded-full bg-[#F3EFE6] border border-[#E4DDD0] flex items-center justify-center text-[#B5892E] font-serif text-lg">
          ✦
        </div>
        <h2 className="font-serif text-3xl text-[#181614]">Keepsake Not Found</h2>
        <p className="text-xs text-[#6B655D] leading-relaxed">
          This wish link may have been mistyped or no longer exists in the archive.
        </p>
        <Link
          href="/"
          className="inline-block px-7 py-3 bg-[#181614] hover:bg-[#2B2824] text-[#FBF9F5] text-xs font-medium rounded-full transition-colors"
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
        <span className="font-courier text-[10px] uppercase tracking-[0.22em] text-[#B5892E] font-bold block">
          PERMANENT WISH • {formattedDate}
        </span>
        <h1 className="font-serif text-3xl sm:text-5xl text-[#181614]">
          A Wish for {wish.to_name}
        </h1>
      </div>

      <WishGiftReveal
        toName={wish.to_name}
        fromName={wish.from_name || `@${wish.sender_username}`}
        hasVideo={hasVideo}
        onOpen={() => setGiftOpened(true)}
      >
        <ParticleDispersion intensity="subtle">
          <div className="atelier-card rounded-2xl p-7 sm:p-12 md:p-14 space-y-8">
          <div className="flex flex-wrap items-center justify-between border-b border-[#E4DDD0] pb-6 gap-4">
            <div className="space-y-1">
              <span className="font-courier text-[10px] uppercase tracking-[0.2em] text-[#9B948B] block">
                WISH REF • {wish.id.slice(0, 8).toUpperCase()}
              </span>
              <div className="font-serif text-2xl text-[#181614]">
                Dedicated to {wish.to_name}
              </div>
            </div>

            <div className="w-10 h-10 rounded-full atelier-seal text-white flex items-center justify-center font-serif italic text-base shrink-0">
              ✦
            </div>
          </div>

          <div className="py-4">
            <p className="font-serif italic text-2xl sm:text-4xl text-[#181614] leading-[1.4] text-center font-normal">
              “{wish.message}”
            </p>
          </div>

          {wish.media_url && (
            <div className="max-w-xl mx-auto">
              <WishMediaGallery
                mediaUrl={wish.media_url}
                mediaType={wish.media_type}
                autoPlayVideo={giftOpened}
              />
            </div>
          )}

          <div className="pt-6 border-t border-[#E4DDD0] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-sm text-[#6B655D]">
              Sealed by <strong className="text-[#181614] font-medium">{wish.from_name || `@${wish.sender_username}`}</strong>
            </div>
            <div className="flex items-center gap-3">
              <AdminDeleteWishButton wishId={wish.id} mediaUrl={wish.media_url} redirectTo="/gallery" />
              <WishLikeButton wishId={wish.id} initialLikes={wish.likes_count} showText />
            </div>
          </div>
          </div>
        </ParticleDispersion>
      </WishGiftReveal>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <button
          onClick={handleCopyLink}
          className="inline-flex items-center gap-2 px-7 py-3 bg-white border border-[#E4DDD0] hover:border-[#B5892E] text-[#181614] text-xs font-medium rounded-full transition-colors w-full sm:w-auto justify-center shadow-sm"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#B5892E]" /> : <Share2 className="w-3.5 h-3.5 text-[#6B655D]" />}
          <span>{copied ? 'Link Copied' : 'Copy Link'}</span>
        </button>

        <a
          href={`https://api.whatsapp.com/send?text=${encodeURIComponent(whatsappText)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-7 py-3 bg-white border border-[#E4DDD0] hover:border-emerald-600 text-[#181614] text-xs font-medium rounded-full transition-colors w-full sm:w-auto justify-center shadow-sm"
        >
          <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
          <span>Share on WhatsApp</span>
        </a>

        <Link
          href="/#inscription-studio"
          className="inline-flex items-center justify-center gap-2 px-7 py-3 bg-[#181614] hover:bg-[#2B2824] text-[#FBF9F5] text-xs font-medium rounded-full transition-all w-full sm:w-auto shadow-sm"
        >
          <span>Write Your Own</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
