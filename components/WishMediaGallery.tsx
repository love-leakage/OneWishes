'use client';

import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Play, Pause, Maximize2, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ImageParticleDispersion } from '@/components/ImageParticleDispersion';

export interface MediaItem {
  url: string;
  type: 'image' | 'video';
}

export function parseWishMedia(mediaUrl?: string | null, mediaType?: string | null): MediaItem[] {
  if (!mediaUrl) return [];

  const trimmed = mediaUrl.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item: any) => ({
          url: typeof item === 'string' ? item : item.url,
          type: (typeof item === 'object' && item.type)
            ? item.type
            : (item.url?.match(/\.(mp4|webm|mov|ogg)$/i) ? 'video' : 'image'),
        }));
      }
    } catch (e) {}
  }

  const isVideo = mediaType === 'video' || !!mediaUrl.match(/\.(mp4|webm|mov|ogg)$/i);
  return [{ url: mediaUrl, type: isVideo ? 'video' : 'image' }];
}

interface WishMediaGalleryProps {
  mediaUrl?: string | null;
  mediaType?: string | null;
  className?: string;
  maxHeight?: string;
  autoPlayInterval?: number;
  autoPlayVideo?: boolean;
}

export function WishMediaGallery({
  mediaUrl,
  mediaType,
  className = '',
  maxHeight = 'max-h-[480px]',
  autoPlayInterval = 5200,
  autoPlayVideo = false,
}: WishMediaGalleryProps) {
  const items = parseWishMedia(mediaUrl, mediaType);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  if (items.length === 0) return null;

  const current = items[activeIndex] || items[0];
  const slideDuration = current?.type === 'video' ? 7000 : autoPlayInterval;

  useEffect(() => {
    if (items.length <= 1 || !isPlaying || isHovered) return;

    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % items.length);
    }, slideDuration);

    return () => clearInterval(timer);
  }, [items.length, isPlaying, isHovered, activeIndex, slideDuration]);

  useEffect(() => {
    if (!autoPlayVideo || current?.type !== 'video' || !videoRef.current) return;
    const vid = videoRef.current;
    vid.currentTime = 0;
    vid.muted = false;
    vid.play().catch(() => {
      vid.muted = true;
      vid.play().catch(() => {});
    });
  }, [autoPlayVideo, current?.type, current?.url]);

  const handlePrev = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    e?.preventDefault();
    setActiveIndex((prev) => (prev > 0 ? prev - 1 : items.length - 1));
  };

  const handleNext = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    e?.preventDefault();
    setActiveIndex((prev) => (prev + 1) % items.length);
  };

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setIsPlaying((prev) => !prev);
  };

  return (
    <>
      <div
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`relative overflow-visible group select-none ${className}`}
      >
        {/* Multi-item Story Progress Bars */}
        {items.length > 1 && (
          <div className="absolute top-3 left-3 right-3 flex items-center gap-1.5 z-30 pointer-events-none">
            {items.map((_, idx) => (
              <div key={idx} className="flex-1 h-1 bg-[#E4DDD0]/80 overflow-hidden rounded-full">
                {idx === activeIndex && isPlaying && !isHovered ? (
                  <motion.div
                    className="h-full bg-[#B5892E]"
                    initial={{ width: '0%' }}
                    animate={{ width: '100%' }}
                    transition={{ duration: slideDuration / 1000, ease: 'linear' }}
                  />
                ) : (
                  <div
                    className={`h-full transition-all ${
                      idx <= activeIndex ? 'bg-[#B5892E] w-full' : 'w-0'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        )}

        {/* Expand Lightbox Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            setLightboxOpen(true);
          }}
          className="absolute top-3 right-3 z-30 p-2 bg-[#FBF9F5]/90 hover:bg-[#181614] backdrop-blur-md border border-[#E4DDD0] hover:border-[#181614] rounded-full text-[#181614] hover:text-[#FBF9F5] transition-all opacity-0 group-hover:opacity-100 shadow-sm"
          title="Open Fullscreen View"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        {/* Media Canvas */}
        <div className={`relative w-full flex items-center justify-center bg-transparent ${maxHeight} overflow-visible min-h-[240px]`}>
          {current.type === 'video' ? (
            <div className="w-full h-full flex items-center justify-center bg-[#181614] rounded-xl overflow-hidden">
              <video
                ref={videoRef}
                src={current.url}
                autoPlay
                loop
                muted
                playsInline
                controls
                onEnded={() => {
                  if (items.length > 1) {
                    setActiveIndex((prev) => (prev + 1) % items.length);
                  }
                }}
                className={`w-full ${maxHeight} object-contain`}
              />
            </div>
          ) : (
            <ImageParticleDispersion
              key={`particle-${current.url}-${activeIndex}`}
              src={current.url}
              alt="Wish keepsake archive"
              className={`w-full ${maxHeight} min-h-[240px]`}
              imgClassName={`w-full ${maxHeight} object-contain drop-shadow-[0_18px_36px_rgba(24,22,20,0.16)]`}
              interactive={true}
              autoAssemble={true}
              loading="eager"
            />
          )}
        </div>

        {/* Multi-media Controls */}
        {items.length > 1 && (
          <>
            <button
              onClick={handlePrev}
              className="absolute left-3 top-1/2 -translate-y-1/2 p-2 bg-[#FBF9F5]/90 hover:bg-[#181614] text-[#181614] hover:text-[#FBF9F5] border border-[#E4DDD0] rounded-full transition-all opacity-0 group-hover:opacity-100 z-30 shadow-sm"
              aria-label="Previous media"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={handleNext}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-[#FBF9F5]/90 hover:bg-[#181614] text-[#181614] hover:text-[#FBF9F5] border border-[#E4DDD0] rounded-full transition-all opacity-0 group-hover:opacity-100 z-30 shadow-sm"
              aria-label="Next media"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="absolute bottom-3 left-3 flex items-center gap-2 z-30">
              <button
                onClick={togglePlay}
                className="p-1.5 bg-[#FBF9F5]/90 backdrop-blur-md border border-[#E4DDD0] rounded-full text-[#181614] hover:border-[#B5892E] transition-colors shadow-sm"
                title={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 fill-current" />}
              </button>
            </div>
          </>
        )}
      </div>

      {/* Fullscreen Lightbox */}
      <AnimatePresence>
        {lightboxOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9999] bg-[#181614]/92 backdrop-blur-xl flex flex-col items-center justify-between p-4 sm:p-8 select-none"
            onClick={() => setLightboxOpen(false)}
          >
            <div className="w-full max-w-5xl flex items-center justify-between z-10" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-[#B5892E]" />
                <span className="font-serif text-base sm:text-lg text-[#FBF9F5]">
                  OneWishes Specimen
                </span>
              </div>

              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                className="p-2 bg-white/10 hover:bg-[#B5892E] text-white rounded-full transition-colors"
                title="Close Lightbox"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative w-full max-w-5xl flex-1 flex items-center justify-center p-2" onClick={(e) => e.stopPropagation()}>
              {current.type === 'video' ? (
                <video
                  src={current.url}
                  autoPlay
                  loop
                  controls
                  className="max-h-[82vh] max-w-full rounded-xl shadow-2xl border border-white/10"
                />
              ) : (
                <ImageParticleDispersion
                  key={`lightbox-${current.url}`}
                  src={current.url}
                  alt="Wish keepsake fullscreen"
                  className="max-h-[82vh] w-full flex items-center justify-center"
                  imgClassName="max-h-[82vh] max-w-full object-contain rounded-xl shadow-2xl"
                  interactive={true}
                  autoAssemble={true}
                  loading="eager"
                />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
