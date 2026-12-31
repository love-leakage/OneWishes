'use client';

import React, { useEffect, useState } from 'react';
import { useParams, usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';
import { Instagram, Share2, Check, MessageCircle, Send, ArrowRight } from 'lucide-react';
import { ButterflyFlightIcon } from '@/components/ButterflyFlightIcon';
import { motion } from 'framer-motion';
import { JarLoader } from '@/components/JarLoader';
import { WishLikeButton } from '@/components/WishLikeButton';
import { AdminDeleteWishButton } from '@/components/AdminDeleteWishButton';
import { WishMediaGallery } from '@/components/WishMediaGallery';
import { ParticleDispersion } from '@/components/ParticleDispersion';
import { sounds } from '@/lib/sounds';

export default function DynamicRootPage() {
  const params = useParams();
  const pathname = usePathname();
  const pathSeg = pathname ? decodeURIComponent(pathname.split('/').filter(Boolean)[0] || '') : '';
  const rawParamId = params?.id ? decodeURIComponent(String(params.id)) : '';
  const id = rawParamId && rawParamId !== '_' ? rawParamId : pathSeg && pathSeg !== '_' ? pathSeg : '';
  const cleanUser = id ? id.toLowerCase().replace(/^@/, '') : '';
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  const isDateParam = dateRegex.test(cleanUser);

  const getCachedProfile = () => {
    if (typeof window === 'undefined' || isDateParam || !cleanUser) return null;
    try {
      const userCached = localStorage.getItem('onewishes_cached_profile');
      if (userCached) {
        const parsed = JSON.parse(userCached);
        if (parsed?.username && parsed.username.toLowerCase() === cleanUser) {
          return parsed;
        }
      }
      const sessionCached = sessionStorage.getItem(`onewishes_prof_${cleanUser}`);
      if (sessionCached) return JSON.parse(sessionCached);
    } catch (e) {}
    return null;
  };

  const getCachedWishes = (key: 'received' | 'sent') => {
    if (typeof window === 'undefined' || isDateParam || !cleanUser) return [];
    try {
      const cached = sessionStorage.getItem(`onewishes_${key}_${cleanUser}`);
      if (cached) return JSON.parse(cached);
    } catch (e) {}
    return [];
  };

  const initialCachedProf = getCachedProfile();
  const initialCachedReceived = getCachedWishes('received');

  const [loading, setLoading] = useState<boolean>(() => !initialCachedProf);
  const [loadingWishes, setLoadingWishes] = useState<boolean>(() => initialCachedReceived.length === 0);
  const [isDate, setIsDate] = useState<boolean>(isDateParam);
  const [profile, setProfile] = useState<any>(initialCachedProf);
  const [onewish, setOnewish] = useState<any>(null);
  const [receivedWishes, setReceivedWishes] = useState<any[]>(() => initialCachedReceived);
  const [sentWishes, setSentWishes] = useState<any[]>(() => getCachedWishes('sent'));
  const [activeTab, setActiveTab] = useState<'received' | 'sent'>('received');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!cleanUser) return;

    async function loadData() {
      if (isDateParam) {
        setIsDate(true);
        const { data: booking } = await supabase
          .from('onewish_bookings')
          .select('wish_id')
          .eq('booking_date', cleanUser)
          .maybeSingle();

        if (booking?.wish_id) {
          const { data: directWish } = await supabase
            .from('wishes')
            .select('*')
            .eq('id', booking.wish_id)
            .maybeSingle();
          setOnewish(directWish || null);
        }
        setLoading(false);
        return;
      }

      setIsDate(false);

      try {
        const [profRes, receivedRes, sentRes] = await Promise.all([
          supabase
            .from('profiles')
            .select('*')
            .ilike('username', cleanUser)
            .maybeSingle(),
          supabase
            .from('wishes')
            .select('*')
            .or(`to_username.ilike.${cleanUser},to_name.ilike.${cleanUser}`)
            .order('created_at', { ascending: false }),
          supabase
            .from('wishes')
            .select('*')
            .ilike('sender_username', cleanUser)
            .order('created_at', { ascending: false }),
        ]);

        if (profRes.data) {
          setProfile(profRes.data);

          try {
            sessionStorage.setItem(`onewishes_prof_${cleanUser}`, JSON.stringify(profRes.data));
            const userCached = localStorage.getItem('onewishes_cached_profile');
            if (userCached) {
              const parsed = JSON.parse(userCached);
              if (parsed?.id === profRes.data.id) {
                localStorage.setItem('onewishes_cached_profile', JSON.stringify(profRes.data));
              }
            }
          } catch (e) {}

          let finalSent = sentRes.data || [];

          if (profRes.data.id) {
            const { data: userSent } = await supabase
              .from('wishes')
              .select('*')
              .eq('user_id', profRes.data.id)
              .order('created_at', { ascending: false });

            if (userSent && userSent.length > 0) {
              const map = new Map();
              finalSent.forEach((w) => map.set(w.id, w));
              userSent.forEach((w) => map.set(w.id, w));
              finalSent = Array.from(map.values()).sort(
                (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
              );
            }
          }

          setReceivedWishes(receivedRes.data || []);
          setSentWishes(finalSent);

          try {
            sessionStorage.setItem(`onewishes_received_${cleanUser}`, JSON.stringify(receivedRes.data || []));
            sessionStorage.setItem(`onewishes_sent_${cleanUser}`, JSON.stringify(finalSent));
          } catch (e) {}
        } else if ((receivedRes.data && receivedRes.data.length > 0) || (sentRes.data && sentRes.data.length > 0)) {
          setProfile({
            username: cleanUser,
            avatar_url: null,
            golden_used: 0,
            isUnclaimed: true,
          });
          setReceivedWishes(receivedRes.data || []);
          setSentWishes(sentRes.data || []);
        }
      } catch (err) {
        console.error('Error fetching profile:', err);
      } finally {
        setLoading(false);
        setLoadingWishes(false);
      }
    }

    loadData();
  }, [cleanUser, isDateParam]);

  const handleShareProfile = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (navigator.share) {
      try {
        await navigator.share({
          title: `@${profile?.username || cleanUser} | OneWishes Folio`,
          text: `Explore @${profile?.username || cleanUser}'s permanent keepsake wishes on OneWishes:`,
          url,
        });
        return;
      } catch (err) {}
    }
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      sounds.playChime();
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (loading && !profile && !onewish) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <JarLoader text="ONEWISHES" subtext="Loading archival folio..." size="md" />
      </div>
    );
  }

  // ==================== DATE SPOTLIGHT VIEW ====================
  if (isDate) {
    const dateObj = new Date(cleanUser + 'T00:00:00');
    const formattedDate = !isNaN(dateObj.getTime())
      ? dateObj.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
      : cleanUser;

    if (!onewish) {
      return (
        <div className="max-w-xl mx-auto px-4 py-28 text-center space-y-6">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#F6EFE0] border border-[#DEC89A] flex items-center justify-center text-[#B5892E] font-serif text-xl">
            ✦
          </div>
          <span className="font-courier text-[10px] uppercase tracking-[0.22em] text-[#B5892E] font-bold block">
            WORLDWIDE DATE OPEN
          </span>
          <h2 className="font-serif text-4xl sm:text-5xl text-[#181614]">
            {formattedDate}
          </h2>
          <p className="text-sm text-[#6B655D] max-w-sm mx-auto leading-relaxed">
            No one has claimed this date worldwide. Be the sole person on Earth to reserve {formattedDate} forever.
          </p>
          <div className="pt-2">
            <Link
              href={`/?date=${id}#inscription-studio`}
              className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#181614] hover:bg-[#2B2824] text-[#FBF9F5] text-xs font-medium rounded-full transition-all shadow-sm"
            >
              <span>Claim {id} Worldwide</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      );
    }

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 space-y-10">
        <div className="text-center space-y-2">
          <span className="font-courier text-[10px] uppercase tracking-[0.22em] text-[#B5892E] font-bold block">
            WORLDWIDE ONEWISH MONUMENT • {formattedDate}
          </span>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#181614]">
            The Sole Inscription
          </h1>
        </div>
        
        <ParticleDispersion intensity="subtle">
          <div className="atelier-card rounded-2xl p-7 sm:p-12 md:p-14 space-y-8">
          <div className="flex flex-wrap items-center justify-between border-b border-[#E4DDD0] pb-6 gap-4">
            <div>
              <span className="font-courier text-[10px] uppercase tracking-[0.2em] text-[#9B948B] block">
                GLOBAL DATE RESERVATION
              </span>
              <Link href={`/${onewish.to_username || ''}`} className="font-serif text-2xl sm:text-3xl text-[#181614] hover:text-[#B5892E] transition-colors">
                For {onewish.to_name} {onewish.to_username ? `(@${onewish.to_username})` : ''}
              </Link>
            </div>
            <div className="w-10 h-10 rounded-full atelier-seal text-white flex items-center justify-center font-serif italic text-base shrink-0">
              ✦
            </div>
          </div>

          <div className="py-4">
            <p className="font-serif italic text-2xl sm:text-4xl text-[#181614] leading-[1.4] text-center font-normal">
              “{onewish.message}”
            </p>
          </div>

          {onewish.media_url && (
            <div className="max-w-xl mx-auto">
              <WishMediaGallery mediaUrl={onewish.media_url} mediaType={onewish.media_type} />
            </div>
          )}

          <div className="pt-6 border-t border-[#E4DDD0] flex flex-col sm:flex-row items-center justify-between gap-4">
            <Link href={`/${onewish.sender_username}`} className="text-sm text-[#6B655D] hover:text-[#181614] transition-colors">
              Sealed by <strong className="text-[#181614] font-medium">@{onewish.sender_username}</strong>
            </Link>
            <div className="flex items-center gap-3">
              <AdminDeleteWishButton wishId={onewish.id} mediaUrl={onewish.media_url} redirectTo="/" />
              <WishLikeButton wishId={onewish.id} initialLikes={onewish.likes_count} showText />
            </div>
          </div>
          </div>
        </ParticleDispersion>
      </div>
    );
  }

  // ==================== USER PROFILE NOT FOUND ====================
  if (!profile) {
    return (
      <div className="max-w-md mx-auto px-4 py-32 text-center space-y-5">
        <div className="w-12 h-12 mx-auto rounded-full bg-[#F3EFE6] border border-[#E4DDD0] flex items-center justify-center text-[#B5892E] font-serif text-lg">
          ✦
        </div>
        <h2 className="font-serif text-3xl text-[#181614]">Folio Not Found</h2>
        <p className="text-xs text-[#6B655D]">The handle @{id} is not registered in OneWishes yet.</p>
        <Link
          href="/"
          className="inline-block px-7 py-3 bg-[#181614] hover:bg-[#2B2824] text-[#FBF9F5] text-xs font-medium rounded-full transition-colors"
        >
          Return to Atelier
        </Link>
      </div>
    );
  }

  // ==================== USER PROFILE VIEW ====================
  const goldenUsed = profile.golden_used || 0;
  const goldenRemaining = Math.max(0, 3 - goldenUsed);
  const activeWishesList = activeTab === 'received' ? receivedWishes : sentWishes;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 space-y-14">
      
      {/* Profile Header */}
      <div className="flex flex-col items-center text-center space-y-5">
        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full border border-[#E4DDD0] p-1 bg-white shadow-sm overflow-hidden">
          {profile.avatar_url ? (
            <img src={profile.avatar_url} alt="Profile" className="w-full h-full object-cover rounded-full" />
          ) : (
            <div className="w-full h-full bg-[#181614] text-[#FBF9F5] flex items-center justify-center font-serif text-4xl uppercase rounded-full">
              {profile.username.charAt(0)}
            </div>
          )}
        </div>
        
        <div className="space-y-1.5">
          <span className="font-courier text-[10px] uppercase tracking-[0.2em] text-[#B5892E] font-bold block">
            {profile.isUnclaimed ? 'UNCLAIMED RECIPIENT FOLIO' : 'VERIFIED CITIZEN FOLIO'}
          </span>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#181614]">
            @{profile.username}
          </h1>
          <p className="text-xs text-[#6B655D]">
            {profile.isUnclaimed ? 'Keepsake wishes preserved for this recipient' : 'Permanent Personal Archive'}
          </p>
        </div>

        {/* Golden Wish Scarcity Meter */}
        <div className="atelier-card rounded-2xl p-5 max-w-md w-full space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#181614] flex items-center gap-1.5">
              <ButterflyFlightIcon size={16} flapSpeed={0.62} />
              <span>Lifetime Golden Wishes</span>
            </span>
            <span className="font-courier text-[11px] font-bold px-2.5 py-0.5 rounded-full atelier-gold-badge">
              {goldenRemaining} / 3 LEFT
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3].map((slot) => {
              const isUsed = slot <= goldenUsed;
              return (
                <div
                  key={slot}
                  className={`py-2 px-2 rounded-xl border text-center transition-all ${
                    isUsed
                      ? 'border-[#E4DDD0] bg-[#F3EFE6] text-[#9B948B]'
                      : 'border-[#DEC89A] bg-[#F6EFE0] text-[#7D5B16]'
                  }`}
                >
                  <div className="font-courier text-[10px] font-bold">Seal {slot}</div>
                  <div className="text-[10px]">{isUsed ? 'Sealed' : 'Available'}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Pills */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          {profile.instagram_handle && (
            <a
              href={`https://instagram.com/${profile.instagram_handle}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-[#E4DDD0] hover:border-[#B5892E] rounded-full text-xs font-medium text-[#181614] transition-colors"
            >
              <Instagram className="w-3.5 h-3.5 text-[#B5892E]" />
              <span>@{profile.instagram_handle}</span>
            </a>
          )}

          <button
            onClick={handleShareProfile}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-[#E4DDD0] hover:border-[#B5892E] rounded-full text-xs font-medium text-[#181614] transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#B5892E]" /> : <Share2 className="w-3.5 h-3.5 text-[#6B655D]" />}
            <span>{copied ? 'Copied' : 'Share Folio'}</span>
          </button>

          <a
            href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`Send a rare, permanent wish to @${profile.username} on OneWishes: ${typeof window !== 'undefined' ? window.location.href : ''}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-[#E4DDD0] hover:border-[#B5892E] rounded-full text-xs font-medium text-[#181614] transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
            <span>WhatsApp</span>
          </a>

          <Link
            href={`/?to=${profile.username}#inscription-studio`}
            className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#181614] hover:bg-[#2B2824] text-[#FBF9F5] rounded-full text-xs font-medium transition-colors shadow-sm"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send Wish</span>
          </Link>
        </div>
      </div>

      {/* Tabs: Received vs Sent */}
      <div className="space-y-8">
        <div className="max-w-sm mx-auto grid grid-cols-2 border-b border-[#E4DDD0]">
          <button
            onClick={() => {
              sounds.playTypewriterStrike();
              setActiveTab('received');
            }}
            className={`pb-3 px-4 text-xs font-medium transition-all relative text-center ${
              activeTab === 'received' ? 'text-[#181614]' : 'text-[#9B948B] hover:text-[#6B655D]'
            }`}
          >
            <span>Received ({receivedWishes.length})</span>
            {activeTab === 'received' && (
              <motion.div
                layoutId="tab-underline"
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#B5892E]"
              />
            )}
          </button>

          <button
            onClick={() => {
              sounds.playTypewriterStrike();
              setActiveTab('sent');
            }}
            className={`pb-3 px-4 text-xs font-medium transition-all relative text-center ${
              activeTab === 'sent' ? 'text-[#181614]' : 'text-[#9B948B] hover:text-[#6B655D]'
            }`}
          >
            <span>Sent ({sentWishes.length})</span>
            {activeTab === 'sent' && (
              <motion.div
                layoutId="tab-underline"
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#B5892E]"
              />
            )}
          </button>
        </div>

        {/* Wishes Grid */}
        {loadingWishes && activeWishesList.length === 0 ? (
          <div className="py-16 flex items-center justify-center">
            <JarLoader text="ONEWISHES" subtext="Loading keepsakes..." size="sm" />
          </div>
        ) : activeWishesList.length === 0 ? (
          <div className="text-center py-16 space-y-4 atelier-linen rounded-2xl p-8">
            <p className="text-sm text-[#6B655D]">
              {activeTab === 'received'
                ? `No wishes received yet for @${profile.username}.`
                : `@${profile.username} hasn’t sent any wishes yet.`}
            </p>
            <Link
              href="/#inscription-studio"
              className="inline-block px-6 py-2.5 bg-[#181614] text-[#FBF9F5] text-xs font-medium rounded-full"
            >
              Inscribe First Wish
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {activeWishesList.map((w, idx) => {
              const wishHref = w.slug
                ? `/w/${w.slug}`
                : (w.tier === 'onewish'
                  ? (w.created_at ? `/${w.created_at.split('T')[0]}` : '/onewish')
                  : `/goldenwish/${w.to_username || profile.username}/1`);

              return (
                <motion.div
                  key={w.id}
                  initial={{ opacity: 0, scale: 0.96, y: 10, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ duration: 0.55, delay: Math.min(idx * 0.08, 0.4), ease: [0.22, 1, 0.36, 1] }}
                  className="atelier-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between group hover:border-[#B5892E] transition-all min-h-[260px]"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-[#E4DDD0] pb-3">
                      <span className="font-courier text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full atelier-gold-badge">
                        {w.tier === 'onewish' ? 'OneWish' : 'Golden Wish'}
                      </span>
                      <span className="font-courier text-[10px] text-[#9B948B]">
                        {new Date(w.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    {w.media_url && (
                      <div className="rounded-xl overflow-hidden border border-[#E4DDD0] bg-[#F3EFE6]">
                        <WishMediaGallery mediaUrl={w.media_url} mediaType={w.media_type} maxHeight="max-h-[200px]" />
                      </div>
                    )}

                    <Link href={wishHref} className="block group-hover:text-[#B5892E] transition-colors">
                      <p className="font-serif italic text-lg text-[#181614] leading-relaxed line-clamp-4">
                        “{w.message}”
                      </p>
                    </Link>
                  </div>

                  <div className="pt-4 mt-5 border-t border-[#E4DDD0] flex items-center justify-between text-xs text-[#6B655D]">
                    <span className="truncate max-w-[160px]">
                      {activeTab === 'received' ? `From @${w.sender_username}` : `To @${w.to_username || w.to_name || 'Recipient'}`}
                    </span>
                    <div className="flex items-center gap-3 shrink-0">
                      <AdminDeleteWishButton
                        wishId={w.id}
                        mediaUrl={w.media_url}
                        compact
                        onDeleted={(deletedId) => {
                          setReceivedWishes((prev) => prev.filter((item) => item.id !== deletedId));
                          setSentWishes((prev) => prev.filter((item) => item.id !== deletedId));
                        }}
                      />
                      <WishLikeButton wishId={w.id} initialLikes={w.likes_count} />
                      <Link
                        href={wishHref}
                        className="text-[#181614] hover:text-[#B5892E] font-medium inline-flex items-center gap-1"
                      >
                        <span>Open</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
