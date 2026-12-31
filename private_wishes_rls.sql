-- =========================================================================
-- ONEWISHES: PROTECT PRIVATE WISHES VIA SUPABASE ROW LEVEL SECURITY (RLS)
-- Run this in Supabase SQL Editor. Keeps all existing wishes & data intact.
-- =========================================================================

-- 1. Replace overly permissive "Public can view wishes" policy
DROP POLICY IF EXISTS "Public can view wishes" ON public.wishes;

CREATE POLICY "View public wishes or own/received private wishes"
    ON public.wishes FOR SELECT
    USING (
        privacy = 'public'
        OR auth.uid() = user_id
        OR LOWER(auth.jwt() ->> 'email') = 'onewishes.com@gmail.com'
        OR (
            to_username IS NOT NULL
            AND EXISTS (
                SELECT 1 FROM public.profiles p
                WHERE p.id = auth.uid()
                  AND LOWER(p.username) = LOWER(public.wishes.to_username)
            )
        )
    );

-- 2. Optional RPC so receivers with a direct /w/[slug] link can open a private wish
--    without exposing private wishes to general table scans
CREATE OR REPLACE FUNCTION public.get_wish_by_slug(target_slug TEXT)
RETURNS SETOF public.wishes AS $$
BEGIN
    RETURN QUERY
    SELECT *
    FROM public.wishes
    WHERE slug = target_slug
    LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
