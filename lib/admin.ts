export const ADMIN_EMAIL = 'onewishes.com@gmail.com';

export function isAdminEmail(email?: string | null): boolean {
  return (email || '').trim().toLowerCase() === ADMIN_EMAIL;
}

/**
 * Extracts Cloudflare R2 object keys from a wish's media_url field
 * (supports both single URL string and JSON array of media objects/URLs).
 */
export function extractR2KeysFromMedia(mediaUrl?: string | null): string[] {
  if (!mediaUrl) return [];

  const urls: string[] = [];
  const trimmed = mediaUrl.trim();

  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          const u = typeof item === 'string' ? item : item?.url;
          if (typeof u === 'string' && u.startsWith('http')) {
            urls.push(u);
          }
        }
      }
    } catch {}
  } else if (trimmed.startsWith('http')) {
    urls.push(trimmed);
  }

  const keys: string[] = [];
  if (trimmed.startsWith('r2://')) {
    const key = trimmed.slice(5).replace(/^\/+/, '');
    if (key) keys.push(key);
  }
  for (const rawUrl of urls) {
    try {
      if (rawUrl.startsWith('r2://')) {
        const key = rawUrl.slice(5).replace(/^\/+/, '');
        if (key) keys.push(key);
        continue;
      }
      const u = new URL(rawUrl);
      // Only delete objects hosted on our R2 public bucket or r2.dev
      if (u.hostname.includes('r2.dev') || u.hostname.includes('r2.cloudflarestorage.com')) {
        const key = decodeURIComponent(u.pathname.replace(/^\/+/, ''));
        if (key) keys.push(key);
      }
    } catch {}
  }

  return keys;
}
