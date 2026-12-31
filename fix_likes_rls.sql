-- Enforce one like per user per wish with UNIQUE constraint, RLS, and atomic RPC
-- Note: Do NOT run automatically on live DB without user confirmation.

-- 1. Ensure wish_likes table exists with strict foreign keys & unique constraint
CREATE TABLE IF NOT EXISTS public.wish_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wish_id UUID NOT NULL REFERENCES public.wishes(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Deduplicate any legacy duplicate rows before adding the unique constraint
DELETE FROM public.wish_likes a
USING public.wish_likes b
WHERE a.ctid < b.ctid
  AND a.wish_id = b.wish_id
  AND a.user_id = b.user_id;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'wish_likes_wish_id_user_id_key'
      AND conrelid = 'public.wish_likes'::regclass
  ) THEN
    ALTER TABLE public.wish_likes
      ADD CONSTRAINT wish_likes_wish_id_user_id_key UNIQUE (wish_id, user_id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_wish_likes_wish_id ON public.wish_likes(wish_id);
CREATE INDEX IF NOT EXISTS idx_wish_likes_user_id ON public.wish_likes(user_id);

-- 2. Enable RLS on wish_likes and remove unsafe public UPDATE policy on wishes
ALTER TABLE public.wish_likes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can update wish views and likes" ON public.wishes;

DROP POLICY IF EXISTS "Public can view wish likes" ON public.wish_likes;
CREATE POLICY "Public can view wish likes"
  ON public.wish_likes
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Users can insert own wish like" ON public.wish_likes;
CREATE POLICY "Users can insert own wish like"
  ON public.wish_likes
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own wish like" ON public.wish_likes;
CREATE POLICY "Users can delete own wish like"
  ON public.wish_likes
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 3. Atomic RPC: toggle_wish_like (one like per authenticated user per wish)
CREATE OR REPLACE FUNCTION public.toggle_wish_like(target_wish_id UUID)
RETURNS TABLE(liked BOOLEAN, likes_count INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_user_id UUID := auth.uid();
  existing_id UUID;
  new_count INTEGER;
  is_liked BOOLEAN;
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to like a wish';
  END IF;

  SELECT id INTO existing_id
  FROM public.wish_likes
  WHERE wish_id = target_wish_id
    AND user_id = current_user_id;

  IF existing_id IS NOT NULL THEN
    DELETE FROM public.wish_likes WHERE id = existing_id;
    is_liked := FALSE;
  ELSE
    INSERT INTO public.wish_likes (wish_id, user_id)
    VALUES (target_wish_id, current_user_id)
    ON CONFLICT (wish_id, user_id) DO NOTHING;
    is_liked := TRUE;
  END IF;

  SELECT COUNT(*)::INTEGER INTO new_count
  FROM public.wish_likes
  WHERE wish_id = target_wish_id;

  UPDATE public.wishes
  SET likes_count = new_count
  WHERE id = target_wish_id;

  RETURN QUERY SELECT is_liked, new_count;
END;
$$;

-- 4. Safe replacement for increment_wish_likes (idempotent, 1 per user)
CREATE OR REPLACE FUNCTION public.increment_wish_likes(target_wish_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_user_id UUID := auth.uid();
  new_count INTEGER;
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to like a wish';
  END IF;

  INSERT INTO public.wish_likes (wish_id, user_id)
  VALUES (target_wish_id, current_user_id)
  ON CONFLICT (wish_id, user_id) DO NOTHING;

  SELECT COUNT(*)::INTEGER INTO new_count
  FROM public.wish_likes
  WHERE wish_id = target_wish_id;

  UPDATE public.wishes
  SET likes_count = new_count
  WHERE id = target_wish_id;

  RETURN new_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.toggle_wish_like(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.increment_wish_likes(UUID) TO authenticated;
