import { supabase } from '@/integrations/supabase/client';

export interface AnswerComment {
  id: string;
  answer_id: string;
  commenter_profile_id: string;
  comment_text: string;
  created_at: string;
  profiles: { name: string } | null;
}

export const getAnswerComments = async (answerIds: string[]) => {
  if (answerIds.length === 0) return [] as AnswerComment[];

  const { data } = await supabase
    .from('answer_comments')
    .select('id, answer_id, commenter_profile_id, comment_text, created_at, profiles!answer_comments_commenter_profile_id_fkey(name)')
    .in('answer_id', answerIds)
    .order('created_at', { ascending: true });

  return (data ?? []) as AnswerComment[];
};

export const addAnswerComment = async (answerId: string, commenterProfileId: string, commentText: string) => {
  await supabase.from('answer_comments').insert({
    answer_id: answerId,
    commenter_profile_id: commenterProfileId,
    comment_text: commentText,
  });
};

export const deleteAnswerComment = async (commentId: string) => {
  const { error } = await supabase.from('answer_comments').delete().eq('id', commentId);
  if (error) throw error;
};
