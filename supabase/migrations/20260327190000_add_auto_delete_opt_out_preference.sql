-- Allow users to opt out of monthly auto-delete for their own content.
ALTER TABLE public.profile_preferences
ADD COLUMN IF NOT EXISTS auto_delete_opt_out BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_profile_preferences_auto_delete_opt_out
ON public.profile_preferences(auto_delete_opt_out);
