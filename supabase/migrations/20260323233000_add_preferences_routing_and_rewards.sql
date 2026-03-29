-- Preferences, teacher routing foundation, and season reward claims

CREATE TABLE IF NOT EXISTS public.profile_preferences (
  profile_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  teacher_specializations TEXT[] NOT NULL DEFAULT '{}',
  teacher_queue_notifications BOOLEAN NOT NULL DEFAULT true,
  teacher_auto_verify BOOLEAN NOT NULL DEFAULT false,
  student_learning_goal TEXT,
  student_interests TEXT[] NOT NULL DEFAULT '{}',
  student_weekly_target INTEGER NOT NULL DEFAULT 5 CHECK (student_weekly_target >= 1 AND student_weekly_target <= 50),
  student_anonymous_preference BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.season_reward_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  season_key TEXT NOT NULL,
  reward_type TEXT NOT NULL,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(profile_id, season_key, reward_type)
);

CREATE INDEX IF NOT EXISTS idx_profile_preferences_specializations ON public.profile_preferences USING GIN(teacher_specializations);
CREATE INDEX IF NOT EXISTS idx_season_reward_claims_profile ON public.season_reward_claims(profile_id);
CREATE INDEX IF NOT EXISTS idx_season_reward_claims_season ON public.season_reward_claims(season_key);

ALTER TABLE public.profile_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.season_reward_claims ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own profile preferences" ON public.profile_preferences;
DROP POLICY IF EXISTS "Users view own and admins view all profile preferences" ON public.profile_preferences;

CREATE POLICY "Users manage own profile preferences"
  ON public.profile_preferences FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = profile_id
        AND p.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = profile_id
        AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "Users view own and admins view all profile preferences"
  ON public.profile_preferences FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = profile_id
        AND p.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Users claim own season rewards" ON public.season_reward_claims;
DROP POLICY IF EXISTS "Users view own season rewards" ON public.season_reward_claims;

CREATE POLICY "Users claim own season rewards"
  ON public.season_reward_claims FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = profile_id
        AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "Users view own season rewards"
  ON public.season_reward_claims FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = profile_id
        AND p.user_id = auth.uid()
    )
  );
