-- Allow audit history inserts for owners of the underlying records.
-- This enables edit history tracking when updating doubts/answers.

DROP POLICY IF EXISTS "Users can insert own doubt edits" ON public.doubt_edits;
CREATE POLICY "Users can insert own doubt edits"
  ON public.doubt_edits FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.doubts d
      JOIN public.profiles p ON p.id = d.posted_by
      WHERE d.id = doubt_id
        AND p.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can insert own answer edits" ON public.answer_edits;
CREATE POLICY "Users can insert own answer edits"
  ON public.answer_edits FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.answers a
      JOIN public.profiles p ON p.id = a.answered_by
      WHERE a.id = answer_id
        AND p.user_id = auth.uid()
    )
  );
