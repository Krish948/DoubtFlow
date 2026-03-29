import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';

export type DoubtEditHistory = Tables<'doubt_edits'>;
export type AnswerEditHistory = Tables<'answer_edits'>;

// ============================================================================
// DOUBT EDITING
// ============================================================================

/**
 * Update a doubt (create audit record)
 */
export const editDoubt = async (
  doubtId: string,
  updates: {
    question?: string;
    subject?: string;
    tags?: string[];
    ai_suggestion?: string | null;
  }
) => {
  // First, get the current doubt to create audit record
  const { data: currentDoubt, error: fetchError } = await supabase
    .from('doubts')
    .select('question, subject')
    .eq('id', doubtId)
    .single();

  if (fetchError) throw fetchError;
  if (!currentDoubt) throw new Error('Doubt not found');

  // Create audit record if content is being changed
  if (updates.question || updates.subject) {
    const { error: auditError } = await supabase
      .from('doubt_edits')
      .insert({
        doubt_id: doubtId,
        original_question: currentDoubt.question,
        original_subject: currentDoubt.subject,
      });

    // Some deployments keep audit tables read-only (SELECT only via RLS).
    // Editing should still work even when audit insert is blocked.
    if (auditError) {
      console.warn('Skipping doubt edit audit insert:', auditError.message);
    }
  }

  const { count: editCount } = await supabase
    .from('doubt_edits')
    .select('id', { count: 'exact', head: true })
    .eq('doubt_id', doubtId);

  const updateWithMetadata = {
    ...updates,
    edited_at: new Date().toISOString(),
    edit_count: editCount ?? 0,
  };

  // Update the doubt; if metadata columns are unavailable, retry with core fields only.
  let { data, error } = await supabase
    .from('doubts')
    .update(updateWithMetadata)
    .eq('id', doubtId)
    .select()
    .single();

  if (error && /edited_at|edit_count|column/i.test(error.message || '')) {
    const fallback = await supabase
      .from('doubts')
      .update(updates)
      .eq('id', doubtId)
      .select()
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error) throw error;
  return data;
};

/**
 * Get edit history for a doubt
 */
export const getDoubtEditHistory = async (doubtId: string) => {
  const { data, error } = await supabase
    .from('doubt_edits')
    .select('*')
    .eq('doubt_id', doubtId)
    .order('edited_at', { ascending: false });

  if (error) throw error;
  return data as DoubtEditHistory[];
};

/**
 * Check if user can edit doubt
 */
export const canEditDoubt = async (doubtId: string, profileId: string) => {
  const { data, error } = await supabase
    .from('doubts')
    .select('posted_by')
    .eq('id', doubtId)
    .single();

  if (error) throw error;
  return data?.posted_by === profileId;
};

// ============================================================================
// ANSWER EDITING
// ============================================================================

/**
 * Update an answer (create audit record)
 */
export const editAnswer = async (
  answerId: string,
  updates: {
    answer_text?: string;
    image_url?: string | null;
    image_filename?: string | null;
  }
) => {
  // First, get the current answer to create audit record
  const { data: currentAnswer, error: fetchError } = await supabase
    .from('answers')
    .select('answer_text')
    .eq('id', answerId)
    .single();

  if (fetchError) throw fetchError;
  if (!currentAnswer) throw new Error('Answer not found');

  // Create audit record if content is being changed
  if (updates.answer_text) {
    const { error: auditError } = await supabase
      .from('answer_edits')
      .insert({
        answer_id: answerId,
        original_answer_text: currentAnswer.answer_text,
      });

    // Some deployments keep audit tables read-only (SELECT only via RLS).
    // Editing should still work even when audit insert is blocked.
    if (auditError) {
      console.warn('Skipping answer edit audit insert:', auditError.message);
    }
  }

  const { count: editCount } = await supabase
    .from('answer_edits')
    .select('id', { count: 'exact', head: true })
    .eq('answer_id', answerId);

  const updateWithMetadata = {
    ...updates,
    edited_at: new Date().toISOString(),
    edit_count: editCount ?? 0,
  };

  // Update the answer; if metadata columns are unavailable, retry with core fields only.
  let { data, error } = await supabase
    .from('answers')
    .update(updateWithMetadata)
    .eq('id', answerId)
    .select()
    .single();

  if (error && /edited_at|edit_count|column/i.test(error.message || '')) {
    const fallback = await supabase
      .from('answers')
      .update(updates)
      .eq('id', answerId)
      .select()
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error) throw error;
  return data;
};

/**
 * Get edit history for an answer
 */
export const getAnswerEditHistory = async (answerId: string) => {
  const { data, error } = await supabase
    .from('answer_edits')
    .select('*')
    .eq('answer_id', answerId)
    .order('edited_at', { ascending: false });

  if (error) throw error;
  return data as AnswerEditHistory[];
};

/**
 * Check if user can edit answer
 */
export const canEditAnswer = async (answerId: string, profileId: string) => {
  const { data, error } = await supabase
    .from('answers')
    .select('answered_by')
    .eq('id', answerId)
    .single();

  if (error) throw error;
  return data?.answered_by === profileId;
};
