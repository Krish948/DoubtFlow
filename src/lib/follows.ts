import { supabase } from '@/integrations/supabase/client';

export const getFollowCounts = async (profileId: string) => {
  const [followersRes, followingRes] = await Promise.all([
    supabase.from('user_follows').select('id', { count: 'exact', head: true }).eq('following_profile_id', profileId),
    supabase.from('user_follows').select('id', { count: 'exact', head: true }).eq('follower_profile_id', profileId),
  ]);

  if (followersRes.error) throw followersRes.error;
  if (followingRes.error) throw followingRes.error;

  return {
    followers: followersRes.count ?? 0,
    following: followingRes.count ?? 0,
  };
};

export const isFollowing = async (followerProfileId: string, followingProfileId: string) => {
  const { data, error } = await supabase
    .from('user_follows')
    .select('id')
    .eq('follower_profile_id', followerProfileId)
    .eq('following_profile_id', followingProfileId)
    .maybeSingle();

  if (error) throw error;
  return Boolean(data?.id);
};

export const followUser = async (followerProfileId: string, followingProfileId: string) => {
  const { error } = await supabase
    .from('user_follows')
    .insert({
      follower_profile_id: followerProfileId,
      following_profile_id: followingProfileId,
    });

  if (error) throw error;
};

export const unfollowUser = async (followerProfileId: string, followingProfileId: string) => {
  const { error } = await supabase
    .from('user_follows')
    .delete()
    .eq('follower_profile_id', followerProfileId)
    .eq('following_profile_id', followingProfileId);

  if (error) throw error;
};
