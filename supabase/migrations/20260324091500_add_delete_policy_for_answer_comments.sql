-- Allow users to delete only their own answer comments via profile ownership

DROP POLICY IF EXISTS "Users can delete own answer comments" ON public.answer_comments;

CREATE POLICY "Users can delete own answer comments"
  ON public.answer_comments FOR DELETE
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = commenter_profile_id
        AND p.user_id = auth.uid()
    )
  );
