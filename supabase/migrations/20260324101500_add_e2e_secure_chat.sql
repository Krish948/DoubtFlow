-- End-to-end encrypted chat between doubt asker and responder

CREATE TABLE IF NOT EXISTS public.user_encryption_keys (
  profile_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  public_key TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.secure_chats (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  doubt_id UUID NOT NULL REFERENCES public.doubts(id) ON DELETE CASCADE,
  answer_id UUID NOT NULL UNIQUE REFERENCES public.answers(id) ON DELETE CASCADE,
  asker_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  responder_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT secure_chats_distinct_participants CHECK (asker_profile_id <> responder_profile_id)
);

CREATE TABLE IF NOT EXISTS public.secure_chat_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  chat_id UUID NOT NULL REFERENCES public.secure_chats(id) ON DELETE CASCADE,
  sender_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  ciphertext TEXT NOT NULL,
  iv TEXT NOT NULL,
  encrypted_key_for_sender TEXT NOT NULL,
  encrypted_key_for_recipient TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT secure_chat_messages_distinct_participants CHECK (sender_profile_id <> recipient_profile_id)
);

CREATE INDEX IF NOT EXISTS idx_user_encryption_keys_user_id ON public.user_encryption_keys(user_id);
CREATE INDEX IF NOT EXISTS idx_secure_chats_doubt_id ON public.secure_chats(doubt_id);
CREATE INDEX IF NOT EXISTS idx_secure_chats_responder ON public.secure_chats(responder_profile_id);
CREATE INDEX IF NOT EXISTS idx_secure_chat_messages_chat_id_created_at ON public.secure_chat_messages(chat_id, created_at);

ALTER TABLE public.user_encryption_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.secure_chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.secure_chat_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can view public encryption keys" ON public.user_encryption_keys;
DROP POLICY IF EXISTS "Users can manage own encryption key" ON public.user_encryption_keys;
DROP POLICY IF EXISTS "Participants can view secure chats" ON public.secure_chats;
DROP POLICY IF EXISTS "Participants can create secure chats" ON public.secure_chats;
DROP POLICY IF EXISTS "Participants can view chat messages" ON public.secure_chat_messages;
DROP POLICY IF EXISTS "Participants can send chat messages" ON public.secure_chat_messages;

CREATE POLICY "Authenticated users can view public encryption keys"
  ON public.user_encryption_keys FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Users can manage own encryption key"
  ON public.user_encryption_keys FOR ALL
  USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.profiles p WHERE p.id = profile_id AND p.user_id = auth.uid()
    )
  )
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.profiles p WHERE p.id = profile_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "Participants can view secure chats"
  ON public.secure_chats FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.id IN (asker_profile_id, responder_profile_id)
    )
  );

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
        AND d.posted_by = asker_profile_id
        AND a.answered_by = responder_profile_id
    )
  );

CREATE POLICY "Participants can view chat messages"
  ON public.secure_chat_messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.secure_chats c
      JOIN public.profiles p ON p.user_id = auth.uid()
      WHERE c.id = chat_id
        AND p.id IN (c.asker_profile_id, c.responder_profile_id)
    )
  );

CREATE POLICY "Participants can send chat messages"
  ON public.secure_chat_messages FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = sender_profile_id
        AND p.user_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1
      FROM public.secure_chats c
      WHERE c.id = chat_id
        AND sender_profile_id IN (c.asker_profile_id, c.responder_profile_id)
        AND recipient_profile_id IN (c.asker_profile_id, c.responder_profile_id)
    )
  );

DROP TRIGGER IF EXISTS update_user_encryption_keys_updated_at ON public.user_encryption_keys;
DROP TRIGGER IF EXISTS update_secure_chats_updated_at ON public.secure_chats;

CREATE TRIGGER update_user_encryption_keys_updated_at
  BEFORE UPDATE ON public.user_encryption_keys
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_secure_chats_updated_at
  BEFORE UPDATE ON public.secure_chats
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
