-- Add solver preference fields so students can choose who should solve their doubts

ALTER TABLE public.doubts
  ADD COLUMN IF NOT EXISTS solver_preference TEXT NOT NULL DEFAULT 'anyone'
  CHECK (solver_preference IN ('anyone', 'teachers_only', 'specific_teacher')),
  ADD COLUMN IF NOT EXISTS preferred_solver_profile_id UUID NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'doubts_preferred_solver_profile_id_fkey'
  ) THEN
    ALTER TABLE public.doubts
      ADD CONSTRAINT doubts_preferred_solver_profile_id_fkey
      FOREIGN KEY (preferred_solver_profile_id)
      REFERENCES public.profiles(id)
      ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_doubts_solver_preference ON public.doubts(solver_preference);
CREATE INDEX IF NOT EXISTS idx_doubts_preferred_solver_profile_id ON public.doubts(preferred_solver_profile_id);
