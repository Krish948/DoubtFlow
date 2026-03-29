import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { getErrorMessage } from '@/lib/errors';
import { followUser, getFollowCounts, isFollowing, unfollowUser } from '@/lib/follows';
import { toast } from 'sonner';
import { Loader2, UserRound, MessageSquare, BookOpenText } from 'lucide-react';
import type { Tables } from '@/integrations/supabase/types';

type Profile = Tables<'profiles'>;

interface ReputationRow {
  points: number;
  level: number;
  badges: string[];
}

const PublicProfile = () => {
  const { profileId } = useParams<{ profileId: string }>();
  const { profile: currentProfile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [doubtCount, setDoubtCount] = useState(0);
  const [answerCount, setAnswerCount] = useState(0);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [followingThisUser, setFollowingThisUser] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [reputation, setReputation] = useState<ReputationRow>({ points: 0, level: 1, badges: [] });

  useEffect(() => {
    if (!profileId) return;

    const load = async () => {
      setLoading(true);
      const [profileRes, doubtsRes, answersRes, reputationRes, follows] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', profileId).single(),
        supabase.from('doubts').select('id', { count: 'exact' }).eq('posted_by', profileId),
        supabase.from('answers').select('id', { count: 'exact' }).eq('answered_by', profileId),
        supabase.from('user_reputation').select('points, level, badges').eq('profile_id', profileId).maybeSingle(),
        getFollowCounts(profileId),
      ]);

      setProfile(profileRes.data as Profile | null);
      setDoubtCount(doubtsRes.count ?? 0);
      setAnswerCount(answersRes.count ?? 0);
      setFollowersCount(follows.followers);
      setFollowingCount(follows.following);
      setReputation({
        points: Number(reputationRes.data?.points ?? 0),
        level: Number(reputationRes.data?.level ?? 1),
        badges: Array.isArray(reputationRes.data?.badges) ? (reputationRes.data.badges as string[]) : [],
      });

      if (currentProfile && currentProfile.id !== profileId) {
        const currentlyFollowing = await isFollowing(currentProfile.id, profileId);
        setFollowingThisUser(currentlyFollowing);
      }

      setLoading(false);
    };

    load();
  }, [currentProfile, profileId]);

  const handleToggleFollow = async () => {
    if (!currentProfile || !profile) return;
    setFollowLoading(true);
    try {
      if (followingThisUser) {
        await unfollowUser(currentProfile.id, profile.id);
        setFollowingThisUser(false);
        setFollowersCount((prev) => Math.max(0, prev - 1));
      } else {
        await followUser(currentProfile.id, profile.id);
        setFollowingThisUser(true);
        setFollowersCount((prev) => prev + 1);
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to update follow status'));
    } finally {
      setFollowLoading(false);
    }
  };

  if (loading) return <div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  if (!profile) return <div className="page-shell py-10">Profile not found.</div>;

  return (
    <div className="page-shell max-w-3xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserRound className="h-5 w-5" />
            {profile.name}
          </CardTitle>
          <p className="text-sm text-muted-foreground capitalize">{profile.role}</p>
        </CardHeader>
        <CardContent className="space-y-4">
          {currentProfile && currentProfile.id !== profile.id && (
            <div>
              <Button variant={followingThisUser ? 'outline' : 'default'} onClick={handleToggleFollow} disabled={followLoading}>
                {followLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {followingThisUser ? 'Unfollow' : 'Follow'}
              </Button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Reputation</p><p className="text-2xl font-bold">{reputation.points}</p></div>
            <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Level</p><p className="text-2xl font-bold">{reputation.level}</p></div>
            <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Doubts</p><p className="text-2xl font-bold">{doubtCount}</p></div>
            <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Answers</p><p className="text-2xl font-bold">{answerCount}</p></div>
            <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Followers</p><p className="text-2xl font-bold">{followersCount}</p></div>
            <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Following</p><p className="text-2xl font-bold">{followingCount}</p></div>
          </div>

          <div>
            <p className="text-sm font-medium mb-2">Badges</p>
            <div className="flex items-center gap-2 flex-wrap">
              {reputation.badges.length === 0 ? <span className="text-xs text-muted-foreground">No badges yet.</span> : reputation.badges.map((badge) => <Badge key={badge}>{badge}</Badge>)}
            </div>
          </div>

          <div className="flex gap-3 text-sm">
            <Link to="/doubts" className="inline-flex items-center gap-1 text-primary hover:underline"><MessageSquare className="h-4 w-4" /> Browse doubts</Link>
            <Link to="/leaderboard" className="inline-flex items-center gap-1 text-primary hover:underline"><BookOpenText className="h-4 w-4" /> View leaderboard</Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default PublicProfile;
