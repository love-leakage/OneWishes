'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowDown, Check, Share2, Sparkles, ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { WishLikeButton } from '@/components/WishLikeButton';
import { AdminDeleteWishButton } from '@/components/AdminDeleteWishButton';
import { JarLoader } from '@/components/JarLoader';
import { sounds } from '@/lib/sounds';

interface ImageButterfly {
  homeX: number;
  homeY: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  flapSpeed: number;
  flapPhase: number;
  heading: number;
  color: string;
  accentColor: string;
  delay: number;
  swayPhase: number;
}

interface AmbientButterfly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  flapSpeed: number;
  flapPhase: number;
  heading: number;
  color: string;
  accentColor: string;
  seed: number;
}

interface HomeWishHeroProps {
  wish: any;
  mediaUrl: string | null;
  isVideo: boolean;
  selectedDate: string;
  selectedDateFormatted: string;
  isToday: boolean;
  isDateBooked: boolean;
  isLoadingDaily: boolean;
  onStepDate: (deltaDays: number) => void;
  onClaimDate: () => void;
  onInscribeClick: () => void;
}

const ATELIER_PALETTE = [
  'rgb(181, 137, 46)',   // Burnished Gold
  'rgb(212, 175, 55)',   // Luminous Gold
  'rgb(222, 200, 154)',  // Warm Champagne
  'rgb(140, 35, 35)',    // Crimson Seal
  'rgb(68, 56, 44)',     // Deep Umber
];

function smootherStep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * c * (c * (c * 6 - 15) + 10);
}

/**
 * Draws a crisp, graceful butterfly with fluttering wings.
 * Used exclusively for both image IN/OUT dispersion and ambient flight.
 */
function drawButterfly(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  flapPhase: number,
  heading: number,
  color: string,
  accentColor: string,
  alpha: number
) {
  if (alpha <= 0.02) return;
  // Asymmetric real butterfly wingbeat (crisp downstroke, graceful open-wing glide)
  const raw = 0.5 + 0.5 * Math.cos(flapPhase);
  const wingOpen = 0.14 + 0.86 * Math.pow(raw, 0.72);
  // Subtle lift-bobbing synchronized with downstroke
  const liftOffset = (1 - raw) * -2.8 * scale;

  ctx.save();
  ctx.translate(x, y + liftOffset);
  ctx.rotate(heading + Math.PI / 2);
  ctx.scale(scale, scale);

  const drawWingSide = (sign: number) => {
    const wx = sign * wingOpen;

    // Forewing (rich photo/amber cell + crisp dark Monarch margin)
    ctx.globalAlpha = alpha * 0.94;
    ctx.fillStyle = color;
    ctx.strokeStyle = '#1D1814';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(0, -1.5);
    ctx.quadraticCurveTo(11 * wx, -13, 15.5 * wx, -7.5);
    ctx.quadraticCurveTo(14 * wx, 0, 0, 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Scalloped Hindwing
    ctx.globalAlpha = alpha * 0.86;
    ctx.fillStyle = accentColor;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.quadraticCurveTo(10 * wx, 2.5, 9 * wx, 9);
    ctx.quadraticCurveTo(4 * wx, 13, 0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  drawWingSide(-1);
  drawWingSide(1);

  // Thorax & Antennae
  ctx.globalAlpha = alpha * 0.96;
  ctx.fillStyle = '#181614';
  ctx.fillRect(-0.85, -4.5, 1.7, 9);
  ctx.strokeStyle = '#181614';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-0.4, -4.5);
  ctx.quadraticCurveTo(-2.5, -8, -4, -9);
  ctx.moveTo(0.4, -4.5);
  ctx.quadraticCurveTo(2.5, -8, 4, -9);
  ctx.stroke();

  ctx.restore();
  ctx.globalAlpha = 1;
}

export function HomeWishHero({
  wish,
  mediaUrl,
  isVideo,
  selectedDate,
  selectedDateFormatted,
  isToday,
  isDateBooked,
  isLoadingDaily,
  onStepDate,
  onClaimDate,
  onInscribeClick,
}: HomeWishHeroProps) {
  const heroRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const imageButterfliesRef = useRef<ImageButterfly[]>([]);
  const ambientButterfliesRef = useRef<AmbientButterfly[]>([]);
  const sampledColorsRef = useRef<string[]>(ATELIER_PALETTE);

  const phaseRef = useRef<'ambient' | 'assembling' | 'dispersing'>('ambient');
  const revealingFiredRef = useRef<boolean>(false);
  const startTimeRef = useRef<number>(0);
  const lastFrameRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 1200, h: 760 });

  const [phase, setPhase] = useState<'ambient' | 'assembling' | 'dispersing'>('ambient');
  const [imgRevealing, setImgRevealing] = useState(true);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [copiedSpotlight, setCopiedSpotlight] = useState(false);

  const getResponsiveConfig = useCallback((w: number) => {
    if (w < 640) {
      return { ambientCount: 8, maxSampleGrid: 11, butterflyScale: 0.76 };
    }
    if (w < 1024) {
      return { ambientCount: 12, maxSampleGrid: 13, butterflyScale: 0.88 };
    }
    return { ambientCount: 16, maxSampleGrid: 15, butterflyScale: 0.98 };
  }, []);

  const spawnAmbientButterflies = useCallback(
    (w: number, h: number, count: number, baseScale: number) => {
      const colors = sampledColorsRef.current.length ? sampledColorsRef.current : ATELIER_PALETTE;
      const list: AmbientButterfly[] = [];
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 26 + Math.random() * 22;
        list.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          scale: baseScale * (0.65 + Math.random() * 0.5),
          flapSpeed: 6.5 + Math.random() * 4.5,
          flapPhase: Math.random() * Math.PI * 2,
          heading: angle,
          color: colors[Math.floor(Math.random() * colors.length)],
          accentColor: 'rgb(212, 175, 55)',
          seed: Math.random() * 100,
        });
      }
      return list;
    },
    []
  );

  // Only-Butterflies Image IN / OUT Animation
  const triggerButterflyImageAnimation = useCallback(
    (mode: 'assembling' | 'dispersing') => {
      const hero = heroRef.current;
      const img = imgRef.current;
      if (!hero || !img || isVideo || !mediaUrl) return;

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) {
        phaseRef.current = 'ambient';
        setImgRevealing(true);
        setPhase('ambient');
        return;
      }

      const heroRect = hero.getBoundingClientRect();
      const imgRect = img.getBoundingClientRect();
      if (heroRect.width < 20 || imgRect.width < 20 || imgRect.height < 20) return;

      const w = heroRect.width;
      const h = heroRect.height;
      const { maxSampleGrid, butterflyScale } = getResponsiveConfig(w);

      // Compute exact rendered image rectangle in hero coordinates
      const natW = img.naturalWidth || imgRect.width;
      const natH = img.naturalHeight || imgRect.height;
      const natRatio = natW / natH;
      const boxW = imgRect.width;
      const boxH = imgRect.height;
      const boxRatio = boxW / boxH;

      let drawW = boxW;
      let drawH = boxH;
      if (natRatio > boxRatio) {
        drawW = boxW;
        drawH = boxW / natRatio;
      } else {
        drawH = boxH;
        drawW = boxH * natRatio;
      }

      const isDesktop = w >= 1024;
      const offsetX = isDesktop
        ? imgRect.left - heroRect.left + (boxW - drawW)
        : imgRect.left - heroRect.left + (boxW - drawW) / 2;
      const offsetY = imgRect.top - heroRect.top + (boxH - drawH) / 2;

      const cols = Math.min(maxSampleGrid, Math.max(12, Math.round(drawW / 24)));
      const rows = Math.min(maxSampleGrid, Math.max(12, Math.round(drawH / 24)));
      const cellW = drawW / cols;
      const cellH = drawH / rows;

      let sampledData: Uint8ClampedArray | null = null;
      try {
        const off = document.createElement('canvas');
        off.width = cols;
        off.height = rows;
        const offCtx = off.getContext('2d', { willReadFrequently: true });
        if (offCtx) {
          offCtx.drawImage(img, 0, 0, cols, rows);
          sampledData = offCtx.getImageData(0, 0, cols, rows).data;
        }
      } catch {
        sampledData = null;
      }

      const butterflies: ImageButterfly[] = [];
      const extractedColors: string[] = [];
      const cx = offsetX + drawW / 2;
      const cy = offsetY + drawH / 2;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const homeX = offsetX + (c + 0.5) * cellW;
          const homeY = offsetY + (r + 0.5) * cellH;

          let colorStr = ATELIER_PALETTE[(r + c) % ATELIER_PALETTE.length];
          if (sampledData) {
            const idx = (r * cols + c) * 4;
            // Only spawn butterflies from the actual cutout silhouette pixels
            if (sampledData[idx + 3] < 24) continue;
            colorStr = `rgb(${sampledData[idx]},${sampledData[idx + 1]},${sampledData[idx + 2]})`;
            if ((r + c) % 5 === 0 && extractedColors.length < 32) {
              extractedColors.push(colorStr);
            }
          }

          // Start/scatter positions across the full desktop or mobile screen
          const edgePick = Math.random();
          let startX = Math.random() * w;
          let startY = Math.random() * h;
          if (edgePick < 0.45) {
            startX = Math.random() < 0.5 ? -30 + Math.random() * (w * 0.22) : w * 0.78 + Math.random() * (w * 0.25);
          }

          const dx = homeX - cx;
          const dy = homeY - cy;
          const outAngle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.1;
          const outSpeed = 65 + Math.random() * 115;

          const inAngle = Math.atan2(homeY - startY, homeX - startX);

          butterflies.push({
            homeX,
            homeY,
            startX: mode === 'assembling' ? startX : homeX,
            startY: mode === 'assembling' ? startY : homeY,
            x: mode === 'assembling' ? startX : homeX,
            y: mode === 'assembling' ? startY : homeY,
            vx: Math.cos(outAngle) * outSpeed,
            vy: Math.sin(outAngle) * outSpeed - 28,
            scale: butterflyScale * (0.65 + Math.random() * 0.55),
            flapSpeed: 8.5 + Math.random() * 5.0,
            flapPhase: Math.random() * Math.PI * 2,
            heading: mode === 'assembling' ? inAngle : outAngle,
            color: colorStr,
            accentColor: 'rgb(212, 175, 55)',
            delay: (c / cols) * 0.25 + Math.random() * 0.22,
            swayPhase: Math.random() * Math.PI * 2,
          });
        }
      }

      if (extractedColors.length > 0) {
        sampledColorsRef.current = [...extractedColors, ...ATELIER_PALETTE];
      }

      imageButterfliesRef.current = butterflies;
      phaseRef.current = mode;
      revealingFiredRef.current = false;
      setImgRevealing(false);
      setPhase(mode);
      startTimeRef.current = performance.now();
    },
    [getResponsiveConfig, isVideo, mediaUrl]
  );

  // Unified 60/120fps Butterfly-Only Canvas Loop
  useEffect(() => {
    const hero = heroRef.current;
    const canvas = canvasRef.current;
    if (!hero || !canvas) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const updateSize = () => {
      const rect = hero.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sizeRef.current = { w, h };

      const { ambientCount, butterflyScale } = getResponsiveConfig(w);
      if (ambientButterfliesRef.current.length === 0) {
        ambientButterfliesRef.current = spawnAmbientButterflies(w, h, ambientCount, butterflyScale);
      }
    };

    updateSize();
    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(hero);

    const ASSEMBLE_MS = 3800;
    const DISPERSE_MS = 3600;
    lastFrameRef.current = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.035, Math.max(0.004, (now - lastFrameRef.current) / 1000));
      lastFrameRef.current = now;

      const { w, h } = sizeRef.current;
      ctx.clearRect(0, 0, w, h);

      const elapsed = now - startTimeRef.current;
      const mode = phaseRef.current;

      // 1. Image-Forming / Image-Dispersing Butterflies (ONLY Butterflies!)
      if (mode === 'assembling' && imageButterfliesRef.current.length > 0) {
        let allArrived = true;
        for (const b of imageButterfliesRef.current) {
          b.flapPhase += b.flapSpeed * dt;
          const t = Math.max(0, Math.min(1, (elapsed - b.delay * 900) / (ASSEMBLE_MS * 0.74)));
          if (t < 1) allArrived = false;

          const ease = smootherStep(t);
          const sway = (1 - ease) * 34 * Math.sin(b.swayPhase + t * Math.PI * 2);
          const prevX = b.x;
          const prevY = b.y;
          b.x = b.startX + (b.homeX - b.startX) * ease + sway;
          b.y = b.startY + (b.homeY - b.startY) * ease;
          if (Math.hypot(b.x - prevX, b.y - prevY) > 0.1) {
            b.heading = Math.atan2(b.y - prevY, b.x - prevX);
          }

          const alpha = t < 0.72 ? Math.min(0.95, t * 2.2) : Math.max(0, (1 - t) / 0.28);
          drawButterfly(ctx, b.x, b.y, b.scale, b.flapPhase, b.heading, b.color, b.accentColor, alpha);
        }

        if (!revealingFiredRef.current && elapsed >= ASSEMBLE_MS * 0.56) {
          revealingFiredRef.current = true;
          setImgRevealing(true);
        }

        if (allArrived || elapsed >= ASSEMBLE_MS + 200) {
          imageButterfliesRef.current = [];
          phaseRef.current = 'ambient';
          setImgRevealing(true);
          setPhase('ambient');
        }
      } else if (mode === 'dispersing' && imageButterfliesRef.current.length > 0) {
        const globalT = elapsed / DISPERSE_MS;
        let anyVisible = false;

        for (const b of imageButterfliesRef.current) {
          b.flapPhase += b.flapSpeed * dt;
          const activeSec = elapsed / 1000 - b.delay * 0.75;
          if (activeSec <= 0) {
            anyVisible = true;
            drawButterfly(ctx, b.homeX, b.homeY, b.scale * 0.85, b.flapPhase, b.heading, b.color, b.accentColor, 0.9);
            continue;
          }

          b.swayPhase += dt * 2.4;
          const prevX = b.x;
          const prevY = b.y;
          b.x += (b.vx + Math.sin(b.swayPhase) * 30) * dt;
          b.y += (b.vy + Math.cos(b.swayPhase * 0.8) * 18) * dt;
          b.vx *= Math.pow(0.9, dt);
          b.vy -= 18 * dt;
          b.heading = Math.atan2(b.y - prevY, b.x - prevX);

          const fade = Math.max(0, 1 - activeSec / 2.65);
          if (fade > 0.02) {
            anyVisible = true;
            drawButterfly(ctx, b.x, b.y, b.scale, b.flapPhase, b.heading, b.color, b.accentColor, fade * 0.95);
          }
        }

        if (!anyVisible || globalT >= 1.02) {
          triggerButterflyImageAnimation('assembling');
        }
      }

      // 2. Ambient Full-Screen Butterflies
      for (const b of ambientButterfliesRef.current) {
        b.flapPhase += b.flapSpeed * dt;
        b.heading += Math.sin(now * 0.0007 + b.seed) * 0.9 * dt + (Math.random() - 0.5) * 1.3 * dt;
        const speed = 32 + 14 * Math.sin(b.flapPhase * 0.4);
        b.vx = Math.cos(b.heading) * speed;
        b.vy = Math.sin(b.heading) * speed - 3;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        if (b.x < -30) b.x = w + 30;
        if (b.x > w + 30) b.x = -30;
        if (b.y < -30) b.y = h + 30;
        if (b.y > h + 30) b.y = -30;

        drawButterfly(ctx, b.x, b.y, b.scale, b.flapPhase, b.heading, b.color, b.accentColor, 0.88);
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);

    return () => {
      resizeObserver.disconnect();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [getResponsiveConfig, spawnAmbientButterflies, triggerButterflyImageAnimation]);

  useEffect(() => {
    setImgLoaded(false);
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0 && !isVideo) {
      setImgLoaded(true);
      requestAnimationFrame(() => triggerButterflyImageAnimation('assembling'));
    }
  }, [mediaUrl, isVideo, triggerButterflyImageAnimation]);

  const handleImageLoad = () => {
    setImgLoaded(true);
    if (!isVideo) {
      requestAnimationFrame(() => triggerButterflyImageAnimation('assembling'));
    }
  };

  const handleDispersePhoto = () => {
    if (!imgLoaded || isVideo) return;
    if (phaseRef.current === 'ambient') {
      sounds.playChime();
      triggerButterflyImageAnimation('dispersing');
    }
  };

  const handleCopySpotlight = () => {
    if (typeof window === 'undefined') return;
    const d = new Date();
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const url = wish?.slug
      ? `${window.location.origin}/w/${wish.slug}`
      : `${window.location.origin}/${dateStr}`;
    navigator.clipboard.writeText(url);
    sounds.playChime();
    setCopiedSpotlight(true);
    setTimeout(() => setCopiedSpotlight(false), 2200);
  };

  return (
    <section
      ref={heroRef}
      className="relative w-full min-h-[calc(100svh-4rem)] flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#FBF9F5] via-[#FAF6EE] to-[#F3EFE6] border-b border-[#E4DDD0]"
    >
      {/* Full-Screen Desktop/Mobile Butterfly-Only Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full z-20"
      />

      {/* Top Floating Bar with Daily Date Navigator */}
      <div className="relative z-30 w-full px-4 sm:px-6 lg:px-10 pt-4 sm:pt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-white/90 backdrop-blur-sm border border-[#E4DDD0] text-[10px] sm:text-[11px] font-courier uppercase tracking-[0.16em] text-[#6B655D] shadow-sm">
          <button
            type="button"
            onClick={() => onStepDate(-1)}
            title="Previous Day"
            className="w-6 h-6 rounded-full hover:bg-[#F3EFE6] flex items-center justify-center text-[#181614] transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          <Link
            href={`/${selectedDate}`}
            className="inline-flex items-center gap-1.5 px-2 py-0.5 hover:text-[#181614] transition-colors"
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isDateBooked ? 'bg-[#B5892E] animate-pulse' : 'bg-emerald-600'}`} />
            <span>
              {isToday ? 'Today' : selectedDate} • {selectedDateFormatted}
            </span>
          </Link>

          <button
            type="button"
            onClick={() => onStepDate(1)}
            title="Next Day"
            className="w-6 h-6 rounded-full hover:bg-[#F3EFE6] flex items-center justify-center text-[#181614] transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          {!isDateBooked && !isLoadingDaily && (
            <button
              onClick={onClaimDate}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#B5892E] hover:bg-[#9A7222] text-white text-xs font-medium transition-all shadow-sm"
            >
              <Calendar className="w-3 h-3" />
              <span>Claim {isToday ? 'Today' : selectedDate}</span>
            </button>
          )}
          <button
            onClick={onInscribeClick}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#181614] hover:bg-[#2B2824] text-[#FBF9F5] text-xs font-medium transition-all shadow-sm"
          >
            <span>Inscribe a Wish</span>
            <ArrowDown className="w-3 h-3" />
          </button>
          <Link
            href="/gallery"
            className="hidden sm:inline-flex items-center px-4 py-1.5 rounded-full bg-white/85 border border-[#E4DDD0] hover:border-[#B5892E] text-[#181614] text-xs font-medium transition-colors"
          >
            Browse Archive
          </Link>
        </div>
      </div>

      {/* Main Full-Screen Stage: Loading / Empty Open Day / Daily Wish Showcase */}
      {isLoadingDaily ? (
        <div className="relative z-10 w-full flex-1 flex items-center justify-center py-20">
          <JarLoader text="ONEWISHES" subtext={`Loading ${selectedDateFormatted}...`} size="md" />
        </div>
      ) : !wish ? (
        <div className="relative z-10 w-full max-w-2xl mx-auto px-4 flex-1 flex flex-col items-center justify-center text-center space-y-6 py-16">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-courier font-bold uppercase tracking-widest">
            <span>✦ {isToday ? 'Today’s Worldwide Slot Is Open' : `Slot Open • ${selectedDate}`}</span>
          </div>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#181614] leading-tight">
            {selectedDateFormatted}
          </h1>
          <p className="text-sm sm:text-base text-[#6B655D] max-w-md leading-relaxed">
            No one has claimed this calendar date worldwide yet. Be the sole voice on Earth to seal a wish on {selectedDateFormatted} forever.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={onClaimDate}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#181614] hover:bg-[#2B2824] text-[#FBF9F5] text-xs font-medium transition-all shadow-md"
            >
              <span>Claim {selectedDate} Spotlight</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onStepDate(-1)}
              className="inline-flex items-center gap-1.5 px-5 py-3.5 rounded-full bg-white border border-[#E4DDD0] hover:border-[#B5892E] text-[#181614] text-xs font-medium transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>View Previous Day</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="relative z-10 w-full flex-1 flex flex-col lg:flex-row items-center justify-between">
        
        {/* Left: Poetic Wish Text Column */}
        <div className={`${mediaUrl ? 'w-full lg:w-[42%] order-2 lg:order-1 px-4 sm:px-6 lg:pl-12 xl:pl-20 py-6 lg:py-10' : 'max-w-3xl mx-auto text-center px-4 py-12'} space-y-5 sm:space-y-6`}>
          <div className="space-y-2">
            <span className="font-courier text-[11px] uppercase tracking-[0.22em] text-[#B5892E] font-bold block">
              {isDateBooked ? `✦ WORLDWIDE ONEWISH • ${selectedDate}` : '✦ ARCHIVAL SPOTLIGHT FALLBACK'}
            </span>
            <h1 className="font-serif text-3xl sm:text-5xl lg:text-[3.5rem] text-[#181614] leading-[1.08] tracking-tight">
              For {wish?.to_name || 'Someone Extraordinary'}
              {wish?.to_username && (
                <Link href={`/${wish.to_username}`} className="block sm:inline text-[#6B655D] hover:text-[#B5892E] text-xl sm:text-2xl sm:ml-2.5 font-normal transition-colors">
                  @{wish.to_username}
                </Link>
              )}
            </h1>
          </div>

          <blockquote className="font-serif italic text-xl sm:text-2xl lg:text-3xl text-[#181614] leading-[1.45] border-l-2 border-[#B5892E]/50 pl-4 sm:pl-6 py-1">
            “{wish?.message || 'May the rarest words you receive today outlive every fleeting notification.'}”
          </blockquote>

          {/* Attribution & Actions */}
          <div className="pt-4 border-t border-[#E4DDD0] flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5 text-left">
              <span className="font-courier text-[10px] uppercase tracking-widest text-[#9B948B] block">
                Sealed By
              </span>
              {wish?.sender_username ? (
                <Link href={`/${wish.sender_username}`} className="text-sm font-medium text-[#181614] hover:text-[#B5892E] transition-colors">
                  {wish.from_name || `@${wish.sender_username}`}
                </Link>
              ) : (
                <span className="text-sm font-medium text-[#181614]">OneWishes Registry</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {wish?.id && (
                <WishLikeButton wishId={wish.id} initialLikes={wish.likes_count} showText />
              )}

              <button
                onClick={handleCopySpotlight}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/90 border border-[#E4DDD0] hover:border-[#B5892E] text-[#181614] text-xs font-medium transition-colors"
              >
                {copiedSpotlight ? <Check className="w-3.5 h-3.5 text-[#B5892E]" /> : <Share2 className="w-3.5 h-3.5 text-[#6B655D]" />}
                <span>{copiedSpotlight ? 'Copied' : 'Share'}</span>
              </button>

              {wish?.slug && (
                <Link
                  href={`/w/${wish.slug}`}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#181614] text-[#FBF9F5] text-xs font-medium hover:bg-[#2B2824] transition-colors"
                >
                  <span>Open Folio</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              )}

              {wish?.id && (
                <AdminDeleteWishButton wishId={wish.id} mediaUrl={wish.media_url} redirectTo="/" />
              )}
            </div>
          </div>
        </div>

        {/* Right: FULL-SIZE Unboxed Cutout Image (Fills Desktop right side & Mobile full hero width/height) */}
        {mediaUrl && (
          <div
            onClick={handleDispersePhoto}
            className={`w-full lg:w-[58%] order-1 lg:order-2 h-[64svh] sm:h-[68svh] lg:h-[calc(100svh-7rem)] relative flex items-center justify-center lg:justify-end ${
              !isVideo ? 'cursor-pointer' : ''
            }`}
          >
            {isVideo ? (
              <video
                src={mediaUrl}
                autoPlay
                loop
                muted
                playsInline
                controls
                className="w-full h-full object-contain drop-shadow-[0_24px_45px_rgba(24,22,20,0.16)]"
              />
            ) : (
              <img
                ref={imgRef}
                src={mediaUrl}
                alt={`Cutout wish subject for ${wish?.to_name || 'Recipient'}`}
                crossOrigin="anonymous"
                onLoad={handleImageLoad}
                onError={(e) => {
                  const target = e.currentTarget;
                  if (target.getAttribute('crossorigin')) {
                    target.removeAttribute('crossorigin');
                    target.src = mediaUrl;
                  }
                }}
                className={`w-full h-full object-contain object-center lg:object-right drop-shadow-[0_26px_48px_rgba(24,22,20,0.18)] transition-opacity duration-700 ${
                  imgRevealing || phase === 'ambient' ? 'opacity-100' : 'opacity-0'
                }`}
              />
            )}

            {!isVideo && imgLoaded && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDispersePhoto();
                }}
                className={`absolute bottom-3 right-3 lg:bottom-5 lg:right-6 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/90 backdrop-blur-md border border-[#E4DDD0] hover:border-[#B5892E] text-[10px] font-courier font-bold uppercase tracking-wider text-[#181614] shadow-sm transition-all z-30 ${
                  phase === 'ambient' ? 'opacity-90 hover:scale-105' : 'opacity-50 pointer-events-none'
                }`}
              >
                <Sparkles className="w-3 h-3 text-[#B5892E]" />
                <span>{phase === 'ambient' ? 'Disperse Butterflies' : 'Animating...'}</span>
              </button>
            )}
          </div>
        )}
        </div>
      )}

      {/* Bottom Scroll Cue */}
      <div className="relative z-10 pb-3 text-center">
        <button
          onClick={onInscribeClick}
          className="inline-flex items-center gap-1.5 text-[11px] font-courier uppercase tracking-[0.2em] text-[#6B655D] hover:text-[#181614] transition-colors"
        >
          <span>Scroll to Inscribe Yours</span>
          <ArrowDown className="w-3 h-3 animate-bounce" />
        </button>
      </div>
    </section>
  );
}
