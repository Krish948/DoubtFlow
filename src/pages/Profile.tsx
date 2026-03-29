import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { getErrorMessage } from '@/lib/errors';
import { getFollowCounts } from '@/lib/follows';
import { toast } from 'sonner';
import { User, Loader2, MessageSquare, CheckCircle2, Award, Users, TrendingUp, Heart } from 'lucide-react';

const Profile = () => {
  const { profile, refreshProfile } = useAuth();
  const [name, setName] = useState(profile?.name || '');
  const [saving, setSaving] = useState(false);
  const [doubtCount, setDoubtCount] = useState(0);
  const [resolvedCount, setResolvedCount] = useState(0);
  const [answerCount, setAnswerCount] = useState(0);
  const [reputationPoints, setReputationPoints] = useState(0);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);

  useEffect(() => {
    if (!profile) return;

    const loadProgress = async () => {
      const [doubtsRes, answersRes, reputationRes, follows] = await Promise.all([
        supabase.from('doubts').select('status').eq('posted_by', profile.id),
        supabase.from('answers').select('id', { count: 'exact' }).eq('answered_by', profile.id),
        supabase.from('user_reputation').select('points').eq('profile_id', profile.id).maybeSingle(),
        getFollowCounts(profile.id),
      ]);

      const doubts = doubtsRes.data ?? [];
      setDoubtCount(doubts.length);
      setResolvedCount(doubts.filter((d: { status: string }) => d.status === 'resolved').length);
      setAnswerCount(answersRes.count ?? 0);
      setReputationPoints(Number(reputationRes.data?.points ?? 0));
      setFollowersCount(follows.followers);
      setFollowingCount(follows.following);
    };

    loadProgress();
  }, [profile]);

  const handleSave = async () => {
    if (!profile) return;
    setSaving(true);
    try {
      await supabase.from('profiles').update({ name }).eq('id', profile.id);
      await refreshProfile();
      toast.success('Profile updated!');
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to update profile'));
    } finally {
      setSaving(false);
    }
  };

  if (!profile) return null;

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary/5 via-background to-background">
      {/* Hero Header */}
      <div className="border-b border-border/50 bg-gradient-to-r from-primary/10 via-accent/5 to-background py-12 md:py-16">
        <div className="container">
          <div className="flex items-end gap-6">
            <div className="h-20 w-20 md:h-24 md:w-24 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white shadow-lg">
              <User className="h-10 w-10 md:h-12 md:w-12" />
            </div>
            <div className="pb-2">
              <h1 className="font-display text-3xl md:text-4xl font-bold text-foreground">{profile.name}</h1>
              <div className="flex items-center gap-2 mt-2">
                <Badge className="capitalize text-sm">{profile.role}</Badge>
                <p className="text-muted-foreground text-sm">{profile.email}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="container py-12">
        <div className="max-w-4xl grid gap-8 lg:grid-cols-3">
          {/* Main Profile Card */}
          <div className="lg:col-span-2 space-y-6">
            {/* Stats Grid */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-border/50 bg-card/50 p-6 hover:border-primary/50 transition-colors">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Reputation Points</p>
                    <p className="font-display text-3xl md:text-4xl font-bold text-foreground mt-2">{reputationPoints}</p>
                  </div>
                  <Award className="h-8 w-8 text-primary opacity-60" />
                </div>
              </div>

              <div className="rounded-2xl border border-border/50 bg-card/50 p-6 hover:border-accent/50 transition-colors">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Questions Answered</p>
                    <p className="font-display text-3xl md:text-4xl font-bold text-foreground mt-2">{answerCount}</p>
                  </div>
                  <CheckCircle2 className="h-8 w-8 text-accent opacity-60" />
                </div>
              </div>

              <div className="rounded-2xl border border-border/50 bg-card/50 p-6 hover:border-primary/50 transition-colors">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Questions Posted</p>
                    <p className="font-display text-3xl md:text-4xl font-bold text-foreground mt-2">{doubtCount}</p>
                  </div>
                  <MessageSquare className="h-8 w-8 text-primary opacity-60" />
                </div>
              </div>

              <div className="rounded-2xl border border-border/50 bg-card/50 p-6 hover:border-accent/50 transition-colors">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Resolved Questions</p>
                    <p className="font-display text-3xl md:text-4xl font-bold text-foreground mt-2">{resolvedCount}</p>
                  </div>
                  <TrendingUp className="h-8 w-8 text-accent opacity-60" />
                </div>
              </div>
            </div>

            {/* Edit Profile Form */}
            <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
              <CardHeader>
                <CardTitle>Edit Profile</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-sm font-semibold">Full Name</Label>
                  <Input 
                    id="name"
                    value={name} 
                    onChange={(e) => setName(e.target.value)} 
                    className="h-11"
                    placeholder="Your name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-sm font-semibold">Email Address</Label>
                  <Input 
                    id="email"
                    value={profile.email} 
                    disabled 
                    className="h-11 bg-muted/50"
                  />
                  <p className="text-xs text-muted-foreground">Email cannot be changed</p>
                </div>
                <Button onClick={handleSave} disabled={saving} className="w-full h-11 mt-4">
                  {saving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      Save Changes
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Social Stats */}
            <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Heart className="h-5 w-5 text-red-500" /> Community
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="rounded-lg bg-muted/50 p-4 text-center">
                  <p className="text-sm text-muted-foreground">Followers</p>
                  <p className="font-display text-3xl font-bold text-foreground mt-1">{followersCount}</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-4 text-center">
                  <p className="text-sm text-muted-foreground">Following</p>
                  <p className="font-display text-3xl font-bold text-foreground mt-1">{followingCount}</p>
                </div>
              </CardContent>
            </Card>

            {/* Quick Actions */}
            <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-lg">Quick Links</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Link to={`/users/${profile.id}`} className="block">
                  <Button variant="outline" className="w-full justify-start">
                    <User className="h-4 w-4 mr-2" /> Public Profile
                  </Button>
                </Link>
                <Link to="/settings" className="block">
                  <Button variant="outline" className="w-full justify-start">
                    <TrendingUp className="h-4 w-4 mr-2" /> Settings
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
