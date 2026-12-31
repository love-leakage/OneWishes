'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { User } from '@supabase/supabase-js';
import { Menu, X, LogOut, Volume2, VolumeX } from 'lucide-react';
import { sounds } from '@/lib/sounds';

export const Navbar = () => {
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<any>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const cached = localStorage.getItem('onewishes_cached_profile');
      return cached ? JSON.parse(cached) : null;
    } catch (e) {
      return null;
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(true);

  useEffect(() => {
    setSoundOn(sounds.isEnabled());
    const handleSoundToggle = (e: any) => {
      setSoundOn(e.detail);
    };
    window.addEventListener('onewishes:sound-toggle', handleSoundToggle);
    return () => window.removeEventListener('onewishes:sound-toggle', handleSoundToggle);
  }, []);

  useEffect(() => {
    try {
      const cached = localStorage.getItem('onewishes_cached_profile');
      if (cached) {
        setProfile(JSON.parse(cached));
      }
    } catch (e) {}

    async function loadUser() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        setUser(session?.user || null);
        if (session?.user) {
          const { data: prof } = await supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
          setProfile(prof || null);
          if (prof) {
            localStorage.setItem('onewishes_cached_profile', JSON.stringify(prof));
          }
        } else {
          setProfile(null);
          localStorage.removeItem('onewishes_cached_profile');
        }
      } catch (err) {
        console.error('Navbar loadUser error:', err);
      }
    }
    
    loadUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setUser(session?.user || null);
      if (session?.user) {
        const { data: prof } = await supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
        setProfile(prof || null);
        if (prof) {
          localStorage.setItem('onewishes_cached_profile', JSON.stringify(prof));
        }
      } else {
        setProfile(null);
        localStorage.removeItem('onewishes_cached_profile');
      }
    });

    const handleProfileUpdate = (e: any) => {
      if (e.detail) {
        setProfile(e.detail);
        localStorage.setItem('onewishes_cached_profile', JSON.stringify(e.detail));
      }
    };

    window.addEventListener('onewishes:profile-updated', handleProfileUpdate);

    return () => {
      subscription.unsubscribe();
      window.removeEventListener('onewishes:profile-updated', handleProfileUpdate);
    };
  }, []);

  const handleGoogleLogin = async () => {
    sounds.playChime();
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/`,
      }
    });
  };

  const handleLogout = async () => {
    sounds.playTypewriterStrike();
    try {
      setUser(null);
      setProfile(null);

      if (typeof window !== 'undefined') {
        localStorage.removeItem('onewishes_cached_profile');
        Object.keys(localStorage).forEach((key) => {
          if (key.startsWith('sb-') || key.startsWith('onewishes_')) {
            localStorage.removeItem(key);
          }
        });
        sessionStorage.clear();
        window.dispatchEvent(new CustomEvent('onewishes:profile-updated', { detail: null }));
      }

      await Promise.race([
        supabase.auth.signOut(),
        new Promise((resolve) => setTimeout(resolve, 800)),
      ]);
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      if (typeof window !== 'undefined') {
        window.location.replace('/');
      }
    }
  };

  const navItems = [
    { label: 'Home', href: '/' },
    { label: 'Golden Wish', href: '/goldenwish' },
    { label: 'OneWish', href: '/onewish' },
    { label: 'Archive', href: '/gallery' },
    { label: 'Manifesto', href: '/about' },
    { label: 'Contact', href: '/contact' },
  ];

  const userProfileHref = profile?.username ? `/${profile.username}` : '/profile';

  return (
    <header className="sticky top-0 z-50 w-full bg-[#090D1A]/85 backdrop-blur-md border-b border-[#2C244D] transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        
        {/* Brand Monogram & Wordmark */}
        <Link href="/" className="flex items-center gap-3 group shrink-0">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#F4C752] to-[#B5892E] text-[#090D1A] flex items-center justify-center font-serif italic text-sm font-bold transition-transform group-hover:scale-105 shadow-sm">
            ✦
          </div>
          <div className="flex flex-col">
            <span className="font-serif text-lg font-medium tracking-tight text-[#F5F3EE] leading-none">
              OneWishes
            </span>
            <span className="font-courier text-[9px] uppercase tracking-[0.22em] text-[#F4C752]/80 mt-0.5">
              Permanent Wishes
            </span>
          </div>
        </Link>

        {/* Desktop Links */}
        <nav className="hidden lg:flex items-center gap-7">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => sounds.playTypewriterStrike()}
                className={`text-xs font-medium tracking-wide transition-colors relative py-1 ${
                  isActive
                    ? 'text-[#F4C752]'
                    : 'text-[#C7C2D6] hover:text-[#F5F3EE]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-[#F4C752]" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Audio Toggle */}
          <button
            onClick={() => {
              const next = sounds.toggle();
              setSoundOn(next);
              if (next) sounds.playChime();
            }}
            title={soundOn ? 'Mute Chimes' : 'Enable Chimes'}
            className="w-8 h-8 rounded-full border border-[#2C244D] bg-[#131936] hover:border-[#F4C752] flex items-center justify-center text-[#C7C2D6] hover:text-[#F4C752] transition-colors"
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>

          {/* Auth Pill */}
          {user ? (
            <div className="hidden sm:flex items-center gap-2">
              <Link
                href={userProfileHref}
                className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-[#131936] border border-[#2C244D] hover:border-[#F4C752] transition-colors shadow-sm"
              >
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.username || 'User'}
                    className="w-6 h-6 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-[#231942] text-[#F4C752] flex items-center justify-center font-serif text-xs font-semibold">
                    {(profile?.username || user.email || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <span className="text-xs font-medium text-[#F5F3EE]">
                  {profile?.username ? `@${profile.username}` : 'My Page'}
                </span>
                {typeof profile?.golden_used === 'number' && (
                  <span className="text-[10px] font-courier px-1.5 py-0.5 rounded-full bg-[#F4C752]/20 text-[#F4C752] font-bold">
                    {Math.max(0, 3 - profile.golden_used)}/3
                  </span>
                )}
              </Link>
              <button
                onClick={handleLogout}
                title="Sign Out"
                className="w-8 h-8 rounded-full border border-[#2C244D] bg-[#131936] hover:border-rose-400 hover:text-rose-400 flex items-center justify-center text-[#C7C2D6] transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={handleGoogleLogin}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-[#F4C752] to-[#D4AF37] hover:opacity-95 text-[#090D1A] text-xs font-semibold tracking-wide transition-all shadow-sm"
            >
              <span>Sign In</span>
            </button>
          )}

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
            className="lg:hidden w-9 h-9 rounded-full border border-[#2C244D] bg-[#131936] flex items-center justify-center text-[#F5F3EE]"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#090D1A] border-b border-[#2C244D] px-4 py-5 space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    sounds.playTypewriterStrike();
                    setMobileMenuOpen(false);
                  }}
                  className={`px-3 py-2.5 rounded-lg text-xs font-medium border transition-colors ${
                    isActive
                      ? 'bg-[#F4C752] text-[#090D1A] border-[#F4C752] font-semibold'
                      : 'bg-[#131936] text-[#F5F3EE] border-[#2C244D]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[#2C244D] flex items-center justify-between">
            {user ? (
              <>
                <Link
                  href={userProfileHref}
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-xs font-medium text-[#F4C752] underline underline-offset-4"
                >
                  {profile?.username ? `@${profile.username}` : 'View My Page'}
                </Link>
                <button
                  onClick={handleLogout}
                  className="text-xs font-medium text-rose-400 flex items-center gap-1"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <button
                onClick={handleGoogleLogin}
                className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#F4C752] to-[#D4AF37] text-[#090D1A] text-xs font-semibold"
              >
                Sign In with Google
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
