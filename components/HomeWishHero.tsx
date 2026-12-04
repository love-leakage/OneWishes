'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowDown, Check, Share2, Sparkles } from 'lucide-react';
import { WishLikeButton } from '@/components/WishLikeButton';
import { sounds } from '@/lib/sounds';

interface PhotoParticle {
  homeX: number;
  homeY: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  delay: number;
  phase: number;
}

interface ButterflyParticle {
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  vx: number;
  vy: number;
  scale: number;
  flapSpeed: number;
  flapPhase: number;
  heading: number;
  color: string;
  accentColor: string;
  mode: 'deliver' | 'ambient' | 'scatter';
  life: number;
  maxLife: number;
  progress: number;
}

interface TrailSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  color: string;
}

interface HomeWishHeroProps {
  wish: any;
  mediaUrl: string | null;
  isVideo: boolean;
  todayFormatted: string;
  onInscribeClick: () => void;
}

const ATELIER_PALETTE = [
  'rgb(181, 137, 46)',   // Burnished Gold
  'rgb(212, 175, 55)',   // Luminous Gold
  'rgb(222, 200, 154)',  // Warm Champagne
  'rgb(140, 35, 35)',    // Crimson Seal
  'rgb(68, 56, 44)',     // Deep Umber
];

function drawParticleButterfly(
  ctx: CanvasRenderingContext2D,
  b: ButterflyParticle,
  alpha: number
) {
  if (alpha <= 0.02) return;
  const wingOpen = 0.22 + 0.78 * Math.abs(Math.cos(b.flapPhase));
  const s = b.scale;

  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.heading + Math.PI / 2);

  // Subtle golden glow halo around butterfly
  ctx.globalAlpha = alpha * 0.22;
  ctx.fillStyle = b.accentColor;
  ctx.beginPath();
  ctx.arc(0, 0, 13 * s, 0, Math.PI * 2);
  ctx.fill();

  // Left & Right Wings composed of delicate discrete luminous particles
  const foreWingPts: [number, number, number][] = [
    [5, -4, 2.1],
    [9, -7, 2.4],
    [13, -8, 2.0],
    [14, -4, 2.2],
    [11, -1, 1.9],
    [7, -2, 1.7],
    [11, -5, 1.8],
  ];
  const hindWingPts: [number, number, number][] = [
    [4, 2, 1.8],
    [9, 4, 2.1],
    [11, 8, 1.8],
    [7, 9, 1.9],
    [4, 6, 1.6],
  ];

  const drawSide = (sign: number) => {
    for (let i = 0; i < foreWingPts.length; i++) {
      const [px, py, r] = foreWingPts[i];
      ctx.globalAlpha = alpha * (i % 2 === 0 ? 0.92 : 0.72);
      ctx.fillStyle = i % 3 === 0 ? b.accentColor : b.color;
      ctx.beginPath();
      ctx.arc(px * sign * wingOpen * s, py * s, r * s, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < hindWingPts.length; i++) {
      const [px, py, r] = hindWingPts[i];
      ctx.globalAlpha = alpha * 0.8;
      ctx.fillStyle = i % 2 === 0 ? b.color : b.accentColor;
      ctx.beginPath();
      ctx.arc(px * sign * wingOpen * s, py * s, r * s, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawSide(-1);
  drawSide(1);

  // Delicate butterfly body & antennae dots
  ctx.globalAlpha = alpha * 0.95;
  ctx.fillStyle = '#181614';
  ctx.beginPath();
  ctx.arc(0, -3 * s, 1.3 * s, 0, Math.PI * 2);
  ctx.arc(0, 0, 1.5 * s, 0, Math.PI * 2);
  ctx.arc(0, 3.5 * s, 1.1 * s, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.globalAlpha = 1;
}

export function HomeWishHero({
  wish,
  mediaUrl,
  isVideo,
  todayFormatted,
  onInscribeClick,
}: HomeWishHeroProps) {
  const heroRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const photoParticlesRef = useRef<PhotoParticle[]>([]);
  const butterfliesRef = useRef<ButterflyParticle[]>([]);
  const trailsRef = useRef<TrailSpark[]>([]);
  const sampledColorsRef = useRef<string[]>(ATELIER_PALETTE);

  const phaseRef = useRef<'ambient' | 'assembling' | 'dispersing'>('ambient');
  const revealingFiredRef = useRef<boolean>(false);
  const startTimeRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 1200, h: 720 });

  const [phase, setPhase] = useState<'ambient' | 'assembling' | 'dispersing'>('ambient');
  const [imgRevealing, setImgRevealing] = useState(true);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [copiedSpotlight, setCopiedSpotlight] = useState(false);

  const getResponsiveCounts = useCallback((w: number) => {
    if (w < 640) {
      return { butterflies: 10, maxGrid: 30, baseScale: 0.78 };
    }
    if (w < 1024) {
      return { butterflies: 15, maxGrid: 40, baseScale: 0.92 };
    }
    return { butterflies: 22, maxGrid: 48, baseScale: 1.05 };
  }, []);

  const spawnAmbientButterflies = useCallback(
    (w: number, h: number, count: number, baseScale: number) => {
      const colors = sampledColorsRef.current.length ? sampledColorsRef.current : ATELIER_PALETTE;
      const created: ButterflyParticle[] = [];
      for (let i = 0; i < count; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.35 + Math.random() * 0.55;
        created.push({
          x,
          y,
          startX: x,
          startY: y,
          targetX: x,
          targetY: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.12,
          scale: baseScale * (0.7 + Math.random() * 0.6),
          flapSpeed: 0.11 + Math.random() * 0.08,
          flapPhase: Math.random() * Math.PI * 2,
          heading: angle,
          color: colors[Math.floor(Math.random() * colors.length)],
          accentColor: 'rgb(212, 175, 55)',
          mode: 'ambient',
          life: 0,
          maxLife: 999999,
          progress: 0,
        });
      }
      return created;
    },
    []
  );

  // Build full-screen photo particle choreography
  const triggerPhotoChoreography = useCallback(
    (mode: 'assembling' | 'dispersing') => {
      const hero = heroRef.current;
      const img = imgRef.current;
      if (!hero || !img || isVideo || !mediaUrl) return;

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) {
        phaseRef.current = 'ambient';
        setPhase('ambient');
        return;
      }

      const heroRect = hero.getBoundingClientRect();
      const imgRect = img.getBoundingClientRect();
      if (heroRect.width < 20 || imgRect.width < 20 || imgRect.height < 20) return;

      const w = heroRect.width;
      const h = heroRect.height;
      const { butterflies: bCount, maxGrid, baseScale } = getResponsiveCounts(w);

      // Compute exact drawn rectangle of image inside hero coordinates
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

      const offsetX = imgRect.left - heroRect.left + (boxW - drawW) / 2;
      const offsetY = imgRect.top - heroRect.top + (boxH - drawH) / 2;

      const cols = Math.min(maxGrid, Math.max(24, Math.round(drawW / 9)));
      const rows = Math.min(maxGrid, Math.max(24, Math.round(drawH / 9)));
      const cellW = drawW / cols;
      const cellH = drawH / rows;
      const pSize = Math.max(2.4, Math.min(cellW, cellH) * 0.94);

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

      const particles: PhotoParticle[] = [];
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
            if (sampledData[idx + 3] < 25) continue;
            colorStr = `rgb(${sampledData[idx]},${sampledData[idx + 1]},${sampledData[idx + 2]})`;
            if ((r + c) % 19 === 0 && extractedColors.length < 24) {
              extractedColors.push(colorStr);
            }
          }

          // Scatter initial positions across the ENTIRE desktop or mobile viewport!
          const fromEdgeSide = Math.random();
          let startX = Math.random() * w;
          let startY = Math.random() * h;
          if (fromEdgeSide < 0.35) {
            startX = Math.random() < 0.5 ? Math.random() * (w * 0.25) : w - Math.random() * (w * 0.25);
          }

          const dx = homeX - cx;
          const dy = homeY - cy;
          const angle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.3;
          const burstSpeed = 0.7 + Math.random() * 1.9; // Slow-motion drift speed!

          particles.push({
            homeX,
            homeY,
            startX: mode === 'assembling' ? startX : homeX,
            startY: mode === 'assembling' ? startY : homeY,
            x: mode === 'assembling' ? startX : homeX,
            y: mode === 'assembling' ? startY : homeY,
            vx: Math.cos(angle) * burstSpeed,
            vy: Math.sin(angle) * burstSpeed - 0.45,
            size: pSize,
            color: colorStr,
            delay: (c / cols) * 0.32 + Math.random() * 0.22,
            phase: Math.random() * Math.PI * 2,
          });
        }
      }

      if (extractedColors.length > 0) {
        sampledColorsRef.current = [...extractedColors, ...ATELIER_PALETTE];
      }

      photoParticlesRef.current = particles;

      // Spawn delivery/scatter particle-butterflies across full home screen
      const colors = sampledColorsRef.current;
      const specialButterflies: ButterflyParticle[] = [];
      const deliveryCount = Math.max(6, Math.round(bCount * 0.65));

      for (let i = 0; i < deliveryCount; i++) {
        const edgeX = Math.random() * w;
        const edgeY = Math.random() < 0.5 ? -20 + Math.random() * (h * 0.35) : h * 0.6 + Math.random() * (h * 0.4);
        const photoTargetX = offsetX + Math.random() * drawW;
        const photoTargetY = offsetY + Math.random() * drawH;

        const sx = mode === 'assembling' ? edgeX : photoTargetX;
        const sy = mode === 'assembling' ? edgeY : photoTargetY;
        const tx = mode === 'assembling' ? photoTargetX : edgeX;
        const ty = mode === 'assembling' ? photoTargetY : edgeY;

        const angle = Math.atan2(ty - sy, tx - sx);
        specialButterflies.push({
          x: sx,
          y: sy,
          startX: sx,
          startY: sy,
          targetX: tx,
          targetY: ty,
          vx: Math.cos(angle) * 0.85,
          vy: Math.sin(angle) * 0.85,
          scale: baseScale * (0.85 + Math.random() * 0.55),
          flapSpeed: 0.14 + Math.random() * 0.08,
          flapPhase: Math.random() * Math.PI * 2,
          heading: angle,
          color: colors[Math.floor(Math.random() * colors.length)],
          accentColor: 'rgb(212, 175, 55)',
          mode: mode === 'assembling' ? 'deliver' : 'scatter',
          life: 0,
          maxLife: 1,
          progress: 0,
        });
      }

      const ambientKeep = butterfliesRef.current.filter((b) => b.mode === 'ambient').slice(0, bCount);
      butterfliesRef.current = [...ambientKeep, ...specialButterflies];

      phaseRef.current = mode;
      revealingFiredRef.current = false;
      setImgRevealing(false);
      setPhase(mode);
      startTimeRef.current = performance.now();
    },
    [getResponsiveCounts, isVideo, mediaUrl]
  );

  // Main unified 60fps full-screen Canvas animation loop (Butterflies + Slow-Motion Photo Particles)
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

      const { butterflies: targetCount, baseScale } = getResponsiveCounts(w);
      const currentAmbient = butterfliesRef.current.filter((b) => b.mode === 'ambient');
      if (currentAmbient.length === 0) {
        butterfliesRef.current = spawnAmbientButterflies(w, h, targetCount, baseScale);
      }
    };

    updateSize();
    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(hero);

    const ASSEMBLE_MS = 3800; // Luxurious slow-motion particle-in!
    const DISPERSE_MS = 3600; // Slow-motion particle scatter!

    const loop = (now: number) => {
      const { w, h } = sizeRef.current;
      ctx.clearRect(0, 0, w, h);

      const elapsed = now - startTimeRef.current;
      const mode = phaseRef.current;

      // 1. Render Slow-Motion Photo Particles across full screen
      if (mode === 'assembling' && photoParticlesRef.current.length > 0) {
        let finished = true;
        for (const p of photoParticlesRef.current) {
          const t = Math.max(0, Math.min(1, (elapsed - p.delay * 900) / (ASSEMBLE_MS * 0.72)));
          if (t < 1) finished = false;

          // Smooth quintic slow-motion settle
          const ease = 1 - Math.pow(1 - t, 3.6);
          const flutterArc = (1 - ease) * 34 * Math.sin(p.phase + t * Math.PI * 1.5);
          const px = p.startX + (p.homeX - p.startX) * ease + flutterArc;
          const py = p.startY + (p.homeY - p.startY) * ease - (1 - ease) * 18 * Math.cos(p.phase);

          const alpha = Math.min(1, t * 1.45);
          const s = p.size * (0.65 + 0.35 * ease);

          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.color;
          ctx.fillRect(px - s / 2, py - s / 2, s, s);
        }
        ctx.globalAlpha = 1;

        if (!revealingFiredRef.current && elapsed >= ASSEMBLE_MS * 0.65) {
          revealingFiredRef.current = true;
          setImgRevealing(true);
        }

        if (finished || elapsed >= ASSEMBLE_MS + 250) {
          photoParticlesRef.current = [];
          butterfliesRef.current = butterfliesRef.current.filter((b) => b.mode === 'ambient');
          phaseRef.current = 'ambient';
          setImgRevealing(true);
          setPhase('ambient');
        }
      } else if (mode === 'dispersing' && photoParticlesRef.current.length > 0) {
        const globalT = elapsed / DISPERSE_MS;
        let anyVisible = false;

        for (const p of photoParticlesRef.current) {
          const activeSec = elapsed / 1000 - p.delay * 0.9;
          if (activeSec <= 0) {
            anyVisible = true;
            ctx.globalAlpha = 1;
            ctx.fillStyle = p.color;
            ctx.fillRect(p.homeX - p.size / 2, p.homeY - p.size / 2, p.size, p.size);
            continue;
          }

          p.phase += 0.045;
          p.x += p.vx + Math.sin(p.phase) * 0.65;
          p.y += p.vy + Math.cos(p.phase * 0.7) * 0.35;
          p.vx *= 0.996;
          p.vy -= 0.008;

          const fade = Math.max(0, 1 - activeSec / 2.65);
          if (fade > 0.02) {
            anyVisible = true;
            const s = p.size * (0.45 + 0.55 * fade);
            ctx.globalAlpha = fade;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, Math.max(0.9, s * 0.56), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;

        if (!anyVisible || globalT >= 1.02) {
          // Automatically particle-in back to photo!
          triggerPhotoChoreography('assembling');
        }
      }

      // 2. Render & Animate Full-Screen Particle Butterflies
      const nextButterflies: ButterflyParticle[] = [];
      for (const b of butterfliesRef.current) {
        b.flapPhase += b.flapSpeed;

        if (b.mode === 'ambient') {
          // Organic butterfly wandering flight across full screen
          b.heading += (Math.sin(now * 0.0008 + b.startX) * 0.018) + (Math.random() - 0.5) * 0.05;
          const speed = 0.55 + 0.25 * Math.sin(b.flapPhase * 0.5);
          b.vx = Math.cos(b.heading) * speed;
          b.vy = Math.sin(b.heading) * speed - 0.06;
          b.x += b.vx;
          b.y += b.vy;

          // Wrap seamlessly around desktop/mobile screen bounds
          if (b.x < -30) b.x = w + 30;
          if (b.x > w + 30) b.x = -30;
          if (b.y < -30) b.y = h + 30;
          if (b.y > h + 30) b.y = -30;

          drawParticleButterfly(ctx, b, 0.85);
          nextButterflies.push(b);

          // Occasional subtle golden dust trail behind wings
          if (Math.random() < 0.09 && trailsRef.current.length < 70) {
            trailsRef.current.push({
              x: b.x,
              y: b.y,
              vx: (Math.random() - 0.5) * 0.3,
              vy: 0.15 + Math.random() * 0.25,
              size: 1 + Math.random() * 1.4,
              alpha: 0.6,
              color: b.accentColor,
            });
          }
        } else if (b.mode === 'deliver') {
          const t = Math.min(1, elapsed / (ASSEMBLE_MS * 0.88));
          const ease = 1 - Math.pow(1 - t, 2.5);
          const sway = (1 - ease) * 42 * Math.sin(t * Math.PI * 2 + b.startX * 0.01);

          const prevX = b.x;
          const prevY = b.y;
          b.x = b.startX + (b.targetX - b.startX) * ease + sway;
          b.y = b.startY + (b.targetY - b.startY) * ease;
          b.heading = Math.atan2(b.y - prevY, b.x - prevX);

          const alpha = t < 0.78 ? 0.95 : Math.max(0, (1 - t) / 0.22);
          drawParticleButterfly(ctx, b, alpha);

          if (Math.random() < 0.25 && trailsRef.current.length < 95) {
            trailsRef.current.push({
              x: b.x,
              y: b.y,
              vx: (Math.random() - 0.5) * 0.45,
              vy: (Math.random() - 0.5) * 0.45,
              size: 1.3 + Math.random() * 1.8,
              alpha: 0.75,
              color: b.color,
            });
          }

          if (t < 1) nextButterflies.push(b);
        } else if (b.mode === 'scatter') {
          const t = Math.min(1, elapsed / (DISPERSE_MS * 0.92));
          const ease = 1 - Math.pow(1 - t, 2.2);
          const sway = ease * 36 * Math.cos(t * Math.PI * 2 + b.startY * 0.02);

          const prevX = b.x;
          const prevY = b.y;
          b.x = b.startX + (b.targetX - b.startX) * ease + sway;
          b.y = b.startY + (b.targetY - b.startY) * ease;
          b.heading = Math.atan2(b.y - prevY, b.x - prevX);

          const alpha = Math.max(0, 1 - t * 0.95);
          drawParticleButterfly(ctx, b, alpha);

          if (Math.random() < 0.22 && trailsRef.current.length < 95) {
            trailsRef.current.push({
              x: b.x,
              y: b.y,
              vx: (Math.random() - 0.5) * 0.5,
              vy: -0.25,
              size: 1.2 + Math.random() * 1.6,
              alpha: 0.7,
              color: b.color,
            });
          }

          if (t < 1) nextButterflies.push(b);
        }
      }
      butterfliesRef.current = nextButterflies;

      // 3. Wing Trail Stardust Sparks
      const aliveTrails: TrailSpark[] = [];
      for (const s of trailsRef.current) {
        s.x += s.vx;
        s.y += s.vy;
        s.alpha -= 0.012;
        if (s.alpha > 0.02) {
          ctx.globalAlpha = s.alpha;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
          ctx.fill();
          aliveTrails.push(s);
        }
      }
      ctx.globalAlpha = 1;
      trailsRef.current = aliveTrails;

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);

    return () => {
      resizeObserver.disconnect();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [getResponsiveCounts, spawnAmbientButterflies, triggerPhotoChoreography]);

  // Trigger initial slow-motion butterfly particle-in if image is cached or loads
  useEffect(() => {
    setImgLoaded(false);
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0 && !isVideo) {
      setImgLoaded(true);
      requestAnimationFrame(() => triggerPhotoChoreography('assembling'));
    }
  }, [mediaUrl, isVideo, triggerPhotoChoreography]);

  const handleImageLoad = () => {
    setImgLoaded(true);
    if (!isVideo) {
      requestAnimationFrame(() => triggerPhotoChoreography('assembling'));
    }
  };

  const handleDispersePhoto = () => {
    if (!imgLoaded || isVideo) return;
    if (phaseRef.current === 'ambient') {
      sounds.playChime();
      triggerPhotoChoreography('dispersing');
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
      className="relative w-full min-h-[calc(100svh-4rem)] flex flex-col justify-between overflow-hidden bg-gradient-to-b from-[#FBF9F5] via-[#FAF6EE] to-[#F3EFE6] border-b border-[#E4DDD0]"
    >
      {/* Full-Screen Desktop/Mobile Responsive Particle & Butterfly Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full z-20"
      />

      {/* Top Subtle Status Strip */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/85 backdrop-blur-sm border border-[#E4DDD0] text-[10px] sm:text-[11px] font-courier uppercase tracking-[0.2em] text-[#6B655D] shadow-sm">
          <span className="w-1.5 h-1.5 rounded-full bg-[#B5892E] animate-pulse" />
          <span>{wish?.tier === 'onewish' ? 'Today’s Worldwide OneWish' : 'Featured Eternal Wish'} • {todayFormatted}</span>
        </div>

        <div className="flex items-center gap-2.5">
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

      {/* Main Full-Screen Centered Wish Stage */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 flex-1 flex items-center">
        <div className={`w-full grid grid-cols-1 ${mediaUrl ? 'lg:grid-cols-12 gap-8 lg:gap-12 items-center' : 'max-w-4xl mx-auto text-center'}`}>
          
          {/* Photo Showcase Column (Placed prominently on Desktop & Mobile) */}
          {mediaUrl && (
            <div className="lg:col-span-6 lg:order-2 flex flex-col items-center">
              <div
                onClick={handleDispersePhoto}
                className={`relative w-full max-w-xl rounded-2xl bg-white/80 backdrop-blur-sm p-2.5 sm:p-4 border border-[#E4DDD0] shadow-[0_24px_60px_-18px_rgba(24,22,20,0.14)] ${
                  !isVideo ? 'cursor-pointer group' : ''
                }`}
              >
                <div className="relative w-full rounded-xl overflow-hidden bg-[#F3EFE6]/60 flex items-center justify-center min-h-[240px] sm:min-h-[340px] max-h-[44svh] lg:max-h-[60svh]">
                  {isVideo ? (
                    <video
                      src={mediaUrl}
                      autoPlay
                      loop
                      muted
                      playsInline
                      controls
                      className="w-full h-full max-h-[44svh] lg:max-h-[60svh] object-contain"
                    />
                  ) : (
                    <img
                      ref={imgRef}
                      src={mediaUrl}
                      alt={`Wish photograph for ${wish?.to_name || 'Recipient'}`}
                      crossOrigin="anonymous"
                      onLoad={handleImageLoad}
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (target.getAttribute('crossorigin')) {
                          target.removeAttribute('crossorigin');
                          target.src = mediaUrl;
                        }
                      }}
                      className={`w-full h-full max-h-[44svh] lg:max-h-[60svh] object-contain transition-opacity duration-700 ${
                        imgRevealing || phase === 'ambient' ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  )}
                </div>

                {!isVideo && imgLoaded && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDispersePhoto();
                    }}
                    className={`mt-2.5 w-full sm:w-auto sm:absolute sm:bottom-6 sm:right-6 inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FBF9F5]/95 backdrop-blur-md border border-[#E4DDD0] hover:border-[#B5892E] text-[10px] font-courier font-bold uppercase tracking-wider text-[#181614] shadow-sm transition-all ${
                      phase === 'ambient' ? 'opacity-95 hover:scale-105' : 'opacity-50 pointer-events-none'
                    }`}
                  >
                    <Sparkles className="w-3 h-3 text-[#B5892E]" />
                    <span>{phase === 'ambient' ? 'Disperse Butterflies' : 'Animating...'}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Poetic Wish Inscription Column */}
          <div className={`${mediaUrl ? 'lg:col-span-6 lg:order-1' : ''} space-y-6`}>
            <div className="space-y-2">
              <span className="font-courier text-[11px] uppercase tracking-[0.22em] text-[#B5892E] font-bold block">
                ✦ PERMANENT ARCHIVAL WISH
              </span>
              <h1 className="font-serif text-3xl sm:text-5xl lg:text-[3.25rem] text-[#181614] leading-[1.12] tracking-tight">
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

            {/* Attribution & Action Row */}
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
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#E4DDD0] hover:border-[#B5892E] text-[#181614] text-xs font-medium transition-colors shadow-sm"
                >
                  {copiedSpotlight ? <Check className="w-3.5 h-3.5 text-[#B5892E]" /> : <Share2 className="w-3.5 h-3.5 text-[#6B655D]" />}
                  <span>{copiedSpotlight ? 'Copied' : 'Share'}</span>
                </button>

                {wish?.slug && (
                  <Link
                    href={`/w/${wish.slug}`}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#181614] text-[#FBF9F5] text-xs font-medium hover:bg-[#2B2824] transition-colors shadow-sm"
                  >
                    <span>Open Folio</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Scroll Hint */}
      <div className="relative z-10 pb-5 text-center">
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
