-- Followers and following feature

CREATE TABLE IF NOT EXISTS public.user_follows (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  follower_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  following_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT user_follows_no_self_follow CHECK (follower_profile_id <> following_profile_id),
  CONSTRAINT user_follows_unique_pair UNIQUE (follower_profile_id, following_profile_id)
);

CREATE INDEX IF NOT EXISTS idx_user_follows_follower ON public.user_follows(follower_profile_id);
CREATE INDEX IF NOT EXISTS idx_user_follows_following ON public.user_follows(following_profile_id);

ALTER TABLE public.user_follows ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view follows" ON public.user_follows;
DROP POLICY IF EXISTS "Users can follow from own profile" ON public.user_follows;
DROP POLICY IF EXISTS "Users can unfollow from own profile" ON public.user_follows;

CREATE POLICY "Anyone can view follows"
  ON public.user_follows FOR SELECT
  USING (true);

CREATE POLICY "Users can follow from own profile"
  ON public.user_follows FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = follower_profile_id
        AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can unfollow from own profile"
  ON public.user_follows FOR DELETE
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = follower_profile_id
        AND p.user_id = auth.uid()
    )
  );
