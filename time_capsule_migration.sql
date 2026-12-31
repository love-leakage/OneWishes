-- Time Capsule, Voice Wings, and Storage Tracking Migration
-- IMPORTANT: Review and run in Supabase SQL Editor only when ready.

-- 1. Add new columns to public.wishes
ALTER TABLE public.wishes
  ADD COLUMN IF NOT EXISTS unlock_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS voice_url TEXT NULL,
  ADD COLUMN IF NOT EXISTS voice_waveform JSONB NULL,
  ADD COLUMN IF NOT EXISTS storage_bytes BIGINT NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_wishes_unlock_at ON public.wishes(unlock_at);

-- 2. Enforce Time Capsule lock at the Row Level Security layer
-- Locked wishes (unlock_at > now()) cannot be read directly via anon REST queries
DROP POLICY IF EXISTS "Public can view unlocked wishes" ON public.wishes;
DROP POLICY IF EXISTS "Public wishes are viewable by everyone" ON public.wishes;
DROP POLICY IF EXISTS "Enable read access for all users" ON public.wishes;

CREATE POLICY "Unlocked wishes or owner can select"
  ON public.wishes
  FOR SELECT
  USING (
    unlock_at IS NULL
    OR unlock_at <= now()
    OR auth.uid() = user_id
  );

-- 3. Server-enforced RPC to fetch safe metadata when locked, or full wish when unlocked
CREATE OR REPLACE FUNCTION public.get_wish_capsule(
  target_slug TEXT DEFAULT NULL,
  target_username TEXT DEFAULT NULL,
  target_count INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  w public.wishes%ROWTYPE;
  is_locked BOOLEAN;
BEGIN
  IF target_slug IS NOT NULL AND length(trim(target_slug)) > 0 THEN
    SELECT * INTO w
    FROM public.wishes
    WHERE slug = trim(target_slug)
    LIMIT 1;
  ELSIF target_username IS NOT NULL AND target_count IS NOT NULL THEN
    SELECT * INTO w
    FROM public.wishes
    WHERE lower(sender_username) = lower(trim(target_username))
      AND tier = 'golden'
    ORDER BY created_at ASC
    OFFSET GREATEST(target_count - 1, 0)
    LIMIT 1;
  ELSE
    RETURN jsonb_build_object('found', FALSE);
  END IF;

  IF w.id IS NULL THEN
    RETURN jsonb_build_object('found', FALSE);
  END IF;

  is_locked := (w.unlock_at IS NOT NULL AND w.unlock_at > now());

  IF is_locked THEN
    RETURN jsonb_build_object(
      'found', TRUE,
      'locked', TRUE,
      'server_now', now(),
      'wish', jsonb_build_object(
        'id', w.id,
        'slug', w.slug,
        'tier', w.tier,
        'sender_username', w.sender_username,
        'from_name', w.from_name,
        'to_name', w.to_name,
        'to_username', w.to_username,
        'unlock_at', w.unlock_at,
        'voice_waveform', w.voice_waveform,
        'privacy', w.privacy,
        'likes_count', w.likes_count,
        'created_at', w.created_at,
        'storage_bytes', w.storage_bytes
      )
    );
  END IF;

  RETURN jsonb_build_object(
    'found', TRUE,
    'locked', FALSE,
    'server_now', now(),
    'wish', to_jsonb(w)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_wish_capsule(TEXT, TEXT, INTEGER) TO anon, authenticated;
