import { supabase } from '@/integrations/supabase/client';

export const getBookmarkedDoubtIds = async (authUserId: string) => {
  const { data } = await supabase.from('bookmarks').select('doubt_id').eq('user_id', authUserId);
  return new Set((data ?? []).map((row: { doubt_id: string }) => row.doubt_id));
};

export const toggleBookmark = async (authUserId: string, doubtId: string, isBookmarked: boolean) => {
  if (isBookmarked) {
    await supabase.from('bookmarks').delete().eq('user_id', authUserId).eq('doubt_id', doubtId);
    return;
  }

  await supabase.from('bookmarks').insert({ user_id: authUserId, doubt_id: doubtId });
};
