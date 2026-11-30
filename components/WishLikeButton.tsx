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

  // Check if current user has already liked this wish
  useEffect(() => {
    let isMounted = true;
    async function checkLikeStatus() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) {
          // If not logged in, check local storage for guest like history
          if (typeof window !== 'undefined') {
            const guestLikes = JSON.parse(localStorage.getItem('onewishes_liked_wishes') || '[]');
            if (isMounted && guestLikes.includes(wishId)) {
              setHasLiked(true);
            }
          }
          return;
        }

        const { data, error } = await supabase
          .from('wish_likes')
          .select('id')
          .eq('wish_id', wishId)
          .eq('user_id', session.user.id)
          .maybeSingle();

        if (!error && data && isMounted) {
          setHasLiked(true);
        }
      } catch (err) {
        // Silently catch network or schema errors
      }
    }

    checkLikeStatus();
    return () => { isMounted = false; };
  }, [wishId]);

  const handleLike = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (loading || hasLiked) return;

    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      setShowSignInPrompt(true);
      return;
    }

    // Optimistic UI update
    setHasLiked(true);
    setLikes((prev) => prev + 1);
    sounds.playHeart();

    // Cache locally
    try {
      const guestLikes = JSON.parse(localStorage.getItem('onewishes_liked_wishes') || '[]');
      if (!guestLikes.includes(wishId)) {
        guestLikes.push(wishId);
        localStorage.setItem('onewishes_liked_wishes', JSON.stringify(guestLikes));
      }
    } catch (e) {}

    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('increment_wish_likes', {
        target_wish_id: wishId,
      });

      if (error) {
        console.warn('RPC like increment failed, falling back to direct table insert:', error);
        await supabase.from('wish_likes').insert([
          { wish_id: wishId, user_id: session.user.id }
        ]);
      } else if (typeof data === 'number') {
        setLikes(data);
      }
    } catch (err) {
      console.error('Failed to register like:', err);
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
        onClick={handleLike}
        disabled={loading}
        title={hasLiked ? 'You loved this wish' : 'Sign in to love this wish'}
        className={`flex items-center gap-1.5 transition-all group ${
          hasLiked ? 'text-[#8C2323]' : 'text-[#6B655D] hover:text-[#181614]'
        } ${className}`}
      >
        <Heart
          className={`w-4 h-4 transition-transform group-hover:scale-110 ${
            hasLiked ? 'fill-current text-[#8C2323]' : 'fill-none'
          }`}
        />
        <span className="font-courier text-xs font-bold">{likes}</span>
        {showText && <span className="text-[11px] font-medium ml-0.5">{hasLiked ? 'Loved' : 'Love'}</span>}
      </button>

      {/* Sign In Prompt Overlay Modal if not logged in */}
      {showSignInPrompt && (
        <div 
          onClick={(e) => { e.stopPropagation(); setShowSignInPrompt(false); }}
          className="fixed inset-0 z-[120] bg-[#181614]/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="max-w-sm w-full bg-[#FBF9F5] border border-[#E4DDD0] p-7 text-center space-y-5 shadow-2xl rounded-2xl"
          >
            <div className="w-12 h-12 mx-auto rounded-full bg-[#F6EFE0] border border-[#DEC89A] flex items-center justify-center text-[#B5892E]">
              <Heart className="w-5 h-5 fill-current text-[#8C2323]" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-serif text-xl font-medium text-[#181614]">
                Sign In to Love Wishes
              </h3>
              <p className="text-xs text-[#6B655D] leading-relaxed">
                Every wish is rare and personal. Sign in with Google to record your appreciation.
              </p>
            </div>
            <div className="pt-1 flex flex-col gap-2">
              <button
                onClick={handleSignIn}
                className="w-full py-3 rounded-full bg-[#181614] hover:bg-[#2B2824] text-[#FBF9F5] font-medium text-xs tracking-wide transition-all shadow-sm"
              >
                Sign In with Google
              </button>
              <button
                onClick={() => setShowSignInPrompt(false)}
                className="w-full py-2 text-xs text-[#6B655D] hover:text-[#181614] font-medium transition-colors"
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
