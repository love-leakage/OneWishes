'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { 
  ArrowRight, X, Upload, 
  CheckCircle2, Calendar, Send, Eye, Lock, Globe
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { ImageParticleDispersion } from '@/components/ImageParticleDispersion';
import { HomeWishHero } from '@/components/HomeWishHero';
import { HomeOpeningSplash } from '@/components/HomeOpeningSplash';
import { ButterflyFlightIcon } from '@/components/ButterflyFlightIcon';
import { WishSealButterflyAnimation } from '@/components/WishSealButterflyAnimation';
import { VoiceRecorder, type VoiceRecordingResult } from '@/components/VoiceRecorder';
import { sounds } from '@/lib/sounds';
import { compressMedia, formatBytes } from '@/lib/compressMedia';
import { cutoutImageSubject, warmUpCutoutEngine } from '@/lib/cutoutImage';
import { ensureBrowserImageFile, isHeicFile } from '@/lib/heicConvert';

interface MediaPreview {
  id: string;
  file: File;
  originalFile?: File;
  previewUrl: string;
  type: 'image' | 'video';
  originalSize: number;
  compressedSize: number;
  r2Url?: string;
  isUploading?: boolean;
  isCuttingOut?: boolean;
  cutoutProgress?: number;
  wasCutout?: boolean;
  cutoutError?: string;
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
  const router = useRouter();
  const [selectedTier, setSelectedTier] = useState<'golden' | 'onewish'>('golden');

  // SSR & first-client-render match identically (zero hydration mismatch on mobile!)
  const [isInitialBootReady, setIsInitialBootReady] = useState<boolean>(false);

  // Form states
  const [toName, setToName] = useState('');
  const [toUsername, setToUsername] = useState('');
  const [message, setMessage] = useState('');
  const [fromName, setFromName] = useState('');
  const [mediaList, setMediaList] = useState<MediaPreview[]>([]);
  const [voiceRecording, setVoiceRecording] = useState<VoiceRecordingResult | null>(null);
  const [privacy, setPrivacy] = useState<'public' | 'private'>('public');
  const [unlockAtLocal, setUnlockAtLocal] = useState<string>('');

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
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [sealedSlug, setSealedSlug] = useState<string | null>(null);

  // Daily Hero Wish & Date Navigator State (Hydration-safe defaults)
  const [selectedHeroDate, setSelectedHeroDate] = useState<string>(() => getLocalDateString());
  const [todayOnewish, setTodayOnewish] = useState<any>(null);
  const [isHeroDateBooked, setIsHeroDateBooked] = useState<boolean>(false);
  const [isLoadingHeroDaily, setIsLoadingHeroDaily] = useState<boolean>(true);

  const [recentWishes, setRecentWishes] = useState<any[]>([]);

  const [currentUserProfile, setCurrentUserProfile] = useState<any>(null);

  // Quietly pre-warm background cutout AI after initial boot & opening butterfly clear
  useEffect(() => {
    if (!isInitialBootReady) return;
    const t = setTimeout(() => {
      warmUpCutoutEngine();
    }, 1500);
    return () => clearTimeout(t);
  }, [isInitialBootReady]);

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

  // Load wish for a specific daily date with 2s failsafe timeout
  const fetchHeroWishForDate = async (targetDate: string) => {
    setIsLoadingHeroDaily(true);
    try {
      const queryWork = (async () => {
        const { data: booking } = await supabase
          .from('onewish_bookings')
          .select('wish_id')
          .eq('booking_date', targetDate)
          .maybeSingle();

        if (booking?.wish_id) {
          const { data: directWish } = await supabase
            .from('wishes')
            .select('*')
            .eq('id', booking.wish_id)
            .maybeSingle();

          if (directWish) {
            setTodayOnewish(directWish);
            setIsHeroDateBooked(true);
            try {
              sessionStorage.setItem(`onewishes_today_${targetDate}`, JSON.stringify(directWish));
            } catch {}
            return true;
          }
        }
        return false;
      })();

      const found = await Promise.race([
        queryWork,
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 2000)),
      ]);

      if (!found) {
        setTodayOnewish(null);
        setIsHeroDateBooked(false);
      }
    } catch (e) {
      console.error('Daily wish lookup error:', e);
      setTodayOnewish(null);
      setIsHeroDateBooked(false);
    } finally {
      setIsLoadingHeroDaily(false);
    }
  };

  useEffect(() => {
    const today = getLocalDateString();

    // Instant client cache hydration without SSR hydration mismatch
    try {
      if (sessionStorage.getItem('onewishes_boot_ready') === '1') {
        setIsInitialBootReady(true);
      }
      const cachedToday = sessionStorage.getItem(`onewishes_today_${today}`);
      if (cachedToday) {
        setTodayOnewish(JSON.parse(cachedToday));
        setIsHeroDateBooked(true);
        setIsLoadingHeroDaily(false);
      }
      const cachedProf = localStorage.getItem('onewishes_cached_profile');
      if (cachedProf) {
        const parsed = JSON.parse(cachedProf);
        setCurrentUserProfile(parsed);
        if (parsed?.username) setFromName((prev) => prev || `@${parsed.username}`);
      }
    } catch {}

    // Hard 2.2s mobile safety fallback: never allow opening splash or daily loader to hang
    const emergencyTimer = setTimeout(() => {
      setIsInitialBootReady(true);
      setIsLoadingHeroDaily(false);
    }, 2200);

    async function loadInitialData() {
      // Prefetch all navigation routes right when website opens so clicking pages is 0ms instant
      ['/gallery', '/goldenwish', '/onewish', '/about', '/contact', '/profile'].forEach((route) => {
        try {
          router.prefetch(route);
        } catch {}
      });

      const preloadPromise = (async () => {
        try {
          const [, sessionRes, galleryRes] = await Promise.allSettled([
            fetchHeroWishForDate(today),
            supabase.auth.getSession(),
            supabase
              .from('wishes')
              .select('id, sender_username, tier, from_name, to_name, to_username, message, media_url, media_type, privacy, slug, likes_count, created_at')
              .eq('privacy', 'public')
              .order('created_at', { ascending: false })
              .limit(60),
          ]);

          if (galleryRes.status === 'fulfilled' && galleryRes.value.data) {
            const allPublic = galleryRes.value.data;
            setRecentWishes(allPublic.slice(0, 3));
            try {
              sessionStorage.setItem('onewishes_gallery_cache', JSON.stringify(allPublic));
            } catch {}
          }

          if (sessionRes.status === 'fulfilled' && sessionRes.value.data?.session?.user) {
            const userId = sessionRes.value.data.session.user.id;
            const { data: prof } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', userId)
              .maybeSingle();

            if (prof?.username) {
              const cleanHandle = prof.username.toLowerCase();
              setCurrentUserProfile(prof);
              setFromName((prev) => prev || `@${prof.username}`);
              try {
                localStorage.setItem('onewishes_cached_profile', JSON.stringify(prof));
                sessionStorage.setItem(`onewishes_prof_${cleanHandle}`, JSON.stringify(prof));
              } catch {}

              Promise.allSettled([
                supabase
                  .from('wishes')
                  .select('*')
                  .or(`to_username.ilike.${cleanHandle},to_name.ilike.${cleanHandle}`)
                  .order('created_at', { ascending: false }),
                supabase
                  .from('wishes')
                  .select('*')
                  .ilike('sender_username', cleanHandle)
                  .order('created_at', { ascending: false }),
              ]).then(([recRes, sntRes]) => {
                try {
                  if (recRes.status === 'fulfilled' && recRes.value.data) {
                    sessionStorage.setItem(`onewishes_received_${cleanHandle}`, JSON.stringify(recRes.value.data));
                  }
                  if (sntRes.status === 'fulfilled' && sntRes.value.data) {
                    sessionStorage.setItem(`onewishes_sent_${cleanHandle}`, JSON.stringify(sntRes.value.data));
                  }
                } catch {}
              });
            }
          }
        } catch (e) {
          console.error('Home load error:', e);
        }
      })();

      await Promise.race([
        preloadPromise,
        new Promise((resolve) => setTimeout(resolve, 2100)),
      ]);

      clearTimeout(emergencyTimer);
      setIsInitialBootReady(true);
      try {
        sessionStorage.setItem('onewishes_boot_ready', '1');
      } catch {}
    }

    loadInitialData();

    const handleProfileUpdate = (e: any) => {
      if (e.detail?.username) {
        setCurrentUserProfile(e.detail);
        setFromName((prev) => prev || `@${e.detail.username}`);
      }
    };
    window.addEventListener('onewishes:profile-updated', handleProfileUpdate);
    return () => {
      clearTimeout(emergencyTimer);
      window.removeEventListener('onewishes:profile-updated', handleProfileUpdate);
    };
  }, []);

  const handleStepHeroDate = (deltaDays: number) => {
    sounds.playTypewriterStrike();
    const d = new Date(selectedHeroDate + 'T00:00:00');
    d.setDate(d.getDate() + deltaDays);
    const nextDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    setSelectedHeroDate(nextDate);
    fetchHeroWishForDate(nextDate);
  };

  const handleClaimHeroDate = () => {
    sounds.playChime();
    setSelectedTier('onewish');
    setBookingDate(selectedHeroDate);
    document.getElementById('inscription-studio')?.scrollIntoView({ behavior: 'smooth' });
  };

  const scrollToStudio = () => {
    sounds.playChime();
    document.getElementById('inscription-studio')?.scrollIntoView({ behavior: 'smooth' });
  };

  // Ultra-Fast Direct Presigned & Edge Media Upload (Single File Only)
  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    let file: File = rawFile;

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
    const MAX_VIDEO_BYTES = 25 * 1024 * 1024;
    const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
    const MAX_VIDEO_SECONDS = 30;

    if (isVideo && file.size > MAX_VIDEO_BYTES) {
      setStatusMsg('Video is too large. Please upload a video under 25 MB (up to 30 seconds).');
      return;
    }
    if (!isVideo && file.size > MAX_IMAGE_BYTES) {
      setStatusMsg('Image is too large. Please upload a photo under 15 MB.');
      return;
    }

    if (isVideo) {
      const durationSec = await new Promise<number>((resolve) => {
        const probeUrl = URL.createObjectURL(file);
        const v = document.createElement('video');
        v.preload = 'metadata';
        const done = (dur: number) => {
          try {
            URL.revokeObjectURL(probeUrl);
          } catch {}
          resolve(dur);
        };
        const t = setTimeout(() => done(0), 4000);
        v.onloadedmetadata = () => {
          clearTimeout(t);
          done(isFinite(v.duration) ? v.duration : 0);
        };
        v.onerror = () => {
          clearTimeout(t);
          done(0);
        };
        v.src = probeUrl;
      });
      if (durationSec > MAX_VIDEO_SECONDS) {
        setStatusMsg(`Video is ${Math.ceil(durationSec)}s long. Please keep videos under 30 seconds.`);
        return;
      }
    }

    setStatusMsg(null);
    if (!isVideo && isHeicFile(file)) {
      setStatusMsg('Converting HEIC photo for universal viewing...');
      try {
        file = await ensureBrowserImageFile(file);
        setStatusMsg(null);
      } catch {
        setStatusMsg('Could not convert HEIC photo. Please try a JPG or PNG image.');
        return;
      }
    }

    const tempId = Math.random().toString(36).substring(7);
    const initialPreviewUrl = URL.createObjectURL(file);

    const newPreview: MediaPreview = {
      id: tempId,
      file,
      originalFile: file,
      previewUrl: initialPreviewUrl,
      type: isVideo ? 'video' : 'image',
      originalSize: file.size,
      compressedSize: file.size,
      isUploading: true,
      isCuttingOut: !isVideo,
      cutoutProgress: isVideo ? 100 : 10,
      wasCutout: false,
    };

    // Strictly enforce only 1 uploaded specimen at a time
    setMediaList([newPreview]);

    {
      try {
        let processedFile = file;

        // 1. Cutout subject automatically for images right on upload!
        if (!isVideo) {
          const cutoutRes = await cutoutImageSubject(file, (pct) => {
            setMediaList((prev) =>
              prev.map((item) =>
                item.id === tempId ? { ...item, cutoutProgress: pct } : item
              )
            );
          });

          processedFile = cutoutRes.file;
          if (cutoutRes.previewUrl && cutoutRes.previewUrl !== initialPreviewUrl) {
            try {
              URL.revokeObjectURL(initialPreviewUrl);
            } catch {}
          }

          setMediaList((prev) =>
            prev.map((item) =>
              item.id === tempId
                ? {
                    ...item,
                    file: processedFile,
                    previewUrl: cutoutRes.previewUrl,
                    compressedSize: processedFile.size,
                    isCuttingOut: false,
                    wasCutout: cutoutRes.wasCutout,
                    cutoutError: cutoutRes.wasCutout ? undefined : cutoutRes.errorReason,
                  }
                : item
            )
          );
        }

        const compressedResult = await compressMedia(processedFile);
        const compSize = compressedResult.compressedSize;

        setMediaList((prev) =>
          prev.map((item) =>
            item.id === tempId ? { ...item, compressedSize: compSize } : item
          )
        );

        let uploadedUrl: string | null = null;

        const fetchWithTimeout = async (url: string, options: RequestInit, timeoutMs: number) => {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), timeoutMs);
          try {
            return await fetch(url, { ...options, signal: controller.signal });
          } finally {
            clearTimeout(timer);
          }
        };

        try {
          const isTimeCapsule = Boolean(unlockAtLocal && new Date(unlockAtLocal).getTime() > Date.now());
          const presignRes = await fetchWithTimeout(
            `/api/upload?filename=${encodeURIComponent(processedFile.name)}&type=${encodeURIComponent(compressedResult.file.type || 'image/webp')}${isTimeCapsule ? '&sealed=1' : ''}`,
            {},
            10000
          );
          if (presignRes.ok) {
            const { uploadUrl, publicUrl } = await presignRes.json();
            const r2Put = await fetchWithTimeout(
              uploadUrl,
              {
                method: 'PUT',
                headers: {
                  'Content-Type': compressedResult.file.type || 'image/webp',
                },
                body: compressedResult.file,
              },
              20000
            );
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

          const res = await fetchWithTimeout(
            '/api/upload',
            {
              method: 'POST',
              body: formData,
            },
            25000
          );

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
              ? { ...item, isUploading: false, isCuttingOut: false, uploadError: err.message || 'Upload failed' }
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

  const handleWishSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const stillUploading = mediaList.some((m) => m.isUploading);
    if (stillUploading) {
      setStatusMsg('Please wait while your attached media finishes uploading...');
      return;
    }

    const cleanToUsername = toUsername ? toUsername.trim().replace(/^@/, '').toLowerCase() : null;
    if (selectedTier === 'golden' && !cleanToUsername && !toName.trim()) {
      setStatusMsg('Please specify a Recipient Name or @Handle.');
      return;
    }

    if (selectedTier === 'onewish' && dateAvailability === 'booked') {
      setStatusMsg('Selected date is already claimed. Please pick another date.');
      return;
    }

    setStatusMsg(null);
    sounds.playTypewriterStrike();
    setShowConfirmModal(true);
  };

  const confirmAndSealWish = async () => {
    if (isSubmitting) return;

    const cleanToUsername = toUsername ? toUsername.trim().replace(/^@/, '').toLowerCase() : null;

    const withTimeout = <T,>(promise: PromiseLike<T>, stepName: string, ms = 12000): Promise<T> =>
      Promise.race([
        Promise.resolve(promise),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`${stepName} timed out. Please check your connection and try again.`)), ms)
        ),
      ]);

    setIsSubmitting(true);
    setStatusMsg('Checking your account...');

    try {
      let { data: { session } } = await withTimeout(supabase.auth.getSession(), 'Account check');
      if (!session?.user) {
        setIsSubmitting(false);
        setStatusMsg(null);
        await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.href } });
        return;
      }

      let { data: userProf } = await withTimeout(
        supabase
          .from('profiles')
          .select('id, username, golden_used')
          .eq('id', session.user.id)
          .maybeSingle(),
        'Profile lookup'
      );

      // Ensure profile row exists so golden wish claim RPC never fails on missing profile
      if (!userProf) {
        const { data: createdProf } = await withTimeout(
          supabase
            .from('profiles')
            .upsert(
              {
                id: session.user.id,
                email: session.user.email || null,
                golden_used: 0,
              },
              { onConflict: 'id' }
            )
            .select('id, username, golden_used')
            .maybeSingle(),
          'Profile setup'
        );
        userProf = createdProf;
      }

      const senderUsername = userProf?.username || session.user.email?.split('@')[0] || 'user';

      if (selectedTier === 'golden') {
        setStatusMsg('Reserving 1 of your 3 Golden Wishes...');
        const { data: claimed, error: rpcErr } = await withTimeout(
          supabase.rpc('claim_golden_wish'),
          'Golden Wish claim'
        );
        if (rpcErr || !claimed) {
          setIsSubmitting(false);
          setStatusMsg(
            rpcErr
              ? `Could not claim Golden Wish: ${rpcErr.message}`
              : 'All 3 lifetime Golden Wishes have already been used.'
          );
          return;
        }
      }

      const activeMediaItems = mediaList.filter((m) => m.r2Url);

      let finalMediaUrl: string | null = null;
      let finalMediaType: 'image' | 'video' | null = null;

      if (activeMediaItems.length === 1) {
        finalMediaUrl = activeMediaItems[0].r2Url!;
        finalMediaType = activeMediaItems[0].type;
      } else if (activeMediaItems.length > 1) {
        finalMediaUrl = JSON.stringify(
          activeMediaItems.map((m) => ({ url: m.r2Url, type: m.type }))
        );
        finalMediaType = activeMediaItems.some((m) => m.type === 'video') ? 'video' : 'image';
      }

      const slug = Math.random().toString(36).substring(2, 9);
      const formattedMessage = message.trim() || 'May our hopes outlive the stars and time itself.';
      const unlockAtUtc =
        unlockAtLocal && !Number.isNaN(Date.parse(unlockAtLocal))
          ? new Date(unlockAtLocal).toISOString()
          : null;
      const isTimeCapsule = Boolean(unlockAtUtc && Date.parse(unlockAtUtc) > Date.now());

      let voiceUrl: string | null = null;
      if (voiceRecording?.file) {
        setStatusMsg('Uploading compressed voice wing...');
        const voicePresign = await withTimeout(
          fetch(
            `/api/upload?filename=${encodeURIComponent(voiceRecording.file.name)}&type=${encodeURIComponent(voiceRecording.file.type || 'audio/webm')}${isTimeCapsule ? '&sealed=1' : ''}`
          ),
          'Voice presign'
        );
        if (voicePresign.ok) {
          const { uploadUrl, publicUrl } = await voicePresign.json();
          const putVoice = await withTimeout(
            fetch(uploadUrl, {
              method: 'PUT',
              headers: { 'Content-Type': voiceRecording.file.type || 'audio/webm' },
              body: voiceRecording.file,
            }),
            'Voice upload',
            20000
          );
          if (putVoice.ok) {
            voiceUrl = publicUrl;
          }
        }
      }

      const totalStorageBytes =
        activeMediaItems.reduce((sum, m) => sum + (m.compressedSize || 0), 0) +
        (voiceRecording?.sizeBytes || 0);

      const wishData: Record<string, any> = {
        user_id: session.user.id,
        sender_username: senderUsername,
        tier: selectedTier,
        from_name: fromName.trim() || `@${senderUsername}`,
        to_name: toName.trim() || (cleanToUsername ? `@${cleanToUsername}` : 'Esteemed Recipient'),
        to_username: cleanToUsername,
        message: formattedMessage,
        media_url: finalMediaUrl,
        media_type: finalMediaType,
        privacy,
        slug,
        ...(unlockAtUtc ? { unlock_at: unlockAtUtc } : {}),
        ...(voiceUrl ? { voice_url: voiceUrl, voice_waveform: voiceRecording?.waveform } : {}),
        ...(totalStorageBytes > 0 ? { storage_bytes: totalStorageBytes } : {}),
      };

      setStatusMsg('Saving your wish...');
      let { data, error } = await withTimeout(
        supabase.from('wishes').insert([wishData]).select().single(),
        'Saving wish'
      );

      // Retry once if JWT expired and refresh fixes it
      if (error && /jwt|token|row-level security/i.test(error.message)) {
        const refreshed = await withTimeout(supabase.auth.refreshSession(), 'Session refresh');
        if (refreshed.data?.session?.user) {
          session = refreshed.data.session;
          const retry = await withTimeout(
            supabase.from('wishes').insert([wishData]).select().single(),
            'Saving wish'
          );
          data = retry.data;
          error = retry.error;
        }
      }

      if (error || !data) {
        setIsSubmitting(false);
        setStatusMsg('Error saving wish: ' + (error?.message || 'Unknown error'));
        return;
      }

      sounds.playSeal();

      if (selectedTier === 'onewish') {
        setStatusMsg('Locking your worldwide date...');
        const dateVal = bookingDate || getLocalDateString();
        const { error: bookErr } = await withTimeout(
          supabase.from('onewish_bookings').insert({
            booking_date: dateVal,
            user_id: session.user.id,
            wish_id: data.id,
          }),
          'Date reservation'
        );

        if (bookErr) {
          setIsSubmitting(false);
          setStatusMsg('Wish created, but date allocation conflict: ' + bookErr.message);
          return;
        }
      }

      try {
        sessionStorage.removeItem('onewishes_gallery_cache');
        Object.keys(sessionStorage).forEach((k) => {
          if (k.startsWith('onewishes_today_')) sessionStorage.removeItem(k);
        });
      } catch {}

      setShowConfirmModal(false);
      setIsSubmitting(false);
      setSealedSlug(slug);
    } catch (err: any) {
      console.error('Wish submit unexpected error:', err);
      setIsSubmitting(false);
      setStatusMsg('Error archiving wish: ' + (err?.message || 'Network error. Please try again.'));
    }
  };

  const selectedDateObj = new Date(selectedHeroDate + 'T00:00:00');
  const selectedDateFormatted = !isNaN(selectedDateObj.getTime())
    ? selectedDateObj.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : selectedHeroDate;
  const isSelectedToday = selectedHeroDate === getLocalDateString();

  const spotlightMediaUrl = extractFirstMedia(todayOnewish?.media_url);
  const spotlightIsVideo = !!(
    spotlightMediaUrl &&
    (todayOnewish?.media_type === 'video' || spotlightMediaUrl.match(/\.(mp4|webm|mov|ogg)$/i))
  );
  const goldenRemaining = typeof currentUserProfile?.golden_used === 'number'
    ? Math.max(0, 3 - currentUserProfile.golden_used)
    : 3;

  return (
    <>
      <HomeOpeningSplash ready={isInitialBootReady} />
      {sealedSlug && (
        <WishSealButterflyAnimation
          toName={toName || (toUsername ? `@${toUsername.replace(/^@/, '')}` : 'Someone Special')}
          isGolden={selectedTier === 'golden'}
          onComplete={() => {
            window.location.href = `/w/${sealedSlug}`;
          }}
        />
      )}

      <motion.div
        initial={isInitialBootReady ? false : { opacity: 0, y: 26, scale: 0.985 }}
        animate={isInitialBootReady ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 26, scale: 0.985 }}
        transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
        className="min-h-screen bg-transparent text-[#FAFAFA] pb-20"
      >
      
      {/* =====================================================================
          SECTION 1: FULL-VIEWPORT DAILY HOME WISH HERO (BUTTERFLY PARTICLE DISPERSION)
         ===================================================================== */}
      <HomeWishHero
        wish={todayOnewish}
        mediaUrl={spotlightMediaUrl}
        isVideo={spotlightIsVideo}
        selectedDate={selectedHeroDate}
        selectedDateFormatted={selectedDateFormatted}
        isToday={isSelectedToday}
        isDateBooked={isHeroDateBooked}
        isLoadingDaily={isLoadingHeroDaily}
        onStepDate={handleStepHeroDate}
        onClaimDate={handleClaimHeroDate}
        onInscribeClick={scrollToStudio}
      />

      {/* =====================================================================
          SECTION 2: THE THREE PILLARS OF ARTIFICIAL SCARCITY
         ===================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 border-t border-b border-[#2A2A2A] py-12">
          <div className="space-y-2.5">
            <span className="font-courier text-[11px] font-bold text-[#E5C158] tracking-widest">
              01 / LIFETIME LIMIT
            </span>
            <h3 className="font-serif text-xl font-medium text-[#FAFAFA]">
              Three Golden Wishes
            </h3>
            <p className="text-sm text-[#A3A3A3] leading-relaxed">
              Every person receives only three Golden Wishes for their entire lifetime. No top-ups, no subscriptions—pure human weight.
            </p>
          </div>

          <div className="space-y-2.5 md:border-l md:border-[#2A2A2A] md:pl-8">
            <span className="font-courier text-[11px] font-bold text-[#E5C158] tracking-widest">
              02 / ONE DAY WORLDWIDE
            </span>
            <h3 className="font-serif text-xl font-medium text-[#FAFAFA]">
              One Worldwide Day
            </h3>
            <p className="text-sm text-[#A3A3A3] leading-relaxed">
              Each calendar date on Earth holds a single OneWish Spotlight slot. Once claimed, that day belongs to your message forever.
            </p>
          </div>

          <div className="space-y-2.5 md:border-l md:border-[#2A2A2A] md:pl-8">
            <span className="font-courier text-[11px] font-bold text-[#E5C158] tracking-widest">
              03 / PERMANENT PAGE
            </span>
            <h3 className="font-serif text-xl font-medium text-[#FAFAFA]">
              Preserved Without Noise
            </h3>
            <p className="text-sm text-[#A3A3A3] leading-relaxed">
              Zero algorithmic feeds or disappearing stories. Your written words and photographs live at a dedicated permanent address.
            </p>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 3: WRITE A WISH (2-COLUMN COMPOSER & LIVE PROOF)
         ===================================================================== */}
      <section
        id="inscription-studio"
        onFocusCapture={warmUpCutoutEngine}
        onPointerEnter={warmUpCutoutEngine}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14"
      >
        <div id="create-section" className="sr-only" />
        <div id="darkroom-studio" className="sr-only" />

        <div className="mb-10 max-w-2xl space-y-2">
          <span className="font-courier text-[11px] font-bold uppercase tracking-[0.22em] text-[#E5C158]">
            WRITE A WISH
          </span>
          <h2 className="font-serif text-3xl sm:text-4xl text-[#FAFAFA]">
            Write & Seal a Permanent Wish
          </h2>
          <p className="text-sm text-[#A3A3A3]">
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
              <label className="text-xs font-medium text-[#FAFAFA] block">
                Select Format
              </label>
              <p className="text-xs text-[#A3A3A3]">
                <strong className="text-[#E5C158] font-medium">Golden Wish</strong> is one of your 3 lifetime wishes for someone special; <strong className="text-[#E5C158] font-medium">OneWish Spotlight</strong> puts your wish on the global home page for one exclusive day.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    sounds.playTypewriterStrike();
                    setSelectedTier('golden');
                  }}
                  className={`p-4 rounded-xl border text-left transition-all ${
                    selectedTier === 'golden'
                      ? 'bg-gradient-to-br from-[#E5C158] to-[#D4AF37] text-[#050505] border-[#E5C158] shadow-md'
                      : 'bg-[#111111] text-[#FAFAFA] border-[#2A2A2A] hover:border-[#E5C158]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-serif text-base font-medium">Golden Wish</span>
                    <span className={`font-courier text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      selectedTier === 'golden' ? 'bg-[#050505] text-[#E5C158]' : 'bg-[#E5C158]/20 text-[#E5C158]'
                    }`}>
                      {goldenRemaining}/3 LEFT
                    </span>
                  </div>
                  <p className={`text-xs ${selectedTier === 'golden' ? 'text-[#181614]/85' : 'text-[#A3A3A3]'}`}>
                    1 of your 3 lifetime seals for someone special.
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
                      ? 'bg-gradient-to-br from-[#FAFAFA] to-[#D4D4D4] text-[#FAFAFA] border-[#FFFFFF] shadow-md'
                      : 'bg-[#111111] text-[#FAFAFA] border-[#2A2A2A] hover:border-[#FAFAFA]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-serif text-base font-medium">OneWish Spotlight</span>
                    <span className={`font-courier text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      selectedTier === 'onewish' ? 'bg-[#050505]/60 text-[#E5C158]' : 'bg-[#FAFAFA]/25 text-[#A3A3A3]'
                    }`}>
                      1/DAY GLOBAL
                    </span>
                  </div>
                  <p className={`text-xs ${selectedTier === 'onewish' ? 'text-[#FAFAFA]/85' : 'text-[#A3A3A3]'}`}>
                    Own the front page worldwide for one calendar date.
                  </p>
                </button>
              </div>
            </div>

            {/* Date Picker for OneWish */}
            {selectedTier === 'onewish' && (
              <div className="p-4 rounded-xl bg-[#111111] border border-[#2A2A2A] space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-[#FAFAFA] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#E5C158]" />
                    <span>Select Worldwide Date</span>
                  </label>
                  {dateAvailability === 'checking' && (
                    <span className="font-courier text-[10px] text-[#A3A3A3]">Checking availability...</span>
                  )}
                  {dateAvailability === 'available' && (
                    <span className="font-courier text-[10px] font-bold text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Available
                    </span>
                  )}
                  {dateAvailability === 'booked' && (
                    <span className="font-courier text-[10px] font-bold text-rose-400">
                      Already Claimed
                    </span>
                  )}
                </div>
                <input
                  type="date"
                  value={bookingDate}
                  min={getLocalDateString()}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#161616] border border-[#2A2A2A] rounded-lg text-sm font-courier text-[#FAFAFA] focus:outline-none focus:border-[#E5C158]"
                />
              </div>
            )}

            {/* Recipient Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#FAFAFA] block">
                  Recipient Name
                </label>
                <input
                  type="text"
                  value={toName}
                  onChange={(e) => setToName(e.target.value)}
                  placeholder="e.g. Elena Vance"
                  className="w-full px-3.5 py-2.5 bg-[#111111] border border-[#2A2A2A] rounded-lg text-sm text-[#FAFAFA] placeholder-[#737373] focus:outline-none focus:border-[#E5C158] transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#FAFAFA] block">
                  Recipient @Handle <span className="text-[#737373] font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={toUsername}
                  onChange={(e) => setToUsername(e.target.value)}
                  placeholder="e.g. @elena"
                  className="w-full px-3.5 py-2.5 bg-[#111111] border border-[#2A2A2A] rounded-lg text-sm font-courier text-[#FAFAFA] placeholder-[#737373] focus:outline-none focus:border-[#E5C158] transition-colors"
                />
              </div>
            </div>

            {/* Message */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#FAFAFA] block">
                Your Wish Message
              </label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write something from the heart..."
                className="w-full px-4 py-3 bg-[#111111] border border-[#2A2A2A] rounded-xl font-serif text-base text-[#FAFAFA] placeholder-[#737373] focus:outline-none focus:border-[#E5C158] transition-colors resize-none"
              />
            </div>

            {/* From Name & Privacy */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#FAFAFA] block">
                  Signed By (From)
                </label>
                <input
                  type="text"
                  value={fromName}
                  onChange={(e) => setFromName(e.target.value)}
                  placeholder="Your name or @handle"
                  className="w-full px-3.5 py-2.5 bg-[#111111] border border-[#2A2A2A] rounded-lg text-sm text-[#FAFAFA] placeholder-[#737373] focus:outline-none focus:border-[#E5C158] transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#FAFAFA] block">
                  Who Can See This
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPrivacy('public')}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                      privacy === 'public'
                        ? 'bg-[#E5C158]/20 border-[#E5C158] text-[#E5C158]'
                        : 'bg-[#111111] border-[#2A2A2A] text-[#A3A3A3]'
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
                        ? 'bg-[#E5C158]/20 border-[#E5C158] text-[#E5C158]'
                        : 'bg-[#111111] border-[#2A2A2A] text-[#A3A3A3]'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Private</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Time Capsule (Optional Unlock Date & Time) */}
            <div className="space-y-1.5 rounded-xl bg-[#111111] border border-[#2A2A2A] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-[#FAFAFA] block">
                  Time Capsule Unlock <span className="text-[#737373] font-normal">(Optional)</span>
                </label>
                {unlockAtLocal && (
                  <button
                    type="button"
                    onClick={() => setUnlockAtLocal('')}
                    className="text-[10px] font-courier text-[#A3A3A3] hover:text-[#FAFAFA]"
                  >
                    Clear
                  </button>
                )}
              </div>
              <input
                type="datetime-local"
                value={unlockAtLocal}
                min={new Date(Date.now() + 60_000).toISOString().slice(0, 16)}
                onChange={(e) => setUnlockAtLocal(e.target.value)}
                className="w-full px-3.5 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-xs font-courier text-[#FAFAFA] focus:outline-none focus:border-[#E5C158] transition-colors"
              />
              <p className="text-[11px] text-[#737373]">
                {unlockAtLocal && !Number.isNaN(Date.parse(unlockAtLocal))
                  ? `Locked until ${new Date(unlockAtLocal).toLocaleString()} (stored in UTC: ${new Date(unlockAtLocal).toISOString().replace('T', ' ').slice(0, 16)}Z). Message & media stay unreadable on the server until then.`
                  : 'Leave empty to open immediately, or pick a future date & time to seal it in a cocoon.'}
              </p>
            </div>

            {/* Voice Wings (Optional Audio Recording) */}
            <VoiceRecorder value={voiceRecording} onChange={setVoiceRecording} />

            {/* Media Attachment (Single File Only) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#FAFAFA]">
                  Attach Photo or Video <span className="text-[#737373] font-normal">(1 file only)</span>
                </label>
                <span className="font-courier text-[10px] text-[#737373]">
                  Storage used: {formatBytes(mediaList.reduce((s, m) => s + (m.compressedSize || 0), 0) + (voiceRecording?.sizeBytes || 0))} / 25 MB
                </span>
              </div>

              {mediaList.length === 0 ? (
                <label className="flex flex-col items-center justify-center p-5 rounded-xl border border-dashed border-[#2A2A2A] hover:border-[#E5C158] bg-[#111111] hover:bg-[#161616] cursor-pointer transition-colors text-center">
                  <Upload className="w-5 h-5 text-[#E5C158] mb-1.5" />
                  <span className="text-xs font-medium text-[#FAFAFA]">Click to upload 1 photo or video</span>
                  <span className="text-[11px] text-[#737373] mt-0.5">Photos auto-cutout • Videos max 25 MB / 30s</span>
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
                    <div key={m.id} className="relative rounded-xl overflow-hidden border border-[#2A2A2A] bg-[#111111] atelier-paper-dots h-56 flex items-center justify-center p-3 group">
                      {m.type === 'video' ? (
                        <video src={m.previewUrl} className="w-full h-full object-contain rounded-lg" controls />
                      ) : (
                        <img
                          src={m.previewUrl}
                          alt="Cutout upload preview"
                          className="max-h-full max-w-full object-contain drop-shadow-[0_12px_20px_rgba(244,199,82,0.18)] transition-all duration-300"
                        />
                      )}

                      {m.isUploading && (
                        <div className="absolute inset-0 bg-[#050505]/75 backdrop-blur-[2px] flex flex-col items-center justify-center text-[#FAFAFA] text-[11px] font-courier gap-2">
                          <ButterflyFlightIcon size={40} flapSpeed={0.5} />
                          <span>
                            {m.isCuttingOut
                              ? `Cutting out background (${m.cutoutProgress || 12}%)...`
                              : 'Saving cutout...'}
                          </span>
                        </div>
                      )}

                      {m.uploadError && (
                        <div className="absolute inset-0 bg-rose-900/85 flex items-center justify-center p-2 text-center text-[10px] text-white">
                          {m.uploadError}
                        </div>
                      )}

                      {!m.isUploading && !m.uploadError && (
                        <div className="absolute bottom-2 left-2 flex flex-wrap items-center gap-1.5">
                          {m.wasCutout ? (
                            <span className="px-2 py-0.5 rounded-full bg-[#E5C158] text-[#050505] font-semibold text-[10px] font-courier shadow-sm">
                              ✦ Cutout Ready
                            </span>
                          ) : m.type === 'image' ? (
                            <span className="px-2 py-0.5 rounded-full bg-rose-700/90 text-white text-[10px] font-courier shadow-sm">
                              {m.cutoutError ? `Cutout skipped` : 'Original'}
                            </span>
                          ) : null}
                          <span className="px-2 py-0.5 rounded-full bg-[#161616]/90 text-[10px] font-courier text-[#FAFAFA] border border-[#2A2A2A] shadow-sm">
                            {formatBytes(m.compressedSize)}
                          </span>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => removeMedia(m.id)}
                        title="Remove file"
                        className="absolute top-2 right-2 w-7 h-7 rounded-full bg-[#050505]/85 text-[#FAFAFA] flex items-center justify-center hover:bg-rose-600 transition-colors shadow-sm"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {statusMsg && (
              <div className="p-3.5 rounded-xl bg-[#111111] border border-[#2A2A2A] text-xs font-courier text-[#E5C158]">
                {statusMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting || (selectedTier === 'onewish' && dateAvailability === 'booked')}
              className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#E5C158] to-[#D4AF37] hover:opacity-95 disabled:opacity-50 text-[#050505] text-xs font-semibold tracking-wide transition-all shadow-md flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <ButterflyFlightIcon size={20} flapSpeed={0.48} />
                  <span>Sealing Wish...</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  <span>
                    {selectedTier === 'golden'
                      ? 'Preview & Seal Golden Wish'
                      : `Preview & Reserve ${bookingDate}`}
                  </span>
                </>
              )}
            </button>
          </form>

          {/* Right: Live Proof Preview */}
          <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-24">
            <div className="flex items-center justify-between text-xs text-[#A3A3A3]">
              <span className="font-courier uppercase tracking-widest text-[10px] flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-[#E5C158]" />
                <span>Live Preview</span>
              </span>
              <span className="font-courier text-[10px] text-[#E5C158]">
                {selectedTier === 'golden' ? 'GOLDEN EDITION' : 'SPOTLIGHT DAY'}
              </span>
            </div>

            <div className="atelier-card rounded-2xl p-6 sm:p-8 space-y-6 relative overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#2A2A2A] pb-4">
                <div>
                  <span className="font-courier text-[9px] uppercase tracking-[0.2em] text-[#E5C158] font-bold block">
                    {selectedTier === 'golden' ? 'GOLDEN WISH' : `SPOTLIGHT • ${bookingDate}`}
                  </span>
                  <div className="font-serif text-xl text-[#FAFAFA] mt-0.5">
                    For {toName || (toUsername ? `@${toUsername.replace(/^@/, '')}` : 'Someone Special')}
                  </div>
                </div>
                <div className="w-9 h-9 rounded-full atelier-seal flex items-center justify-center font-serif italic text-sm font-bold">
                  ✦
                </div>
              </div>

              {mediaList.length > 0 && (
                <div className="relative flex items-center justify-center min-h-[220px]">
                  {mediaList[0].type === 'video' ? (
                    <video src={mediaList[0].previewUrl} className="w-full max-h-[260px] object-contain rounded-xl" controls />
                  ) : mediaList[0].isUploading || mediaList[0].isCuttingOut ? (
                    <img
                      src={mediaList[0].previewUrl}
                      alt="Cutout proof preview"
                      className="max-h-[260px] w-full object-contain drop-shadow-[0_14px_26px_rgba(244,199,82,0.18)]"
                    />
                  ) : (
                    <ImageParticleDispersion
                      key={mediaList[0].previewUrl}
                      src={mediaList[0].previewUrl}
                      alt="Cutout proof preview"
                      className="w-full max-h-[260px]"
                      imgClassName="max-h-[260px] w-full object-contain drop-shadow-[0_14px_26px_rgba(244,199,82,0.18)]"
                      interactive={true}
                      autoAssemble={true}
                    />
                  )}
                </div>
              )}

              <p className="font-serif italic text-xl sm:text-2xl text-[#FAFAFA] leading-relaxed">
                “{message || 'Your message will appear here once you start typing.'}”
              </p>

              <div className="pt-4 border-t border-[#2A2A2A] flex items-center justify-between text-xs">
                <span className="text-[#A3A3A3]">
                  From <strong className="text-[#FAFAFA] font-medium">{fromName || '@you'}</strong>
                </span>
                <span className="font-courier text-[10px] uppercase tracking-wider text-[#737373]">
                  {privacy === 'public' ? 'Public Archive' : 'Private Link'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 4: RECENT PUBLIC WISHES
         ===================================================================== */}
      {recentWishes.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-8">
          <div className="flex items-end justify-between border-b border-[#2A2A2A] pb-4">
            <div>
              <span className="font-courier text-[10px] uppercase tracking-[0.22em] text-[#E5C158] font-bold block">
                RECENT WISHES
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl text-[#FAFAFA]">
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
      </motion.div>

      {/* Preview & Confirm Modal Before Sealing */}
      {showConfirmModal && (
        <div
          className="fixed inset-0 z-[9999] bg-[#050505]/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !isSubmitting && setShowConfirmModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90svh] overflow-y-auto atelier-card rounded-2xl p-6 sm:p-8 space-y-5 shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-[#2A2A2A] pb-4 gap-3">
              <div>
                <span className="font-courier text-[10px] uppercase tracking-[0.2em] text-[#E5C158] font-bold block">
                  FINAL REVIEW
                </span>
                <h3 className="font-serif text-2xl text-[#FAFAFA]">
                  Preview & Confirm Wish
                </h3>
              </div>
              {!isSubmitting && (
                <button
                  type="button"
                  onClick={() => setShowConfirmModal(false)}
                  className="w-8 h-8 rounded-full border border-[#2A2A2A] flex items-center justify-center text-[#A3A3A3] hover:text-[#E5C158]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="space-y-3 text-xs bg-[#111111] border border-[#2A2A2A] rounded-xl p-4">
              <div className="flex justify-between gap-2">
                <span className="text-[#A3A3A3]">Format:</span>
                <span className="font-medium text-[#FAFAFA]">
                  {selectedTier === 'golden'
                    ? `Golden Wish (uses 1 of ${goldenRemaining} left)`
                    : `OneWish Spotlight (${bookingDate})`}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#A3A3A3]">To:</span>
                <span className="font-medium text-[#FAFAFA]">
                  {toName || (toUsername ? `@${toUsername.replace(/^@/, '')}` : 'Someone Special')}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#A3A3A3]">From:</span>
                <span className="font-medium text-[#FAFAFA]">
                  {fromName || (currentUserProfile?.username ? `@${currentUserProfile.username}` : 'You')}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#A3A3A3]">Visibility:</span>
                <span className="font-medium text-[#FAFAFA] capitalize">{privacy}</span>
              </div>
              {unlockAtLocal && !Number.isNaN(Date.parse(unlockAtLocal)) && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#A3A3A3]">Time Capsule Unlock:</span>
                  <span className="font-medium text-[#E5C158] text-right">
                    {new Date(unlockAtLocal).toLocaleString()}
                  </span>
                </div>
              )}
            </div>

            {mediaList.length > 0 && (
              <div className="rounded-xl overflow-hidden border border-[#2A2A2A] bg-[#111111] p-3 flex items-center justify-center max-h-48">
                {mediaList[0].type === 'video' ? (
                  <video src={mediaList[0].previewUrl} className="max-h-40 rounded-lg" controls />
                ) : (
                  <img src={mediaList[0].previewUrl} alt="Confirm preview" className="max-h-40 object-contain" />
                )}
              </div>
            )}

            <blockquote className="font-serif italic text-lg text-[#FAFAFA] border-l-2 border-[#E5C158] pl-4 py-1">
              “{message || 'May our hopes outlive the stars and time itself.'}”
            </blockquote>

            <p className="text-[11px] text-rose-300 font-medium">
              Once sealed, this wish is permanent and cannot be undone.
            </p>

            {statusMsg && (
              <div className="p-3 rounded-xl bg-[#111111] border border-[#2A2A2A] text-xs font-courier text-[#E5C158]">
                {statusMsg}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 py-3 rounded-full border border-[#2A2A2A] bg-[#161616] hover:border-[#E5C158] text-[#FAFAFA] text-xs font-medium disabled:opacity-50 transition-colors"
              >
                Back to Edit
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={confirmAndSealWish}
                className="flex-1 py-3 rounded-full bg-gradient-to-r from-[#E5C158] to-[#D4AF37] hover:opacity-95 text-[#050505] text-xs font-semibold disabled:opacity-50 flex items-center justify-center gap-2 transition-opacity shadow-md"
              >
                {isSubmitting ? (
                  <>
                    <ButterflyFlightIcon size={18} flapSpeed={0.48} />
                    <span>Sealing...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Confirm & Seal Wish</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
