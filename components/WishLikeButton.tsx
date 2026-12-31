'use client';

import React, { useState, useEffect } from 'react';
import { Heart } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { sounds } from '@/lib/sounds';

interface WishLikeButtonProps {
  wishId: string;
  initialLikes?: number;
  showText?: boolean;
  className?: string;
}

export const WishLikeButton: React.FC<WishLikeButtonProps> = ({
  wishId,
  initialLikes = 0,
  showText = false,
  className = '',
}) => {
  const [likes, setLikes] = useState<number>(initialLikes);
  const [hasLiked, setHasLiked] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [showSignInPrompt, setShowSignInPrompt] = useState<boolean>(false);

  useEffect(() => {
    setLikes(initialLikes);
  }, [initialLikes]);

  // Check if current signed-in user has already liked this wish
  useEffect(() => {
    let isMounted = true;
    async function checkLikeStatus() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) {
          if (isMounted) setHasLiked(false);
          return;
        }

        const { data, error } = await supabase
          .from('wish_likes')
          .select('id')
          .eq('wish_id', wishId)
          .eq('user_id', session.user.id)
          .maybeSingle();

        if (!error && isMounted) {
          setHasLiked(Boolean(data));
        }
      } catch {
        // Silently catch network or schema errors
      }
    }

    checkLikeStatus();
    return () => {
      isMounted = false;
    };
  }, [wishId]);

  const handleLike = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (loading) return;

    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      setShowSignInPrompt(true);
      return;
    }

    const prevLiked = hasLiked;
    const prevLikes = likes;
    const nextLiked = !prevLiked;

    // Optimistic UI update
    setHasLiked(nextLiked);
    setLikes(Math.max(0, prevLikes + (nextLiked ? 1 : -1)));
    if (nextLiked) {
      sounds.playHeart();
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('toggle_wish_like', {
        target_wish_id: wishId,
      });

      if (!error && Array.isArray(data) && data[0]) {
        setHasLiked(Boolean(data[0].liked));
        if (typeof data[0].likes_count === 'number') {
          setLikes(data[0].likes_count);
        }
      } else if (error) {
        // Fallback to direct wish_likes insert/delete under RLS
        if (nextLiked) {
          const { error: insertErr } = await supabase
            .from('wish_likes')
            .insert([{ wish_id: wishId, user_id: session.user.id }]);
          if (insertErr) {
            setHasLiked(prevLiked);
            setLikes(prevLikes);
          }
        } else {
          const { error: deleteErr } = await supabase
            .from('wish_likes')
            .delete()
            .eq('wish_id', wishId)
            .eq('user_id', session.user.id);
          if (deleteErr) {
            setHasLiked(prevLiked);
            setLikes(prevLikes);
          }
        }
      }
    } catch {
      setHasLiked(prevLiked);
      setLikes(prevLikes);
    } finally {
      setLoading(false);
    }
  };

  const handleSignIn = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.href },
    });
  };

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={handleLike}
        disabled={loading}
        aria-pressed={hasLiked}
        title={hasLiked ? 'Remove love' : 'Love this wish'}
        className={`flex items-center gap-1.5 transition-all group ${
          hasLiked ? 'text-[#FAFAFA]' : 'text-[#A3A3A3] hover:text-[#FAFAFA]'
        } ${className}`}
      >
        <Heart
          className={`w-4 h-4 transition-transform group-hover:scale-110 ${
            hasLiked ? 'fill-[#FAFAFA] text-[#FAFAFA]' : 'fill-none'
          }`}
        />
        <span className="font-mono text-xs font-semibold">{likes}</span>
        {showText && (
          <span className="text-[11px] font-medium ml-0.5">
            {hasLiked ? 'Loved' : 'Love'}
          </span>
        )}
      </button>

      {/* Sign In Prompt Overlay Modal if not logged in */}
      {showSignInPrompt && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setShowSignInPrompt(false);
          }}
          className="fixed inset-0 z-[120] bg-[#050505]/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-sm w-full bg-[#111111] border border-[#2A2A2A] p-7 text-center space-y-5 shadow-2xl rounded-2xl"
          >
            <div className="w-12 h-12 mx-auto rounded-full bg-[#161616] border border-[#2A2A2A] flex items-center justify-center text-[#FAFAFA]">
              <Heart className="w-5 h-5 fill-[#FAFAFA] text-[#FAFAFA]" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-serif text-xl font-medium text-[#FAFAFA]">
                Sign In to Love Wishes
              </h3>
              <p className="text-xs text-[#A3A3A3] leading-relaxed">
                Every wish is rare and personal. Sign in with Google to record one love per wish.
              </p>
            </div>
            <div className="pt-1 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleSignIn}
                className="w-full py-3 rounded-full bg-[#FAFAFA] hover:bg-[#E5E5E5] text-[#050505] font-semibold text-xs tracking-wide transition-all shadow-sm"
              >
                Sign In with Google
              </button>
              <button
                type="button"
                onClick={() => setShowSignInPrompt(false)}
                className="w-full py-2 text-xs text-[#A3A3A3] hover:text-[#FAFAFA] font-medium transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
