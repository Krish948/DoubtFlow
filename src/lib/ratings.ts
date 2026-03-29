import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';

export type RatingWithReviewer = Tables<'answer_ratings'> & {
  profiles?: Pick<Tables<'profiles'>, 'id' | 'name'> | null;
};

export type RatingsSummary = {
  total_ratings: number;
  average_rating: number;
  min_rating: number;
  max_rating: number;
};

/**
 * Submit or update a rating for an answer
 */
export const submitRating = async (
  answerId: string,
  reviewerProfileId: string,
  rating: number,
  reviewText?: string
) => {
  if (rating < 1 || rating > 5) {
    throw new Error('Rating must be between 1 and 5');
  }

  const { data, error } = await supabase
    .from('answer_ratings')
    .upsert({
      answer_id: answerId,
      reviewer_profile_id: reviewerProfileId,
      rating,
      review_text: reviewText || null,
      updated_at: new Date().toISOString(),
    }, {
      onConflict: 'answer_id,reviewer_profile_id',
    })
    .select()
    .single();

  if (error) throw error;
  return data;
};

/**
 * Get all ratings for an answer
 */
export const getAnswerRatings = async (answerId: string) => {
  const { data, error } = await supabase
    .from('answer_ratings')
    .select('*, profiles!answer_ratings_reviewer_profile_id_fkey(id, name)')
    .eq('answer_id', answerId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data as RatingWithReviewer[];
};

/**
 * Get rating summary for an answer
 */
export const getRatingsSummary = async (answerId: string) => {
  const { data, error } = await supabase
    .from('answer_ratings_summary')
    .select('*')
    .eq('answer_id', answerId)
    .single();

  if (error) {
    // If no ratings exist, return default
    return {
      total_ratings: 0,
      average_rating: 0,
      min_rating: 0,
      max_rating: 0,
    };
  }
  return data as RatingsSummary;
};

/**
 * Get user's rating for an answer (if exists)
 */
export const getUserRating = async (answerId: string, reviewerProfileId: string) => {
  const { data, error } = await supabase
    .from('answer_ratings')
    .select('*')
    .eq('answer_id', answerId)
    .eq('reviewer_profile_id', reviewerProfileId)
    .single();

  if (error && error.code === 'PGRST116') {
    // No row returned
    return null;
  }
  if (error) throw error;
  return data as Tables<'answer_ratings'>;
};

/**
 * Delete a rating
 */
export const deleteRating = async (answerId: string, reviewerProfileId: string) => {
  const { error } = await supabase
    .from('answer_ratings')
    .delete()
    .eq('answer_id', answerId)
    .eq('reviewer_profile_id', reviewerProfileId);

  if (error) throw error;
};

/**
 * Get average rating across all answers by a teacher
 */
export const getTeacherAverageRating = async (teacherProfileId: string) => {
  const { data, error } = await supabase
    .from('answer_ratings')
    .select('rating')
    .in('answer_id', (await supabase
      .from('answers')
      .select('id')
      .eq('answered_by', teacherProfileId)
    ).data?.map(a => a.id) || []);

  if (error) throw error;
  if (!data || data.length === 0) return 0;
  const sum = data.reduce((acc, r) => acc + (r.rating || 0), 0);
  return sum / data.length;
};
