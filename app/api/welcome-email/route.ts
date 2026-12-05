import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getCloudflareContext } from '@opennextjs/cloudflare';

export const dynamic = 'force-dynamic';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://arygiubgshkzlqhmdszc.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFyeWdpdWJnc2hremxxaG1kc3pjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk5MTQyODAsImV4cCI6MjEwNTQ5MDI4MH0.a6hQXXa6Ti8JzKrWdGmOjIHm931M9FIvxUWDYWHfIVA';

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const username = typeof body?.username === 'string' ? body.username.trim() : '';

    // Verify authenticated user
    const supabaseAuthed = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: userData, error: userErr } = await supabaseAuthed.auth.getUser();
    if (userErr || !userData?.user?.email) {
      return NextResponse.json({ error: 'User email unavailable' }, { status: 400 });
    }

    let resendKey = process.env.RESEND_API_KEY;
    if (!resendKey) {
      try {
        const ctx = getCloudflareContext();
        resendKey = (ctx?.env as any)?.RESEND_API_KEY;
      } catch {}
    }

    if (!resendKey) {
      console.warn('RESEND_API_KEY is missing in environment');
      return NextResponse.json({ error: 'Email service not configured' }, { status: 500 });
    }

    const recipientEmail = userData.user.email;
    const handleDisplay = username ? `@${username}` : 'Friend';
    const profileUrl = username ? `https://onewishes.com/${username}` : 'https://onewishes.com';

    const html = `
      <div style="background-color:#FBF9F5;padding:40px 20px;font-family:Georgia,serif;color:#181614;">
        <div style="max-width:560px;margin:0 auto;background-color:#FFFFFF;border:1px solid #E4DDD0;border-radius:16px;padding:36px;">
          <p style="font-family:monospace;font-size:11px;letter-spacing:0.2em;text-transform:uppercase;color:#B5892E;margin:0 0 12px 0;">
            ONEWISHES • ATELIER OF PERMANENCE
          </p>
          <h1 style="font-size:28px;font-weight:normal;margin:0 0 16px 0;color:#181614;">
            Welcome, ${handleDisplay}.
          </h1>
          <p style="font-family:sans-serif;font-size:14px;line-height:1.7;color:#6B655D;margin:0 0 20px 0;">
            Your permanent handle has been inscribed into the OneWishes archive. In a world of disposable messages, your account holds <strong>3 lifetime Golden Wishes</strong>—reserved only for the people who matter most.
          </p>
          <div style="margin:28px 0;">
            <a href="${profileUrl}" style="display:inline-block;background-color:#181614;color:#FBF9F5;text-decoration:none;font-family:sans-serif;font-size:13px;font-weight:600;padding:12px 24px;border-radius:9999px;">
              Open Your Permanent Folio →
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
        to: [recipientEmail],
        subject: 'Welcome to OneWishes — Your Permanent Archive Awaits',
        html,
      }),
    });

    const resendData = await resendRes.json();
    if (!resendRes.ok) {
      console.error('Resend welcome email error:', resendData);
      return NextResponse.json({ error: resendData?.message || 'Resend failed' }, { status: 500 });
    }

    return NextResponse.json({ success: true, id: resendData?.id });
  } catch (err: any) {
    console.error('Welcome email error:', err);
    return NextResponse.json({ error: err?.message || 'Internal error' }, { status: 500 });
  }
}
