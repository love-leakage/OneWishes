-- Allow the Admin email (onewishes.com@gmail.com) to delete any wish
DROP POLICY IF EXISTS "Admin can delete any wish" ON public.wishes;

CREATE POLICY "Admin can delete any wish"
    ON public.wishes FOR DELETE
    USING (LOWER(auth.jwt() ->> 'email') = 'onewishes.com@gmail.com');
