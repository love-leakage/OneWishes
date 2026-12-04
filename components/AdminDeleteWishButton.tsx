'use client';

import React, { useEffect, useState } from 'react';
import { Trash2, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { isAdminEmail } from '@/lib/admin';
import { sounds } from '@/lib/sounds';

interface AdminDeleteWishButtonProps {
  wishId: string;
  mediaUrl?: string | null;
  onDeleted?: (wishId: string) => void;
  redirectTo?: string;
  compact?: boolean;
}

export function AdminDeleteWishButton({
  wishId,
  mediaUrl,
  onDeleted,
  redirectTo,
  compact = false,
}: AdminDeleteWishButtonProps) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (mounted) {
        setIsAdmin(isAdminEmail(session?.user?.email));
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setIsAdmin(isAdminEmail(session?.user?.email));
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  if (!isAdmin || !wishId) return null;

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (deleting) return;

    const ok = window.confirm('Admin: Permanently delete this wish and its uploaded media?');
    if (!ok) return;

    setDeleting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error('Admin session expired. Please sign in again.');
      }

      const res = await fetch('/api/admin/delete-wish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ wishId, mediaUrl }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to delete wish');
      }

      sounds.playTypewriterStrike();

      // Clear local cached wish lists so deleted item never lingers
      try {
        sessionStorage.removeItem('onewishes_gallery_cache');
        Object.keys(sessionStorage).forEach((k) => {
          if (k.startsWith('onewishes_today_') || k.startsWith('onewishes_received_') || k.startsWith('onewishes_sent_')) {
            sessionStorage.removeItem(k);
          }
        });
      } catch {}

      if (onDeleted) {
        onDeleted(wishId);
      } else if (redirectTo && typeof window !== 'undefined') {
        window.location.href = redirectTo;
      }
    } catch (err: any) {
      alert(err?.message || 'Delete failed');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleDelete}
      disabled={deleting}
      title="Admin Delete Wish & Media"
      className={`inline-flex items-center gap-1.5 rounded-full border border-[#8C2323]/30 bg-white/90 hover:bg-[#8C2323] text-[#8C2323] hover:text-white transition-colors shadow-sm disabled:opacity-50 ${
        compact ? 'px-2.5 py-1 text-[11px]' : 'px-3.5 py-1.5 text-xs font-medium'
      }`}
    >
      {deleting ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      ) : (
        <Trash2 className="w-3.5 h-3.5" />
      )}
      <span>{deleting ? 'Deleting...' : 'Delete'}</span>
    </button>
  );
}
