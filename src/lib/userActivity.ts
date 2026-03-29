import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';

export type UserDoubt = Tables<'doubts'> & {
  profiles?: Pick<Tables<'profiles'>, 'id' | 'name'> | null;
};

export type UserAnswer = Tables<'answers'> & {
  profiles?: Pick<Tables<'profiles'>, 'id' | 'name'> | null;
  doubt?: Pick<Tables<'doubts'>, 'id' | 'question' | 'subject'> | null;
};

export type UserActivityStats = {
  totalDoubts: number;
  totalAnswers: number;
  resolvedDoubts: number;
  verifiedAnswers: number;
  totalUpvotes: number;
  totalRatings: number;
  averageRating: number;
  totalBookmarks?: number;
};

// ============================================================================
// FETCH USER DOUBTS
// ============================================================================

/**
 * Get all doubts posted by a user
 */
export const getUserDoubts = async (
  profileId: string,
  limit: number = 50,
  offset: number = 0
) => {
  const { data, error } = await supabase
    .from('doubts')
    .select('*, profiles!doubts_posted_by_fkey(id, name)')
    .eq('posted_by', profileId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw error;
  return data as UserDoubt[];
};

/**
 * Get user doubt statistics
 */
export const getUserDoubtStats = async (profileId: string) => {
  const [totalCount, resolvedCount] = await Promise.all([
    supabase.from('doubts').select('id', { count: 'exact' }).eq('posted_by', profileId),
    supabase.from('doubts').select('id', { count: 'exact' }).eq('posted_by', profileId).eq('status', 'resolved'),
  ]);

  return {
    totalDoubts: totalCount.count || 0,
    resolvedDoubts: resolvedCount.count || 0,
  };
};

// ============================================================================
// FETCH USER ANSWERS
// ============================================================================

/**
 * Get all answers given by a user
 */
export const getUserAnswers = async (
  profileId: string,
  limit: number = 50,
  offset: number = 0
) => {
  const { data, error } = await supabase
    .from('answers')
    .select('*, profiles!answers_answered_by_fkey(id, name), doubt:doubts(id, question, subject)')
    .eq('answered_by', profileId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw error;
  return data as UserAnswer[];
};

/**
 * Get user answer statistics
 */
export const getUserAnswerStats = async (profileId: string) => {
  const [totalCount, verifiedCount, upvotesRes] = await Promise.all([
    supabase.from('answers').select('id', { count: 'exact' }).eq('answered_by', profileId),
    supabase.from('answers').select('id', { count: 'exact' }).eq('answered_by', profileId).eq('is_verified', true),
    supabase.from('answers').select('upvotes').eq('answered_by', profileId),
  ]);

  const totalUpvotes = (upvotesRes.data || []).reduce((sum, a) => sum + (a.upvotes || 0), 0);

  return {
    totalAnswers: totalCount.count || 0,
    verifiedAnswers: verifiedCount.count || 0,
    totalUpvotes,
  };
};

// ============================================================================
// FETCH USER RATINGS
// ============================================================================

/**
 * Get all ratings received by user's answers
 */
export const getUserRatingsReceived = async (profileId: string) => {
  // First get all answers by the user
  const { data: answers, error: answersError } = await supabase
    .from('answers')
    .select('id')
    .eq('answered_by', profileId);

  if (answersError) throw answersError;

  if (!answers || answers.length === 0) {
    return {
      totalRatings: 0,
      averageRating: 0,
    };
  }

  const answerIds = answers.map(a => a.id);

  // Get all ratings for these answers
  const { data: ratings, error: ratingsError } = await supabase
    .from('answer_ratings')
    .select('rating')
    .in('answer_id', answerIds);

  if (ratingsError) throw ratingsError;

  if (!ratings || ratings.length === 0) {
    return {
      totalRatings: 0,
      averageRating: 0,
    };
  }

  const totalRatings = ratings.length;
  const averageRating = Number((ratings.reduce((sum, r) => sum + (r.rating || 0), 0) / totalRatings).toFixed(2));

  return {
    totalRatings,
    averageRating,
  };
};

// ============================================================================
// FETCH COMPREHENSIVE ACTIVITY STATS
// ============================================================================

/**
 * Get comprehensive activity statistics for a user
 */
export const getUserActivityStats = async (profileId: string): Promise<UserActivityStats> => {
  const [doubtStats, answerStats, ratingsStats, bookmarksRes] = await Promise.all([
    getUserDoubtStats(profileId),
    getUserAnswerStats(profileId),
    getUserRatingsReceived(profileId),
    supabase.from('bookmarks').select('id', { count: 'exact' }).eq('user_id', (await supabase.from('profiles').select('user_id').eq('id', profileId).single()).data?.user_id),
  ]);

  return {
    totalDoubts: doubtStats.totalDoubts,
    totalAnswers: answerStats.totalAnswers,
    resolvedDoubts: doubtStats.resolvedDoubts,
    verifiedAnswers: answerStats.verifiedAnswers,
    totalUpvotes: answerStats.totalUpvotes,
    totalRatings: ratingsStats.totalRatings,
    averageRating: ratingsStats.averageRating,
    totalBookmarks: bookmarksRes.count || 0,
  };
};

// ============================================================================
// FETCH USER BOOKMARKS
// ============================================================================

/**
 * Get all bookmarks by a user
 */
export const getUserBookmarks = async (
  userId: string,
  limit: number = 50,
  offset: number = 0
) => {
  const { data, error } = await supabase
    .from('bookmarks')
    .select('doubt:doubts(id, question, subject, created_at, posted_by, profiles!doubts_posted_by_fkey(name))')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw error;
  return data;
};

/**
 * Get answers with comments and ratings (recent activity)
 */
export const getUserRecentActivity = async (
  profileId: string,
  limit: number = 20
) => {
  const { data, error } = await supabase
    .from('answers')
    .select('id, created_at, answer_text, doubt_id, upvotes, is_verified')
    .eq('answered_by', profileId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data;
};
