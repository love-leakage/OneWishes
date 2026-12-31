'use client';

/**
 * Client-Side Automatic Subject Cutout (Background Removal) for OneWishes.
 * Uses @imgly/background-removal (isnet_quint8) on universal CPU WASM,
 * with a shared progress bridge between background preload and active cutouts
 * so preload downloads never hide progress or trigger stall timeouts, and never
 * triggers dual onnxruntime singleton failures.
 */

export interface CutoutResult {
  file: File;
  previewUrl: string;
  wasCutout: boolean;
  errorReason?: string;
}

type ProgressListener = (key: string, current: number, total: number) => void;

let warmupPromise: Promise<void> | null = null;
let activeProgressListener: ProgressListener | null = null;

function loadImgFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        URL.revokeObjectURL(url);
      } catch {}
      resolve(img);
    };
    img.onerror = () => {
      try {
        URL.revokeObjectURL(url);
      } catch {}
      reject(new Error('Failed to decode image for cutout'));
    };
    img.src = url;
  });
}

async function preResizeForSegmentation(file: File, maxDim = 640): Promise<Blob> {
  const img = await loadImgFromFile(file);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return file;

  let targetW = w;
  let targetH = h;
  if (w > maxDim || h > maxDim) {
    if (w >= h) {
      targetW = maxDim;
      targetH = Math.round((h * maxDim) / w);
    } else {
      targetH = maxDim;
      targetW = Math.round((w * maxDim) / h);
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);
  return await new Promise<Blob>((resolve) => {
    canvas.toBlob((b) => resolve(b || file), 'image/png');
  });
}

/**
 * Refines alpha edges (eliminating faint background haze while preserving smooth anti-aliasing)
 * and crops excess transparent padding around the cut-out subject.
 */
async function trimAndExportTransparentWebp(
  blob: Blob,
  originalName: string
): Promise<File> {
  const url = URL.createObjectURL(blob);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Cutout decode failed'));
    el.src = url;
  }).finally(() => {
    try {
      URL.revokeObjectURL(url);
    } catch {}
  });

  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = w;
  srcCanvas.height = h;
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  if (!srcCtx) {
    return new File([blob], `${originalName}-cutout.png`, { type: 'image/png' });
  }

  srcCtx.drawImage(img, 0, 0);
  const imageData = srcCtx.getImageData(0, 0, w, h);
  const data = imageData.data;

  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  let hasOpaque = false;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      let alpha = data[idx + 3];

      if (alpha < 14) {
        data[idx + 3] = 0;
        alpha = 0;
      } else if (alpha > 238) {
        data[idx + 3] = 255;
        alpha = 255;
      }

      if (alpha > 20) {
        hasOpaque = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  srcCtx.putImageData(imageData, 0, 0);

  if (!hasOpaque || maxX <= minX || maxY <= minY) {
    minX = 0;
    minY = 0;
    maxX = w - 1;
    maxY = h - 1;
  }

  const subjectW = maxX - minX + 1;
  const subjectH = maxY - minY + 1;
  const padX = Math.round(subjectW * 0.03);
  const padY = Math.round(subjectH * 0.03);

  const cropX = Math.max(0, minX - padX);
  const cropY = Math.max(0, minY - padY);
  const cropW = Math.min(w - cropX, subjectW + padX * 2);
  const cropH = Math.min(h - cropY, subjectH + padY * 2);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = cropW;
  outCanvas.height = cropH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    return new File([blob], `${originalName}-cutout.png`, { type: 'image/png' });
  }

  outCtx.drawImage(srcCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

  const webpBlob = await new Promise<Blob | null>((resolve) =>
    outCanvas.toBlob((b) => resolve(b), 'image/webp', 0.92)
  );

  if (webpBlob && webpBlob.size > 0) {
    return new File([webpBlob], `${originalName}-cutout.webp`, {
      type: 'image/webp',
      lastModified: Date.now(),
    });
  }

  const pngBlob = await new Promise<Blob | null>((resolve) =>
    outCanvas.toBlob((b) => resolve(b), 'image/png')
  );
  const finalBlob = pngBlob || blob;
  return new File([finalBlob], `${originalName}-cutout.png`, {
    type: 'image/png',
    lastModified: Date.now(),
  });
}

function getSharedCpuConfig() {
  return {
    model: 'isnet_quint8' as const,
    device: 'cpu' as const,
    proxyToWorker: false,
    fetchArgs: { cache: 'force-cache' as RequestCache },
    output: {
      format: 'image/png' as const,
      quality: 0.92,
    },
    progress: (key: string, current: number, total: number) => {
      activeProgressListener?.(key, current, total);
    },
  };
}

/**
 * Pre-warms the segmentation WASM + ONNX model quietly when the user starts composing a wish,
 * sharing the exact same config and progress bridge so active cutouts attach seamlessly.
 */
export function warmUpCutoutEngine(): void {
  if (typeof window === 'undefined' || warmupPromise) return;
  warmupPromise = (async () => {
    try {
      const { preload } = await import('@imgly/background-removal');
      await preload(getSharedCpuConfig());
    } catch {
      warmupPromise = null;
    }
  })();
}

export async function cutoutImageSubject(
  file: File,
  onProgress?: (percent: number) => void
): Promise<CutoutResult> {
  const baseName = file.name.replace(/\.[^/.]+$/, '');

  // Skip cutout for GIFs/videos
  if (file.type.startsWith('video/') || file.type === 'image/gif') {
    return {
      file,
      previewUrl: URL.createObjectURL(file),
      wasCutout: false,
    };
  }

  let stallTimer: ReturnType<typeof setTimeout> | null = null;
  let hardTimer: ReturnType<typeof setTimeout> | null = null;

  try {
    onProgress?.(8);
    await new Promise((resolve) => setTimeout(resolve, 16));

    const resizedBlob = await preResizeForSegmentation(file, 640);
    onProgress?.(12);

    const { removeBackground } = await import('@imgly/background-removal');

    let latestPct = 12;

    const cutoutBlob = await new Promise<Blob>((resolve, reject) => {
      let settled = false;

      const finish = (ok: boolean, val: any) => {
        if (settled) return;
        settled = true;
        activeProgressListener = null;
        if (stallTimer) clearTimeout(stallTimer);
        if (hardTimer) clearTimeout(hardTimer);
        if (ok) resolve(val);
        else reject(val);
      };

      const resetStallTimer = () => {
        if (stallTimer) clearTimeout(stallTimer);
        stallTimer = setTimeout(() => {
          finish(false, new Error('Cutout download stalled'));
        }, 45000);
      };

      activeProgressListener = (key: string, current: number, total: number) => {
        resetStallTimer();
        if (total > 0) {
          let pct = latestPct;
          if (key.startsWith('fetch:')) {
            pct = Math.max(latestPct, Math.min(78, Math.round((current / total) * 66 + 12)));
          } else if (key.startsWith('compute:')) {
            pct = Math.max(latestPct, Math.min(94, Math.round((current / total) * 16 + 78)));
          }
          if (pct !== latestPct) {
            latestPct = pct;
            onProgress?.(pct);
          }
        }
      };

      resetStallTimer();
      hardTimer = setTimeout(() => {
        finish(false, new Error('Cutout processing timed out'));
      }, 180000);

      removeBackground(resizedBlob, getSharedCpuConfig())
        .then((blob) => finish(true, blob))
        .catch((err) => finish(false, err));
    });

    onProgress?.(96);
    const cutoutFile = await trimAndExportTransparentWebp(cutoutBlob, baseName);
    onProgress?.(100);

    return {
      file: cutoutFile,
      previewUrl: URL.createObjectURL(cutoutFile),
      wasCutout: true,
    };
  } catch (err: any) {
    activeProgressListener = null;
    if (stallTimer) clearTimeout(stallTimer);
    if (hardTimer) clearTimeout(hardTimer);
    console.warn('Automatic cutout fallback to original image:', err);
    return {
      file,
      previewUrl: URL.createObjectURL(file),
      wasCutout: false,
      errorReason: err?.message || 'Cutout unavailable',
    };
  }
}
