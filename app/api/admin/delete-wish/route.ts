import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { AwsClient } from 'aws4fetch';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { isAdminEmail, extractR2KeysFromMedia } from '@/lib/admin';

export const dynamic = 'force-dynamic';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arygiubgshkzlqhmdszc.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFyeWdpdWJnc2hremxxaG1kc3pjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk5MTQyODAsImV4cCI6MjEwNTQ5MDI4MH0.a6hQXXa6Ti8JzKrWdGmOjIHm931M9FIvxUWDYWHfIVA';

const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID || '345d185c9fe7e00e3d8a0a134d5e2cd0';
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID || 'bcef4664319f027b53bd0b7888c4318b';
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY || '9ec76d7157aaab298f97f006e0b2d7ed6906508223e591ef658a1f9d049ad88e';
const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME || 'onewishes-media';

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { wishId, mediaUrl } = body || {};
    if (!wishId || typeof wishId !== 'string') {
      return NextResponse.json({ error: 'Missing wishId' }, { status: 400 });
    }

    // Verify caller identity and Admin email using their Supabase JWT
    const supabaseAuthed = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    });

    const { data: userData, error: userErr } = await supabaseAuthed.auth.getUser();
    if (userErr || !userData?.user || !isAdminEmail(userData.user.email)) {
      return NextResponse.json({ error: 'Admin privileges required' }, { status: 403 });
    }

    // 1. Delete the wish row from Supabase first (verifying RLS allows deletion)
    const { data: deletedRows, error: delErr } = await supabaseAuthed
      .from('wishes')
      .delete()
      .eq('id', wishId)
      .select('id, media_url');

    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 500 });
    }

    if (!deletedRows || deletedRows.length === 0) {
      return NextResponse.json(
        {
          error:
            'Wish row was not deleted. Run admin_policy.sql in Supabase SQL Editor to grant Admin DELETE permission.',
        },
        { status: 403 }
      );
    }

    // 2. Delete associated image/video files from Cloudflare R2
    const targetMediaUrl = deletedRows[0]?.media_url || mediaUrl;
    const keys = extractR2KeysFromMedia(targetMediaUrl);
    const deletedKeys: string[] = [];

    if (keys.length > 0) {
      let r2Bucket: any = null;
      try {
        const ctx = getCloudflareContext();
        r2Bucket = (ctx?.env as any)?.R2_BUCKET;
      } catch {}

      for (const key of keys) {
        try {
          if (r2Bucket) {
            await r2Bucket.delete(key);
            deletedKeys.push(key);
          } else {
            const aws = new AwsClient({
              accessKeyId: R2_ACCESS_KEY_ID,
              secretAccessKey: R2_SECRET_ACCESS_KEY,
              service: 's3',
            });
            const targetUrl = `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${R2_BUCKET_NAME}/${key}`;
            const res = await aws.fetch(targetUrl, { method: 'DELETE' });
            if (res.ok || res.status === 204) {
              deletedKeys.push(key);
            }
          }
        } catch (r2Err) {
          console.warn(`R2 delete error for ${key}:`, r2Err);
        }
      }
    }

    return NextResponse.json({
      success: true,
      deletedWishId: wishId,
      deletedR2Keys: deletedKeys,
    });
  } catch (err: any) {
    console.error('Admin delete wish error:', err);
    return NextResponse.json({ error: err?.message || 'Delete failed' }, { status: 500 });
  }
}
