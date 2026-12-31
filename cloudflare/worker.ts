import { AwsClient } from 'aws4fetch';
import { isAdminEmail, extractR2KeysFromMedia } from '../lib/admin';

interface Env {
  ASSETS: { fetch: (input: Request | URL | string, init?: RequestInit) => Promise<Response> };
  R2_BUCKET?: {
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

async function handleGallery(env: Env): Promise<Response> {
  try {
    const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
    const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;

    const endpoint =
      `${supabaseUrl}/rest/v1/wishes` +
      `?select=id,sender_username,tier,from_name,to_name,to_username,message,media_url,media_type,privacy,slug,likes_count,created_at` +
      `&privacy=eq.public&order=created_at.desc&limit=60`;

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
      const ext = filename.split('.').pop() || 'webp';
      const cleanExt = ext.replace(/[^a-zA-Z0-9]/g, '');
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${cleanExt}`;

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
        publicUrl: `${publicBaseUrl}/${fileName}`,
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

    const targetMediaUrl = deletedRows[0]?.media_url || mediaUrl;
    const keys = extractR2KeysFromMedia(targetMediaUrl);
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
