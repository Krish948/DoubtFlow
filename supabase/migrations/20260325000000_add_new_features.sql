-- ============================================================================
-- FEATURE 1: RATING & REVIEW SYSTEM
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.answer_ratings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  answer_id UUID NOT NULL REFERENCES public.answers(id) ON DELETE CASCADE,
  reviewer_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  review_text TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(answer_id, reviewer_profile_id)
);

CREATE INDEX IF NOT EXISTS idx_answer_ratings_answer_id ON public.answer_ratings(answer_id);
CREATE INDEX IF NOT EXISTS idx_answer_ratings_reviewer_id ON public.answer_ratings(reviewer_profile_id);

-- View for average ratings per answer
CREATE OR REPLACE VIEW public.answer_ratings_summary AS
SELECT
  answer_id,
  COUNT(*) as total_ratings,
  AVG(rating)::NUMERIC(3,2) as average_rating,
  MIN(rating) as min_rating,
  MAX(rating) as max_rating
FROM public.answer_ratings
GROUP BY answer_id;

-- ============================================================================
-- FEATURE 3: ADMIN TEACHER APPROVAL SYSTEM
-- ============================================================================

-- Add status column to profiles table for teacher approval
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS teacher_status VARCHAR(20) DEFAULT 'not_requested' CHECK (teacher_status IN ('not_requested', 'pending', 'approved', 'rejected'));

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS teacher_approval_requested_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS teacher_approval_reviewed_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS teacher_approval_reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS teacher_approval_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_profiles_teacher_status ON public.profiles(teacher_status);

-- ============================================================================
-- FEATURE 4: EDIT FUNCTIONALITY
-- ============================================================================

-- Add edit history to doubts
ALTER TABLE public.doubts
ADD COLUMN IF NOT EXISTS edited_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE public.doubts
ADD COLUMN IF NOT EXISTS edit_count INT NOT NULL DEFAULT 0;

-- Create doubt_edits audit table
CREATE TABLE IF NOT EXISTS public.doubt_edits (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  doubt_id UUID NOT NULL REFERENCES public.doubts(id) ON DELETE CASCADE,
  original_question TEXT NOT NULL,
  original_subject TEXT NOT NULL,
  edited_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Add edit history to answers
ALTER TABLE public.answers
ADD COLUMN IF NOT EXISTS edited_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE public.answers
ADD COLUMN IF NOT EXISTS edit_count INT NOT NULL DEFAULT 0;

-- Create answer_edits audit table
CREATE TABLE IF NOT EXISTS public.answer_edits (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  answer_id UUID NOT NULL REFERENCES public.answers(id) ON DELETE CASCADE,
  original_answer_text TEXT NOT NULL,
  edited_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_doubt_edits_doubt_id ON public.doubt_edits(doubt_id);
CREATE INDEX IF NOT EXISTS idx_answer_edits_answer_id ON public.answer_edits(answer_id);

-- ============================================================================
-- FEATURE 5 & 7: GENERAL 1-TO-1 CHAT SYSTEM & IMAGE SUPPORT
-- ============================================================================

-- Main chat conversations table
CREATE TABLE IF NOT EXISTS public.chat_conversations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  participant1_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  participant2_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chat_conversations_distinct_participants CHECK (participant1_profile_id <> participant2_profile_id)
);

-- Create unique index to prevent duplicate conversations (unordered pair)
CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_conversations_unique_pair 
ON public.chat_conversations (LEAST(participant1_profile_id, participant2_profile_id), GREATEST(participant1_profile_id, participant2_profile_id));

-- Chat messages table with image support
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES public.chat_conversations(id) ON DELETE CASCADE,
  sender_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message_text TEXT,
  image_url TEXT,
  image_size INT,
  image_filename TEXT,
  is_deleted BOOLEAN DEFAULT false,
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_conversation_id ON public.chat_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_sender_id ON public.chat_messages(sender_profile_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_created_at ON public.chat_messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_conversations_p1 ON public.chat_conversations(participant1_profile_id);
CREATE INDEX IF NOT EXISTS idx_chat_conversations_p2 ON public.chat_conversations(participant2_profile_id);

-- ============================================================================
-- FEATURE 6: IMAGE SUPPORT IN DOUBTS & RESPONSES
-- ============================================================================

-- Add image fields to doubts
ALTER TABLE public.doubts
ADD COLUMN IF NOT EXISTS image_url TEXT;

ALTER TABLE public.doubts
ADD COLUMN IF NOT EXISTS image_filename TEXT;

-- Add image fields to answers
ALTER TABLE public.answers
ADD COLUMN IF NOT EXISTS image_url TEXT;

ALTER TABLE public.answers
ADD COLUMN IF NOT EXISTS image_filename TEXT;

-- ============================================================================
-- FEATURE 8: CHAT HISTORY DELETE FEATURE (soft delete already supported)
-- ============================================================================

-- The chat_messages table already has is_deleted and deleted_at columns

-- ============================================================================
-- FEATURE 9: MONTHLY AUTO DELETE SYSTEM
-- ============================================================================

-- Create table to track auto-delete jobs
CREATE TABLE IF NOT EXISTS public.auto_delete_jobs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  job_type VARCHAR(50) NOT NULL CHECK (job_type IN ('monthly_cleanup', 'notification_cleanup')),
  last_run_at TIMESTAMP WITH TIME ZONE,
  next_run_at TIMESTAMP WITH TIME ZONE,
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create table to track deletions for soft-delete records
CREATE TABLE IF NOT EXISTS public.soft_delete_log (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  table_name VARCHAR(100) NOT NULL,
  record_id UUID NOT NULL,
  deleted_reason VARCHAR(255) NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_auto_delete_jobs_status ON public.auto_delete_jobs(status);
CREATE INDEX IF NOT EXISTS idx_soft_delete_log_deleted_at ON public.soft_delete_log(deleted_at);
CREATE INDEX IF NOT EXISTS idx_soft_delete_log_table_name ON public.soft_delete_log(table_name);

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

ALTER TABLE public.answer_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auto_delete_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.soft_delete_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doubt_edits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.answer_edits ENABLE ROW LEVEL SECURITY;

-- Answer ratings policies
DROP POLICY IF EXISTS "Anyone can view answer ratings" ON public.answer_ratings;
DROP POLICY IF EXISTS "Authenticated users can create ratings" ON public.answer_ratings;
DROP POLICY IF EXISTS "Users can update own ratings" ON public.answer_ratings;

CREATE POLICY "Anyone can view answer ratings"
  ON public.answer_ratings FOR SELECT
  USING (true);

CREATE POLICY "Authenticated users can create ratings"
  ON public.answer_ratings FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = reviewer_profile_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own ratings"
  ON public.answer_ratings FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = reviewer_profile_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete own ratings"
  ON public.answer_ratings FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = reviewer_profile_id AND p.user_id = auth.uid()
    )
  );

-- Chat conversations policies
DROP POLICY IF EXISTS "Participants can view conversations" ON public.chat_conversations;
DROP POLICY IF EXISTS "Participants can create conversations" ON public.chat_conversations;

CREATE POLICY "Participants can view conversations"
  ON public.chat_conversations FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.id IN (participant1_profile_id, participant2_profile_id)
    )
  );

CREATE POLICY "Participants can create conversations"
  ON public.chat_conversations FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.id IN (participant1_profile_id, participant2_profile_id)
    )
  );

-- Chat messages policies
DROP POLICY IF EXISTS "Participants can view messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Sender can create messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Sender can update own messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Sender can delete own messages" ON public.chat_messages;

CREATE POLICY "Participants can view messages"
  ON public.chat_messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.chat_conversations cc
      JOIN public.profiles p ON p.user_id = auth.uid()
      WHERE cc.id = conversation_id
        AND p.id IN (cc.participant1_profile_id, cc.participant2_profile_id)
    )
  );

CREATE POLICY "Sender can create messages"
  ON public.chat_messages FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = sender_profile_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "Sender can update own messages"
  ON public.chat_messages FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = sender_profile_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "Sender can delete own messages"
  ON public.chat_messages FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = sender_profile_id AND p.user_id = auth.uid()
    )
  );

-- Audit tables read-only for users
DROP POLICY IF EXISTS "Users can view their edits" ON public.doubt_edits;
DROP POLICY IF EXISTS "Users can view their answer edits" ON public.answer_edits;

CREATE POLICY "Users can view their edits"
  ON public.doubt_edits FOR SELECT
  USING (true);

CREATE POLICY "Users can view their answer edits"
  ON public.answer_edits FOR SELECT
  USING (true);

-- Auto delete jobs - admin only
DROP POLICY IF EXISTS "Admins can manage auto delete jobs" ON public.auto_delete_jobs;

CREATE POLICY "Admins can manage auto delete jobs"
  ON public.auto_delete_jobs FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid() AND p.role = 'admin'
    )
  );

-- Soft delete log - admin only
DROP POLICY IF EXISTS "Admins can view delete logs" ON public.soft_delete_log;

CREATE POLICY "Admins can view delete logs"
  ON public.soft_delete_log FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid() AND p.role = 'admin'
    )
  );

-- ============================================================================
-- UPDATE EXISTING TABLE POLICIES (for edit functionality)
-- ============================================================================

-- Update doubts policy to allow users to update own doubts (already exists, no change needed)
-- Update answers policy to allow users to update own answers (need to verify/add)

DROP POLICY IF EXISTS "Users can update own answers" ON public.answers;

CREATE POLICY "Users can update own answers"
  ON public.answers FOR UPDATE
  USING (
    answered_by IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  );

-- ============================================================================
-- FINISH
-- ============================================================================
