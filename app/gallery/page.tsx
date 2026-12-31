'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { motion } from 'framer-motion';
import { Search, RefreshCw, AlertCircle, ArrowRight } from 'lucide-react';
import { JarLoader } from '@/components/JarLoader';
import { WishLikeButton } from '@/components/WishLikeButton';
import { AdminDeleteWishButton } from '@/components/AdminDeleteWishButton';
import { ImageParticleDispersion } from '@/components/ImageParticleDispersion';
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
  created_at: string;
  unlock_at?: string | null;
  privacy?: string;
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

export default function GalleryPage() {
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('all');
  const [visibleCount, setVisibleCount] = useState(12);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const loadGallery = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setIsRefreshing(true);
      sounds.playTypewriterStrike();
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000);

    try {
      setLoadError(null);
      let fetchedWishes: Wish[] | null = null;

      try {
        const res = await fetch('/api/gallery', {
          signal: controller.signal,
          headers: { 'Cache-Control': isManualRefresh ? 'no-cache' : 'default' },
        });

        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json?.wishes)) {
            fetchedWishes = json.wishes;
          }
        }
      } catch (apiErr) {
        console.warn('API /api/gallery fallback to Supabase:', apiErr);
      }

      if (!fetchedWishes) {
        const nowIso = new Date().toISOString();
        const { data, error } = await supabase
          .from('wishes')
          .select('id, sender_username, tier, from_name, to_name, to_username, message, media_url, media_type, privacy, slug, likes_count, created_at, unlock_at')
          .eq('privacy', 'public')
          .or(`unlock_at.is.null,unlock_at.lte.${nowIso}`)
          .order('created_at', { ascending: false })
          .limit(120);

        if (error) throw error;
        if (data) {
          fetchedWishes = data as Wish[];
        }
      }

      if (fetchedWishes) {
        setWishes(fetchedWishes);
        try {
          sessionStorage.setItem('onewishes_gallery_cache', JSON.stringify(fetchedWishes));
        } catch (e) {}
      }
    } catch (err: any) {
      console.error('Gallery fetch error:', err);
      try {
        const cached = sessionStorage.getItem('onewishes_gallery_cache');
        if (cached) {
          setWishes(JSON.parse(cached));
        } else {
          setLoadError(err.name === 'AbortError' ? 'Connection to archive timed out.' : err.message);
        }
      } catch (e) {
        setLoadError(err.message || 'Unable to load archive.');
      }
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    try {
      const cached = sessionStorage.getItem('onewishes_gallery_cache');
      if (cached) {
        setWishes(JSON.parse(cached));
        setLoading(false);
      }
    } catch (e) {}

    loadGallery();
  }, [loadGallery]);

  const filteredWishes = wishes.filter((w) => {
    const isPublic = !w.privacy || w.privacy === 'public';
    const isUnlocked = !w.unlock_at || Date.parse(w.unlock_at) <= Date.now();
    if (!isPublic || !isUnlocked) return false;

    const matchesTier = tierFilter === 'all' || w.tier === tierFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      q === '' ||
      w.to_name?.toLowerCase().includes(q) ||
      w.from_name?.toLowerCase().includes(q) ||
      w.sender_username?.toLowerCase().includes(q) ||
      w.message?.toLowerCase().includes(q);
    return matchesTier && matchesSearch;
  });

  const visibleWishes = filteredWishes.slice(0, visibleCount);
  const hasMore = visibleCount < filteredWishes.length;

  useEffect(() => {
    setVisibleCount(12);
  }, [search, tierFilter]);

  useEffect(() => {
    if (!hasMore || !loadMoreRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => prev + 12);
        }
      },
      { rootMargin: '200px' }
    );
    observer.observe(loadMoreRef.current);
    return () => observer.disconnect();
  }, [hasMore]);

  return (
    <div className="min-h-screen bg-[#111111] text-[#FAFAFA] px-4 sm:px-6 lg:px-8 py-14 max-w-7xl mx-auto space-y-10">
      
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#2A2A2A] pb-8">
        <div className="space-y-2 max-w-2xl">
          <span className="font-courier text-[11px] font-bold uppercase tracking-[0.22em] text-[#D4D4D4] block">
            WISH GARDEN
          </span>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#FAFAFA]">
            The Wish Garden
          </h1>
          <p className="text-sm text-[#A3A3A3]">
            Only public, unlocked wishes appear here — search by name or message.
          </p>
        </div>

        <Link
          href="/#inscription-studio"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FAFAFA] hover:bg-[#E5E5E5] text-[#050505] text-xs font-medium transition-colors shrink-0 self-start md:self-auto"
        >
          <span>Write a Wish</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative w-full md:w-96">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-[#737373]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search recipients, authors, or words..."
            className="w-full pl-10 pr-4 py-2.5 bg-[#161616] border border-[#2A2A2A] rounded-full text-xs text-[#FAFAFA] placeholder-[#9B948B] focus:outline-none focus:border-[#B5892E] shadow-sm"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto justify-between md:justify-end">
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: 'all', label: 'All Keepsakes' },
              { id: 'golden', label: 'Golden Wishes' },
              { id: 'onewish', label: 'OneWish Monuments' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  sounds.playTypewriterStrike();
                  setTierFilter(t.id);
                }}
                className={`px-4 py-2 rounded-full text-xs font-medium transition-all ${
                  tierFilter === t.id
                    ? 'bg-[#FAFAFA] text-[#050505] shadow-sm'
                    : 'bg-[#161616] border border-[#2A2A2A] text-[#A3A3A3] hover:text-[#FAFAFA] hover:border-white/50'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => loadGallery(true)}
            disabled={isRefreshing}
            title="Refresh Archive"
            className="p-2.5 rounded-full bg-[#161616] border border-[#2A2A2A] text-[#A3A3A3] hover:text-[#FAFAFA] hover:border-white/50 disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#D4D4D4]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Grid Content */}
      {loading ? (
        <div className="py-24 flex items-center justify-center">
          <JarLoader text="ARCHIVE" subtext="Loading public keepsakes..." size="lg" />
        </div>
      ) : loadError && wishes.length === 0 ? (
        <div className="py-20 text-center space-y-4 max-w-md mx-auto atelier-card rounded-2xl p-8">
          <AlertCircle className="w-8 h-8 text-[#8C2323] mx-auto" />
          <h3 className="font-serif text-xl text-[#FAFAFA]">Unable to Load Archive</h3>
          <p className="text-xs text-[#A3A3A3]">{loadError}</p>
          <button
            onClick={() => loadGallery(true)}
            className="px-6 py-2.5 rounded-full bg-[#FAFAFA] text-[#050505] text-xs font-medium"
          >
            Try Again
          </button>
        </div>
      ) : filteredWishes.length === 0 ? (
        <div className="text-center py-20 text-sm text-[#A3A3A3] atelier-linen rounded-2xl p-12">
          No wishes match your search. Be the first to write one!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleWishes.map((w, idx) => {
            const wishHref = w.slug
              ? `/w/${w.slug}`
              : (w.tier === 'onewish'
                ? (w.created_at ? `/${w.created_at.split('T')[0]}` : '/onewish')
                : `/goldenwish/${w.to_username || w.slug}/1`);

            const mediaPreview = extractFirstMedia(w.media_url);

            return (
              <motion.div
                key={w.id}
                initial={{ opacity: 0, scale: 0.96, y: 10, filter: 'blur(6px)' }}
                animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ duration: 0.55, delay: Math.min(idx * 0.06, 0.4), ease: [0.22, 1, 0.36, 1] }}
                className="atelier-card rounded-2xl p-6 flex flex-col justify-between hover:border-white/50 transition-all group min-h-[280px]"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-[#2A2A2A] pb-3">
                    <span className="font-courier text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full atelier-gold-badge">
                      {w.tier === 'onewish' ? 'OneWish' : 'Golden Wish'}
                    </span>
                    <span className="font-courier text-[10px] text-[#737373]">
                      {new Date(w.created_at).toLocaleDateString()}
                    </span>
                  </div>

                  {mediaPreview && (
                    <Link href={wishHref} className="block rounded-xl overflow-hidden border border-[#2A2A2A] bg-[#161616] h-44">
                      {mediaPreview.match(/\.(mp4|webm|mov|ogg)$/i) || w.media_type === 'video' ? (
                        <video src={mediaPreview} muted loop autoPlay playsInline className="w-full h-full object-cover" />
                      ) : (
                        <ImageParticleDispersion
                          src={mediaPreview}
                          alt={w.to_name || 'Wish photograph'}
                          className="w-full h-full"
                          imgClassName="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                          interactive={false}
                          autoAssemble={true}
                          loading="lazy"
                        />
                      )}
                    </Link>
                  )}

                  <Link href={wishHref} className="block space-y-2">
                    <div className="text-xs font-medium text-[#A3A3A3]">
                      For <span className="text-[#FAFAFA]">{w.to_name}</span>
                    </div>
                    <p className="font-serif italic text-lg text-[#FAFAFA] leading-relaxed line-clamp-4 group-hover:text-[#D4D4D4] transition-colors">
                      “{w.message}”
                    </p>
                  </Link>
                </div>

                <div className="pt-4 mt-5 border-t border-[#2A2A2A] flex items-center justify-between text-xs text-[#A3A3A3]">
                  <span className="truncate max-w-[140px]">
                    By <strong className="text-[#FAFAFA] font-medium">{w.from_name || `@${w.sender_username}`}</strong>
                  </span>
                  <div className="flex items-center gap-3 shrink-0">
                    <AdminDeleteWishButton
                      wishId={w.id}
                      mediaUrl={w.media_url}
                      compact
                      onDeleted={(deletedId) =>
                        setWishes((prev) => prev.filter((item) => item.id !== deletedId))
                      }
                    />
                    <WishLikeButton wishId={w.id} initialLikes={w.likes_count} />
                    <Link
                      href={wishHref}
                      className="text-[#FAFAFA] hover:text-[#D4D4D4] font-medium inline-flex items-center gap-1 transition-colors"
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

      {hasMore && (
        <div ref={loadMoreRef} className="pt-4 flex justify-center">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + 12)}
            className="px-6 py-2.5 rounded-full bg-[#161616] border border-[#2A2A2A] hover:border-white/50 text-xs font-medium text-[#FAFAFA] transition-colors"
          >
            Load More Wishes ({filteredWishes.length - visibleCount} remaining)
          </button>
        </div>
      )}
    </div>
  );
}
