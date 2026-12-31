import { AwsClient } from 'aws4fetch';
import { isAdminEmail, extractR2KeysFromMedia } from '../lib/admin';

interface Env {
  ASSETS: { fetch: (input: Request | URL | string, init?: RequestInit) => Promise<Response> };
  R2_BUCKET?: {
    get: (key: string) => Promise<{ body: ReadableStream; httpMetadata?: { contentType?: string } } | null>;
    put: (key: string, value: ArrayBuffer | ReadableStream | string, options?: any) => Promise<any>;
    delete: (key: string) => Promise<void>;
  };
  R2_ACCOUNT_ID?: string;
  R2_ACCESS_KEY_ID?: string;
  R2_SECRET_ACCESS_KEY?: string;
  R2_BUCKET_NAME?: string;
  NEXT_PUBLIC_R2_PUBLIC_URL?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_ANON_KEY?: string;
  RESEND_API_KEY?: string;
}

const DEFAULT_SUPABASE_URL = 'https://arygiubgshkzlqhmdszc.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFyeWdpdWJnc2hremxxaG1kc3pjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk5MTQyODAsImV4cCI6MjEwNTQ5MDI4MH0.a6hQXXa6Ti8JzKrWdGmOjIHm931M9FIvxUWDYWHfIVA';

const DEFAULT_R2_ACCOUNT_ID = '345d185c9fe7e00e3d8a0a134d5e2cd0';
const DEFAULT_R2_ACCESS_KEY_ID = 'bcef4664319f027b53bd0b7888c4318b';
const DEFAULT_R2_SECRET_ACCESS_KEY =
  '9ec76d7157aaab298f97f006e0b2d7ed6906508223e591ef658a1f9d049ad88e';
const DEFAULT_R2_BUCKET_NAME = 'onewishes-media';
const DEFAULT_R2_PUBLIC_URL = 'https://pub-0352e4f2bd9f47b09ea1e45720a8a004.r2.dev';

function json(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
}

async function getSupabaseUser(supabaseUrl: string, anonKey: string, token: string) {
  const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) return null;
  return await res.json().catch(() => null);
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function createSignedMediaUrl(key: string, secret: string, ttlSeconds = 900): Promise<string> {
  const cleanKey = key.replace(/^r2:\/\//, '').replace(/^\/+/, '');
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = await hmacSha256Hex(secret, `${cleanKey}:${exp}`);
  return `/api/media?key=${encodeURIComponent(cleanKey)}&exp=${exp}&sig=${sig}`;
}

async function signWishMediaUrls(
  wish: Record<string, any>,
  secret: string,
  publicBaseUrl: string
): Promise<Record<string, any>> {
  const resolveUrl = async (raw: string): Promise<string> => {
    if (!raw) return raw;
    if (raw.startsWith('r2://')) {
      return createSignedMediaUrl(raw, secret);
    }
    if (raw.startsWith(publicBaseUrl)) {
      const key = raw.slice(publicBaseUrl.length).replace(/^\/+/, '');
      if (key.startsWith('sealed/')) {
        return createSignedMediaUrl(key, secret);
      }
    }
    return raw;
  };

  const out = { ...wish };
  if (typeof out.voice_url === 'string' && out.voice_url) {
    out.voice_url = await resolveUrl(out.voice_url);
  }
  if (typeof out.media_url === 'string' && out.media_url) {
    const trimmed = out.media_url.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          const signed = await Promise.all(
            parsed.map(async (item: any) =>
              item && typeof item.url === 'string'
                ? { ...item, url: await resolveUrl(item.url) }
                : item
            )
          );
          out.media_url = JSON.stringify(signed);
        }
      } catch {
        out.media_url = await resolveUrl(out.media_url);
      }
    } else {
      out.media_url = await resolveUrl(out.media_url);
    }
  }
  return out;
}

async function handleMedia(url: URL, env: Env): Promise<Response> {
  const key = url.searchParams.get('key') || '';
  const expStr = url.searchParams.get('exp') || '';
  const sig = url.searchParams.get('sig') || '';
  const exp = Number(expStr);

  if (!key || !sig || !Number.isFinite(exp) || Math.floor(Date.now() / 1000) > exp) {
    return new Response('Signed media URL expired or invalid', { status: 403 });
  }

  const secret = env.R2_SECRET_ACCESS_KEY || DEFAULT_R2_SECRET_ACCESS_KEY;
  const expectedSig = await hmacSha256Hex(secret, `${key}:${exp}`);
  if (sig !== expectedSig) {
    return new Response('Invalid media signature', { status: 403 });
  }

  try {
    if (env.R2_BUCKET) {
      const obj = await env.R2_BUCKET.get(key);
      if (!obj) return new Response('Media not found', { status: 404 });
      return new Response(obj.body, {
        status: 200,
        headers: {
          'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream',
          'Cache-Control': 'private, max-age=300',
        },
      });
    }

    const accountId = env.R2_ACCOUNT_ID || DEFAULT_R2_ACCOUNT_ID;
    const accessKeyId = env.R2_ACCESS_KEY_ID || DEFAULT_R2_ACCESS_KEY_ID;
    const bucketName = env.R2_BUCKET_NAME || DEFAULT_R2_BUCKET_NAME;
    const aws = new AwsClient({ accessKeyId, secretAccessKey: secret, service: 's3' });
    const r2Res = await aws.fetch(`https://${accountId}.r2.cloudflarestorage.com/${bucketName}/${key}`);
    if (!r2Res.ok) return new Response('Media not found', { status: r2Res.status });

    return new Response(r2Res.body, {
      status: 200,
      headers: {
        'Content-Type': r2Res.headers.get('Content-Type') || 'application/octet-stream',
        'Cache-Control': 'private, max-age=300',
      },
    });
  } catch {
    return new Response('Failed to load media', { status: 500 });
  }
}

async function handleWish(url: URL, env: Env): Promise<Response> {
  try {
    const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
    const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;
    const secret = env.R2_SECRET_ACCESS_KEY || DEFAULT_R2_SECRET_ACCESS_KEY;
    const publicBaseUrl = env.NEXT_PUBLIC_R2_PUBLIC_URL || DEFAULT_R2_PUBLIC_URL;

    const slug = url.searchParams.get('slug')?.trim() || '';
    const username = url.searchParams.get('username')?.trim() || '';
    const countParam = url.searchParams.get('count');
    const count = countParam ? Number(countParam) : null;

    let rawWish: Record<string, any> | null = null;

    // 1. Try SECURITY DEFINER RPC first (works even when RLS blocks locked wishes)
    const rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/get_wish_capsule`, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        target_slug: slug || null,
        target_username: username || null,
        target_count: Number.isFinite(count) ? count : null,
      }),
    });

    if (rpcRes.ok) {
      const rpcData: any = await rpcRes.json().catch(() => null);
      if (rpcData && rpcData.found && rpcData.wish) {
        rawWish = rpcData.wish;
      } else if (rpcData && rpcData.found === false) {
        return json({ found: false, wish: null }, 404, { 'Cache-Control': 'no-store' });
      }
    }

    // 2. Fallback to direct REST lookup if RPC is not yet deployed
    if (!rawWish) {
      let endpoint = '';
      if (slug) {
        endpoint = `${supabaseUrl}/rest/v1/wishes?select=*&slug=eq.${encodeURIComponent(slug)}&limit=1`;
      } else if (username && Number.isFinite(count) && (count as number) > 0) {
        endpoint =
          `${supabaseUrl}/rest/v1/wishes?select=*&sender_username=ilike.${encodeURIComponent(username)}` +
          `&tier=eq.golden&order=created_at.asc&offset=${(count as number) - 1}&limit=1`;
      } else {
        return json({ found: false, error: 'Missing wish identifier' }, 400);
      }

      const res = await fetch(endpoint, {
        headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
      });
      if (res.ok) {
        const rows: any = await res.json().catch(() => []);
        if (Array.isArray(rows) && rows[0]) {
          rawWish = rows[0];
        }
      }
    }

    if (!rawWish) {
      return json({ found: false, wish: null }, 404, { 'Cache-Control': 'no-store' });
    }

    const nowMs = Date.now();
    const unlockMs = rawWish.unlock_at ? Date.parse(rawWish.unlock_at) : NaN;
    const isLocked = Number.isFinite(unlockMs) && nowMs < unlockMs;

    if (isLocked) {
      return json(
        {
          found: true,
          locked: true,
          serverNow: new Date(nowMs).toISOString(),
          wish: {
            id: rawWish.id,
            slug: rawWish.slug,
            tier: rawWish.tier,
            sender_username: rawWish.sender_username,
            from_name: rawWish.from_name,
            to_name: rawWish.to_name,
            to_username: rawWish.to_username,
            unlock_at: rawWish.unlock_at,
            voice_waveform: rawWish.voice_waveform || null,
            privacy: rawWish.privacy,
            likes_count: rawWish.likes_count || 0,
            created_at: rawWish.created_at,
          },
        },
        200,
        { 'Cache-Control': 'no-store' }
      );
    }

    const signedWish = await signWishMediaUrls(rawWish, secret, publicBaseUrl);
    return json(
      {
        found: true,
        locked: false,
        serverNow: new Date(nowMs).toISOString(),
        wish: signedWish,
      },
      200,
      { 'Cache-Control': 'no-store' }
    );
  } catch (err: any) {
    return json({ found: false, error: err?.message || 'Wish lookup failed' }, 500);
  }
}

async function handleGallery(env: Env): Promise<Response> {
  try {
    const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
    const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;
    const nowIso = new Date().toISOString();

    const endpoint =
      `${supabaseUrl}/rest/v1/wishes` +
      `?select=id,sender_username,tier,from_name,to_name,to_username,message,media_url,media_type,privacy,slug,likes_count,created_at,unlock_at,voice_waveform` +
      `&privacy=eq.public&or=(unlock_at.is.null,unlock_at.lte.${encodeURIComponent(nowIso)})&order=created_at.desc&limit=60`;

    const res = await fetch(endpoint, {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
    });

    if (!res.ok) {
      const errText = await res.text();
      return json({ wishes: [], error: errText || 'Supabase query failed' }, 500);
    }

    const wishes = await res.json();
    return json(
      { wishes: Array.isArray(wishes) ? wishes : [] },
      200,
      {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      }
    );
  } catch (err: any) {
    return json({ wishes: [], error: err?.message || 'Unknown error' }, 500);
  }
}

async function handleUpload(req: Request, url: URL, env: Env): Promise<Response> {
  const accountId = env.R2_ACCOUNT_ID || DEFAULT_R2_ACCOUNT_ID;
  const accessKeyId = env.R2_ACCESS_KEY_ID || DEFAULT_R2_ACCESS_KEY_ID;
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY || DEFAULT_R2_SECRET_ACCESS_KEY;
  const bucketName = env.R2_BUCKET_NAME || DEFAULT_R2_BUCKET_NAME;
  const publicBaseUrl = env.NEXT_PUBLIC_R2_PUBLIC_URL || DEFAULT_R2_PUBLIC_URL;

  if (req.method === 'GET') {
    try {
      const filename = url.searchParams.get('filename') || 'upload.webp';
      const contentType = url.searchParams.get('type') || 'image/webp';
      const isSealed = url.searchParams.get('sealed') === '1';
      const ext = filename.split('.').pop() || 'webp';
      const cleanExt = ext.replace(/[^a-zA-Z0-9]/g, '');
      const baseName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${cleanExt}`;
      const fileName = isSealed ? `sealed/${baseName}` : baseName;

      const aws = new AwsClient({
        accessKeyId,
        secretAccessKey,
        service: 's3',
      });

      const targetUrl = `https://${accountId}.r2.cloudflarestorage.com/${bucketName}/${fileName}`;
      const signedReq = await aws.sign(targetUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': contentType,
        },
        aws: { signQuery: true },
      });

      return json({
        uploadUrl: signedReq.url,
        publicUrl: isSealed ? `r2://${fileName}` : `${publicBaseUrl}/${fileName}`,
        r2Key: fileName,
        filename: fileName,
      });
    } catch (error: any) {
      return json({ error: error?.message || 'Presign failed' }, 500);
    }
  }

  if (req.method === 'POST') {
    try {
      const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
      const contentLenHeader = req.headers.get('content-length');
      if (contentLenHeader && Number(contentLenHeader) > MAX_UPLOAD_BYTES) {
        return json({ error: 'File exceeds 25 MB Free Tier limit' }, 413);
      }

      let arrayBuffer: ArrayBuffer;
      let fileName: string;
      let contentType = 'image/jpeg';

      const reqContentType = req.headers.get('content-type') || '';

      if (reqContentType.includes('multipart/form-data')) {
        const formData = await req.formData();
        const file = formData.get('file') as File | null;
        if (!file) {
          return json({ error: 'No file provided in form data' }, 400);
        }
        if (file.size > MAX_UPLOAD_BYTES) {
          return json({ error: 'File exceeds 25 MB Free Tier limit' }, 413);
        }
        arrayBuffer = await file.arrayBuffer();
        contentType = file.type || 'image/jpeg';
        const origName = file.name || 'image.jpg';
        const ext = origName.split('.').pop() || (contentType.includes('webp') ? 'webp' : 'jpg');
        const cleanExt = ext.replace(/[^a-zA-Z0-9]/g, '');
        fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${cleanExt}`;
      } else {
        const filenameParam = url.searchParams.get('filename') || 'upload.jpg';
        contentType = url.searchParams.get('type') || reqContentType || 'application/octet-stream';
        arrayBuffer = await req.arrayBuffer();
        const ext = filenameParam.split('.').pop() || 'jpg';
        const cleanExt = ext.replace(/[^a-zA-Z0-9]/g, '');
        fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${cleanExt}`;
      }

      if (arrayBuffer.byteLength === 0) {
        return json({ error: 'Uploaded file is empty' }, 400);
      }
      if (arrayBuffer.byteLength > MAX_UPLOAD_BYTES) {
        return json({ error: 'File exceeds 25 MB Free Tier limit' }, 413);
      }

      if (env.R2_BUCKET) {
        await env.R2_BUCKET.put(fileName, arrayBuffer, {
          httpMetadata: { contentType },
        });
        return json({ url: `${publicBaseUrl}/${fileName}`, filename: fileName });
      }

      const aws = new AwsClient({
        accessKeyId,
        secretAccessKey,
        service: 's3',
      });

      const r2Res = await aws.fetch(
        `https://${accountId}.r2.cloudflarestorage.com/${bucketName}/${fileName}`,
        {
          method: 'PUT',
          body: arrayBuffer,
          headers: { 'Content-Type': contentType },
        }
      );

      if (!r2Res.ok) {
        const errorText = await r2Res.text();
        throw new Error(`R2 upload failed: ${r2Res.status} ${errorText}`);
      }

      return json({ url: `${publicBaseUrl}/${fileName}`, filename: fileName });
    } catch (error: any) {
      return json({ error: error?.message || String(error) }, 500);
    }
  }

  if (req.method === 'DELETE') {
    try {
      const rawUrl = url.searchParams.get('url');
      const filenameParam = url.searchParams.get('filename');

      let key: string | null = filenameParam;
      if (!key && rawUrl) {
        try {
          key = new URL(rawUrl).pathname.replace(/^\/+/, '');
        } catch {
          key = rawUrl.split('/').pop() || null;
        }
      }

      if (!key) {
        return json({ error: 'No filename or url provided' }, 400);
      }

      const cleanKey = key.replace(/[^a-zA-Z0-9.\-_]/g, '');

      if (env.R2_BUCKET) {
        await env.R2_BUCKET.delete(cleanKey);
        return json({ success: true, deleted: cleanKey });
      }

      const aws = new AwsClient({
        accessKeyId,
        secretAccessKey,
        service: 's3',
      });

      const r2Res = await aws.fetch(
        `https://${accountId}.r2.cloudflarestorage.com/${bucketName}/${cleanKey}`,
        { method: 'DELETE' }
      );

      if (!r2Res.ok && r2Res.status !== 204 && r2Res.status !== 404) {
        const errorText = await r2Res.text();
        throw new Error(`R2 delete failed: ${r2Res.status} ${errorText}`);
      }

      return json({ success: true, deleted: cleanKey });
    } catch (error: any) {
      return json({ error: error?.message || String(error) }, 500);
    }
  }

  return json({ error: 'Method not allowed' }, 405);
}

async function handleWelcomeEmail(req: Request, env: Env): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return json({ error: 'Unauthorized' }, 401);
    }

    const body: any = await req.json().catch(() => ({}));
    const username = typeof body?.username === 'string' ? body.username.trim() : '';

    const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
    const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;

    const user = await getSupabaseUser(supabaseUrl, anonKey, token);
    if (!user?.email) {
      return json({ error: 'User email unavailable' }, 400);
    }

    const resendKey = env.RESEND_API_KEY;
    if (!resendKey) {
      return json({ error: 'Email service not configured' }, 500);
    }

    const handleDisplay = username ? `@${username}` : 'Friend';
    const profileUrl = username ? `https://onewishes.com/${username}` : 'https://onewishes.com';

    const html = `
      <div style="background-color:#FBF9F5;padding:40px 20px;font-family:Georgia,serif;color:#181614;">
        <div style="max-width:560px;margin:0 auto;background-color:#FFFFFF;border:1px solid #E4DDD0;border-radius:16px;padding:36px;">
          <p style="font-family:monospace;font-size:11px;letter-spacing:0.2em;text-transform:uppercase;color:#B5892E;margin:0 0 12px 0;">
            ONEWISHES • PERMANENT WISHES
          </p>
          <h1 style="font-size:28px;font-weight:normal;margin:0 0 16px 0;color:#181614;">
            Welcome, ${handleDisplay}.
          </h1>
          <p style="font-family:sans-serif;font-size:14px;line-height:1.7;color:#6B655D;margin:0 0 20px 0;">
            Your permanent handle has been saved in the OneWishes archive. In a world of disposable messages, your account holds <strong>3 lifetime Golden Wishes</strong>—reserved only for the people who matter most.
          </p>
          <div style="margin:28px 0;">
            <a href="${profileUrl}" style="display:inline-block;background-color:#181614;color:#FBF9F5;text-decoration:none;font-family:sans-serif;font-size:13px;font-weight:600;padding:12px 24px;border-radius:9999px;">
              Open Your Permanent Page →
            </a>
          </div>
          <p style="font-family:sans-serif;font-size:12px;color:#9B948B;border-top:1px solid #E4DDD0;padding-top:16px;margin:24px 0 0 0;">
            Sent with care from welcome@onewishes.com • <a href="https://onewishes.com" style="color:#B5892E;text-decoration:none;">onewishes.com</a>
          </p>
        </div>
      </div>
    `;

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'OneWishes <welcome@onewishes.com>',
        to: [user.email],
        subject: 'Welcome to OneWishes — Your Permanent Archive Awaits',
        html,
      }),
    });

    const resendData: any = await resendRes.json();
    if (!resendRes.ok) {
      return json({ error: resendData?.message || 'Resend failed' }, 500);
    }

    return json({ success: true, id: resendData?.id });
  } catch (err: any) {
    return json({ error: err?.message || 'Internal error' }, 500);
  }
}

async function handleAdminDeleteWish(req: Request, env: Env): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return json({ error: 'Unauthorized' }, 401);
    }

    const body: any = await req.json().catch(() => null);
    const { wishId, mediaUrl } = body || {};
    if (!wishId || typeof wishId !== 'string') {
      return json({ error: 'Missing wishId' }, 400);
    }

    const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
    const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;

    const user = await getSupabaseUser(supabaseUrl, anonKey, token);
    if (!user || !isAdminEmail(user.email)) {
      return json({ error: 'Admin privileges required' }, 403);
    }

    let targetMediaUrl = mediaUrl || null;
    let targetVoiceUrl: string | null = null;
    let deletedSuccessfully = false;

    // 1. Try atomic admin_delete_wish RPC first (clears bookings/likes/wish safely)
    const rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/admin_delete_wish`, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ target_wish_id: wishId }),
    });

    if (rpcRes.ok) {
      const rpcData: any = await rpcRes.json().catch(() => null);
      if (rpcData?.deleted) {
        deletedSuccessfully = true;
        targetMediaUrl = rpcData.media_url || targetMediaUrl;
        targetVoiceUrl = rpcData.voice_url || null;
      }
    }

    // 2. Fallback to direct REST delete (clearing FK dependencies first)
    if (!deletedSuccessfully) {
      await fetch(`${supabaseUrl}/rest/v1/onewish_bookings?wish_id=eq.${encodeURIComponent(wishId)}`, {
        method: 'DELETE',
        headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
      }).catch(() => {});

      await fetch(`${supabaseUrl}/rest/v1/wish_likes?wish_id=eq.${encodeURIComponent(wishId)}`, {
        method: 'DELETE',
        headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
      }).catch(() => {});

      const delRes = await fetch(
        `${supabaseUrl}/rest/v1/wishes?id=eq.${encodeURIComponent(wishId)}`,
        {
          method: 'DELETE',
          headers: {
            apikey: anonKey,
            Authorization: `Bearer ${token}`,
            Prefer: 'return=representation',
          },
        }
      );

      if (!delRes.ok) {
        const errText = await delRes.text();
        return json({ error: errText || 'Supabase delete failed' }, 500);
      }

      const deletedRows: any[] = await delRes.json();
      if (!Array.isArray(deletedRows) || deletedRows.length === 0) {
        return json(
          {
            error:
              'Wish row was not deleted. Run admin_policy.sql in Supabase SQL Editor to grant Admin DELETE permission.',
          },
          403
        );
      }
      targetMediaUrl = deletedRows[0]?.media_url || targetMediaUrl;
      targetVoiceUrl = deletedRows[0]?.voice_url || null;
    }

    const keys = [
      ...extractR2KeysFromMedia(targetMediaUrl),
      ...extractR2KeysFromMedia(targetVoiceUrl),
    ];
    const deletedKeys: string[] = [];

    if (keys.length > 0) {
      const accountId = env.R2_ACCOUNT_ID || DEFAULT_R2_ACCOUNT_ID;
      const accessKeyId = env.R2_ACCESS_KEY_ID || DEFAULT_R2_ACCESS_KEY_ID;
      const secretAccessKey = env.R2_SECRET_ACCESS_KEY || DEFAULT_R2_SECRET_ACCESS_KEY;
      const bucketName = env.R2_BUCKET_NAME || DEFAULT_R2_BUCKET_NAME;

      for (const key of keys) {
        try {
          if (env.R2_BUCKET) {
            await env.R2_BUCKET.delete(key);
            deletedKeys.push(key);
          } else {
            const aws = new AwsClient({
              accessKeyId,
              secretAccessKey,
              service: 's3',
            });
            const res = await aws.fetch(
              `https://${accountId}.r2.cloudflarestorage.com/${bucketName}/${key}`,
              { method: 'DELETE' }
            );
            if (res.ok || res.status === 204) {
              deletedKeys.push(key);
            }
          }
        } catch (r2Err) {
          console.warn(`R2 delete error for ${key}:`, r2Err);
        }
      }
    }

    return json({
      success: true,
      deletedWishId: wishId,
      deletedR2Keys: deletedKeys,
    });
  } catch (err: any) {
    return json({ error: err?.message || 'Delete failed' }, 500);
  }
}

async function serveStaticShell(req: Request, env: Env, assetPath: string): Promise<Response> {
  const targetUrl = new URL(assetPath, req.url);
  targetUrl.search = new URL(req.url).search;
  return env.ASSETS.fetch(targetUrl.toString());
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;

    // 1. Lightweight Edge API routes (< 1ms CPU)
    if (path === '/api/wish') {
      return handleWish(url, env);
    }
    if (path === '/api/media') {
      return handleMedia(url, env);
    }
    if (path === '/api/gallery') {
      return handleGallery(env);
    }
    if (path === '/api/upload') {
      return handleUpload(req, url, env);
    }
    if (path === '/api/welcome-email') {
      return handleWelcomeEmail(req, env);
    }
    if (path === '/api/admin/delete-wish') {
      return handleAdminDeleteWish(req, env);
    }

    // 2. Fast-drop bot/scanner probes without touching asset routing
    if (
      path.startsWith('/.') ||
      path.startsWith('/wp-') ||
      path.startsWith('/_next/') ||
      /\.(php|env|asp|aspx|jsp|cgi|ini|sql|map|xml|png|jpg|jpeg|webp|svg|ico|css|js|woff2?)$/i.test(
        path
      )
    ) {
      return new Response('Not Found', { status: 404 });
    }

    // 3. Static SPA fallback routing for dynamic client pages
    const isTxt = path.endsWith('.txt');
    const cleanPath = isTxt ? path.slice(0, -4) : path.replace(/\/+$/, '') || '/';
    const segments = cleanPath.split('/').filter(Boolean);

    // /w/[slug] or /w/[slug].txt
    if (segments.length === 2 && segments[0] === 'w') {
      return serveStaticShell(req, env, isTxt ? '/w/_.txt' : '/w/_');
    }

    // /goldenwish/[username]/[count] or .txt
    if (segments.length === 3 && segments[0] === 'goldenwish') {
      return serveStaticShell(
        req,
        env,
        isTxt ? '/goldenwish/_/_.txt' : '/goldenwish/_/_'
      );
    }

    // /[id] (single-segment handle @user or date YYYY-MM-DD) or .txt
    if (segments.length === 1) {
      return serveStaticShell(req, env, isTxt ? '/_.txt' : '/_');
    }

    const notFoundRes = await serveStaticShell(req, env, '/404');
    return new Response(notFoundRes.body, {
      status: 404,
      headers: notFoundRes.headers,
    });
  },
};
