/**
 * Client-Side Automatic Subject Cutout (Background Removal) for OneWishes.
 * Uses @imgly/background-removal (isnet_quint8) locally in the browser,
 * trims excess transparent whitespace so the cutout fills the stage,
 * and exports an optimized transparent RGBA WebP/PNG File.
 */

export interface CutoutResult {
  file: File;
  previewUrl: string;
  wasCutout: boolean;
}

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

async function preResizeForSegmentation(file: File, maxDim = 960): Promise<Blob> {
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

  ctx.drawImage(img, 0, 0, targetW, targetH);
  return await new Promise<Blob>((resolve) => {
    canvas.toBlob((b) => resolve(b || file), 'image/png');
  });
}

/**
 * Crops excess transparent padding around the cut-out subject while keeping
 * a soft 4% breathing margin so the cutout fills the display cleanly.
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
  const data = srcCtx.getImageData(0, 0, w, h).data;

  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  let hasOpaque = false;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const alpha = data[(y * w + x) * 4 + 3];
      if (alpha > 18) {
        hasOpaque = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // If the entire image was somehow wiped or full frame, keep original bounds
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
    outCanvas.toBlob((b) => resolve(b), 'image/webp', 0.9)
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

  try {
    onProgress?.(10);
    // Yield to browser UI before starting segmentation
    await new Promise((resolve) => setTimeout(resolve, 0));

    // 480px max segmentation size runs ~4x faster on mobile/low-end CPUs without freezing UI
    const resizedBlob = await preResizeForSegmentation(file, 480);

    const { removeBackground } = await import('@imgly/background-removal');

    // Run in Web Worker (proxyToWorker: true) so typing/scrolling never freezes, with 18s safety timeout
    const cutoutBlob = await Promise.race<Blob>([
      removeBackground(resizedBlob, {
        model: 'isnet_quint8',
        device: 'cpu',
        proxyToWorker: true,
        output: {
          format: 'image/png',
          quality: 0.9,
        },
        progress: (_key: string, current: number, total: number) => {
          if (total > 0) {
            const pct = Math.min(92, Math.max(15, Math.round((current / total) * 80 + 12)));
            onProgress?.(pct);
          }
        },
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Cutout processing timed out')), 18000)
      ),
    ]);

    onProgress?.(95);
    const cutoutFile = await trimAndExportTransparentWebp(cutoutBlob, baseName);
    onProgress?.(100);

    return {
      file: cutoutFile,
      previewUrl: URL.createObjectURL(cutoutFile),
      wasCutout: true,
    };
  } catch (err) {
    console.warn('Automatic cutout fallback to original image:', err);
    return {
      file,
      previewUrl: URL.createObjectURL(file),
      wasCutout: false,
    };
  }
}
