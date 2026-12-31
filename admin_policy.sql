-- Allow Admin (onewishes.com@gmail.com) to delete any wish & related bookings/likes
DROP POLICY IF EXISTS "Admin can delete any wish" ON public.wishes;
CREATE POLICY "Admin can delete any wish"
  ON public.wishes FOR DELETE
  USING (LOWER(auth.jwt() ->> 'email') = 'onewishes.com@gmail.com');

DROP POLICY IF EXISTS "Admin can delete any booking" ON public.onewish_bookings;
CREATE POLICY "Admin can delete any booking"
  ON public.onewish_bookings FOR DELETE
  USING (LOWER(auth.jwt() ->> 'email') = 'onewishes.com@gmail.com');

DROP POLICY IF EXISTS "Admin can delete any wish like" ON public.wish_likes;
CREATE POLICY "Admin can delete any wish like"
  ON public.wish_likes FOR DELETE
  USING (LOWER(auth.jwt() ->> 'email') = 'onewishes.com@gmail.com');

-- Atomic Admin delete RPC (handles foreign keys cleanly)
CREATE OR REPLACE FUNCTION public.admin_delete_wish(target_wish_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_email TEXT := LOWER(COALESCE(auth.jwt() ->> 'email', ''));
  w_media TEXT;
  w_voice TEXT;
BEGIN
  IF caller_email <> 'onewishes.com@gmail.com' THEN
    RAISE EXCEPTION 'Admin privileges required';
  END IF;

  SELECT media_url, voice_url INTO w_media, w_voice
  FROM public.wishes
  WHERE id = target_wish_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('deleted', FALSE, 'reason', 'not_found');
  END IF;

  DELETE FROM public.onewish_bookings WHERE wish_id = target_wish_id;
  DELETE FROM public.wish_likes WHERE wish_id = target_wish_id;
  DELETE FROM public.wishes WHERE id = target_wish_id;

  RETURN jsonb_build_object(
    'deleted', TRUE,
    'media_url', w_media,
    'voice_url', w_voice
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_delete_wish(UUID) TO authenticated;
