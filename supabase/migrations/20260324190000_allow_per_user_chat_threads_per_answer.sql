-- Allow one secure chat thread per (answer, asker, responder) instead of one global chat per answer

ALTER TABLE public.secure_chats
  DROP CONSTRAINT IF EXISTS secure_chats_answer_id_key;

ALTER TABLE public.secure_chats
  ADD CONSTRAINT secure_chats_answer_asker_responder_key
  UNIQUE (answer_id, asker_profile_id, responder_profile_id);

DROP POLICY IF EXISTS "Participants can create secure chats" ON public.secure_chats;

CREATE POLICY "Participants can create secure chats"
  ON public.secure_chats FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.id IN (asker_profile_id, responder_profile_id)
    )
    AND EXISTS (
      SELECT 1
      FROM public.answers a
      JOIN public.doubts d ON d.id = a.doubt_id
      WHERE a.id = answer_id
        AND d.id = doubt_id
        AND a.answered_by = responder_profile_id
    )
  );
