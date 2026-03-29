import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trophy, Medal, Loader2, Crown, Search, ArrowUpDown, Sparkles, Star } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { getLeaderboard, getLevelProgress, POINTS_SYSTEM, type LeaderboardEntry } from '@/lib/reputation';
import { getSeasonLabel, getWeeklyChallengeProgress } from '@/lib/insights';
import { useAuth } from '@/contexts/AuthContext';
import { buildSeasonKey, claimSeasonReward, hasClaimedSeasonReward } from '@/lib/seasonRewards';

const numberFormatter = new Intl.NumberFormat('en-US');

const rankColor = (rank: number) => {
  if (rank === 1) return 'bg-yellow-500 text-white';
  if (rank === 2) return 'bg-slate-400 text-white';
  if (rank === 3) return 'bg-amber-700 text-white';
  return 'bg-muted text-muted-foreground';
};

const roleBadgeClass = (role: string) => {
  if (role === 'admin') return 'bg-red-100 text-red-700 border-red-200';
  if (role === 'teacher') return 'bg-blue-100 text-blue-700 border-blue-200';
  return 'bg-emerald-100 text-emerald-700 border-emerald-200';
};

const Leaderboard = () => {
  const { profile } = useAuth();
  const [rows, setRows] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'student' | 'teacher' | 'admin'>('all');
  const [sortBy, setSortBy] = useState<'points' | 'level' | 'badges'>('points');
  const [seasonScope, setSeasonScope] = useState<'all' | 'weekly' | 'monthly'>('all');
  const [weeklyPoints, setWeeklyPoints] = useState(0);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [claimingReward, setClaimingReward] = useState(false);

  useEffect(() => {
    const load = async () => {
      const leaderboardRows = seasonScope === 'all' ? await getLeaderboard() : await buildSeasonLeaderboard(seasonScope);
      setRows(leaderboardRows);

      if (profile?.id) {
        const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
        const [doubtsResp, answersResp, upvotesResp, verifiedResp] = await Promise.all([
          supabase.from('doubts').select('id', { count: 'exact' }).eq('posted_by', profile.id).gte('created_at', since),
          supabase.from('answers').select('id', { count: 'exact' }).eq('answered_by', profile.id).gte('created_at', since),
          supabase.from('answer_upvotes').select('id', { count: 'exact' }).eq('user_id', profile.id).gte('created_at', since),
          supabase.from('answers').select('id', { count: 'exact' }).eq('answered_by', profile.id).eq('is_verified', true).gte('created_at', since),
        ]);

        const points =
          (doubtsResp.count ?? 0) * 5 +
          (answersResp.count ?? 0) * 8 +
          (upvotesResp.count ?? 0) * 2 +
          (verifiedResp.count ?? 0) * 20;
        setWeeklyPoints(points);

        const seasonKey = buildSeasonKey(seasonScope === 'all' ? 'monthly' : seasonScope);
        const alreadyClaimed = await hasClaimedSeasonReward(profile.id, seasonKey, 'leaderboard-top10');
        setRewardClaimed(alreadyClaimed);
      }

      setLoading(false);
    };

    load();
  }, [profile?.id, seasonScope]);

  const filteredRows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    const filtered = rows.filter((row) => {
      const roleMatch = roleFilter === 'all' || row.role === roleFilter;
      const queryMatch = !normalizedQuery || row.name.toLowerCase().includes(normalizedQuery);
      return roleMatch && queryMatch;
    });

    const sorted = [...filtered].sort((a, b) => {
      if (sortBy === 'level') {
        return b.level - a.level || b.points - a.points;
      }
      if (sortBy === 'badges') {
        return b.badgeCount - a.badgeCount || b.points - a.points;
      }
      return b.points - a.points || b.level - a.level;
    });

    return sorted;
  }, [rows, query, roleFilter, sortBy]);

  const topThree = filteredRows.slice(0, 3);

  const summary = useMemo(() => {
    const totalPoints = filteredRows.reduce((acc, row) => acc + row.points, 0);
    const totalBadges = filteredRows.reduce((acc, row) => acc + row.badgeCount, 0);
    const avgLevel = filteredRows.length
      ? filteredRows.reduce((acc, row) => acc + row.level, 0) / filteredRows.length
      : 0;

    return {
      totalPoints,
      totalBadges,
      avgLevel,
      contributors: filteredRows.length,
    };
  }, [filteredRows]);

  const myRank = useMemo(() => {
    if (!profile?.id) return null;
    const idx = filteredRows.findIndex((row) => row.profileId === profile.id);
    return idx >= 0 ? idx + 1 : null;
  }, [filteredRows, profile?.id]);

  const myEntry = useMemo(() => {
    if (!profile?.id) return null;
    return filteredRows.find((row) => row.profileId === profile.id) ?? null;
  }, [filteredRows, profile?.id]);

  const currentSeason = getSeasonLabel();
  const weeklyChallenge = getWeeklyChallengeProgress(weeklyPoints);

  const handleClaimReward = async () => {
    if (!profile?.id || rewardClaimed || !myRank || myRank > 10) return;
    setClaimingReward(true);
    try {
      const seasonKey = buildSeasonKey(seasonScope === 'all' ? 'monthly' : seasonScope);
      const result = await claimSeasonReward(profile.id, seasonKey, 'leaderboard-top10');
      if (result.ok) setRewardClaimed(true);
    } finally {
      setClaimingReward(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-muted/20 to-background">
      <div className="container space-y-8 py-8 md:py-10">
        <Card className="overflow-hidden border-border/70 shadow-sm">
          <CardContent className="grid gap-6 p-6 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary">
                <Trophy className="h-3.5 w-3.5" /> Community Leaderboard
              </p>
              <h1 className="font-display text-3xl font-bold tracking-tight text-foreground md:text-4xl">
                Competitive Rankings, Reframed
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground md:text-base">
                Track top performers by reputation, level progression, and badge collection across all members.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border/60 bg-muted/40 px-4 py-3">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Active Season</p>
                <p className="mt-1 text-lg font-semibold text-foreground">{currentSeason}</p>
              </div>
              <div className="min-w-[220px]">
                <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">Scope</p>
                <Select value={seasonScope} onValueChange={(value: 'all' | 'weekly' | 'monthly') => setSeasonScope(value)}>
                  <SelectTrigger className="h-11 w-full bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All-time Rankings</SelectItem>
                    <SelectItem value="weekly">Weekly Rankings</SelectItem>
                    <SelectItem value="monthly">Monthly Rankings</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <CardContent className="p-5">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Contributors</p>
              <p className="mt-2 text-3xl font-bold text-foreground">{numberFormatter.format(summary.contributors)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Points Pool</p>
              <p className="mt-2 text-3xl font-bold text-foreground">{numberFormatter.format(summary.totalPoints)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Average Level</p>
              <p className="mt-2 text-3xl font-bold text-foreground">{summary.avgLevel.toFixed(1)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Badges Earned</p>
              <p className="mt-2 text-3xl font-bold text-foreground">{numberFormatter.format(summary.totalBadges)}</p>
            </CardContent>
          </Card>
        </div>

        {topThree.length > 0 && (
          <Card className="border-border/70">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-xl">
                <Crown className="h-5 w-5 text-warning" />
                Top Performers
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-3">
              {topThree.map((row, index) => {
                const rank = index + 1;
                const progress = getLevelProgress(row.points);
                const isFirst = rank === 1;

                return (
                  <div
                    key={row.profileId}
                    className={`rounded-2xl border p-5 ${
                      isFirst
                        ? 'border-warning/40 bg-gradient-to-br from-warning/10 to-background shadow-md'
                        : 'border-border/70 bg-card'
                    }`}
                  >
                    <div className="mb-4 flex items-center justify-between">
                      <Badge className={`${rankColor(rank)} border-0`}>#{rank}</Badge>
                      <Medal className={`h-5 w-5 ${isFirst ? 'text-warning' : 'text-muted-foreground'}`} />
                    </div>
                    <Link to={`/users/${row.profileId}`} className="text-lg font-semibold text-foreground hover:text-primary">
                      {row.name}
                    </Link>
                    <div className="mt-2 flex items-center gap-2">
                      <Badge variant="outline" className={roleBadgeClass(row.role)}>
                        {row.role}
                      </Badge>
                      <Badge variant="secondary">Level {row.level}</Badge>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <div className="rounded-lg border border-border/60 bg-background p-3">
                        <p className="text-xs text-muted-foreground">Points</p>
                        <p className="mt-1 text-xl font-bold text-foreground">{numberFormatter.format(row.points)}</p>
                      </div>
                      <div className="rounded-lg border border-border/60 bg-background p-3">
                        <p className="text-xs text-muted-foreground">Badges</p>
                        <p className="mt-1 text-xl font-bold text-foreground">{row.badgeCount}</p>
                      </div>
                    </div>

                    <div className="mt-4 space-y-1">
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>Level Progress</span>
                        <span>{progress.pointsToNextLevel} to next</span>
                      </div>
                      <Progress value={progress.progressPercent} className="h-2" />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
          <Card className="border-border/70">
            <CardHeader className="space-y-4">
              <div>
                <CardTitle className="text-xl">Full Rankings</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">Search, filter, and compare all ranked members.</p>
              </div>

              <div className="flex flex-col gap-3 md:flex-row md:items-end">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search by member name"
                    className="h-11 pl-10"
                  />
                </div>
                <Select value={roleFilter} onValueChange={(value: 'all' | 'student' | 'teacher' | 'admin') => setRoleFilter(value)}>
                  <SelectTrigger className="h-11 md:w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Roles</SelectItem>
                    <SelectItem value="student">Students</SelectItem>
                    <SelectItem value="teacher">Teachers</SelectItem>
                    <SelectItem value="admin">Admins</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={sortBy} onValueChange={(value: 'points' | 'level' | 'badges') => setSortBy(value)}>
                  <SelectTrigger className="h-11 md:w-44">
                    <ArrowUpDown className="mr-2 h-4 w-4 text-muted-foreground" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="points">Sort by Points</SelectItem>
                    <SelectItem value="level">Sort by Level</SelectItem>
                    <SelectItem value="badges">Sort by Badges</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>

            <CardContent>
              {filteredRows.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border py-14 text-center">
                  <Search className="mx-auto mb-3 h-8 w-8 text-muted-foreground/60" />
                  <p className="font-medium text-foreground">No entries match the current filters</p>
                  <p className="mt-1 text-sm text-muted-foreground">Try changing search text or role/sort options.</p>
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-border/70">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-16">Rank</TableHead>
                        <TableHead>Member</TableHead>
                        <TableHead className="hidden md:table-cell">Role</TableHead>
                        <TableHead className="text-right">Points</TableHead>
                        <TableHead className="text-right">Level</TableHead>
                        <TableHead className="hidden lg:table-cell text-right">Badges</TableHead>
                        <TableHead className="hidden xl:table-cell">Progress</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRows.map((row, index) => {
                        const rank = index + 1;
                        const progress = getLevelProgress(row.points);

                        return (
                          <TableRow key={row.profileId} className={rank <= 3 ? 'bg-muted/30' : ''}>
                            <TableCell>
                              <Badge className={`${rankColor(rank)} border-0 min-w-11 justify-center`}>#{rank}</Badge>
                            </TableCell>
                            <TableCell>
                              <div className="space-y-1">
                                <Link to={`/users/${row.profileId}`} className="font-semibold text-foreground hover:text-primary">
                                  {row.name}
                                </Link>
                                <p className="text-xs text-muted-foreground md:hidden">{row.role}</p>
                              </div>
                            </TableCell>
                            <TableCell className="hidden md:table-cell">
                              <Badge variant="outline" className={roleBadgeClass(row.role)}>
                                {row.role}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right font-semibold">{numberFormatter.format(row.points)}</TableCell>
                            <TableCell className="text-right">{row.level}</TableCell>
                            <TableCell className="hidden text-right lg:table-cell">{row.badgeCount}</TableCell>
                            <TableCell className="hidden xl:table-cell">
                              <div className="space-y-1">
                                <Progress value={progress.progressPercent} className="h-1.5" />
                                <p className="text-[11px] text-muted-foreground">{progress.pointsToNextLevel} to level {row.level + 1}</p>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sparkles className="h-4 w-4 text-primary" /> Weekly Challenge
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Reach {weeklyChallenge.target} points this week to unlock reward eligibility.
                </p>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    {weeklyChallenge.pointsEarnedThisWeek} / {weeklyChallenge.target}
                  </span>
                  <span className="font-semibold text-foreground">{Math.round(weeklyChallenge.progress)}%</span>
                </div>
                <Progress value={weeklyChallenge.progress} className="h-2" />
                <Badge variant={weeklyChallenge.completed ? 'default' : 'outline'}>
                  {weeklyChallenge.completed ? 'Completed' : 'In Progress'}
                </Badge>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Star className="h-4 w-4 text-warning" /> My Standing
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {myRank && myEntry ? (
                  <>
                    <div className="rounded-lg border border-border/60 bg-muted/30 p-3">
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">Current Rank</p>
                      <p className="mt-1 text-2xl font-bold text-foreground">#{myRank}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="rounded-lg border border-border/60 p-3">
                        <p className="text-xs text-muted-foreground">Points</p>
                        <p className="mt-1 font-semibold text-foreground">{numberFormatter.format(myEntry.points)}</p>
                      </div>
                      <div className="rounded-lg border border-border/60 p-3">
                        <p className="text-xs text-muted-foreground">Level</p>
                        <p className="mt-1 font-semibold text-foreground">{myEntry.level}</p>
                      </div>
                    </div>
                    {myEntry.role === 'teacher' && (
                      <p className="text-xs text-muted-foreground">Mentor tier: {teacherTierFromPoints(myEntry.points)}</p>
                    )}
                    {myRank <= 10 && (
                      <Button onClick={handleClaimReward} disabled={rewardClaimed || claimingReward} className="w-full">
                        {rewardClaimed ? 'Reward Claimed' : claimingReward ? 'Claiming...' : 'Claim Top 10 Reward'}
                      </Button>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">Sign in and participate to appear on the leaderboard.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Points Reference</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {POINTS_SYSTEM.slice(0, 5).map((rule) => (
                  <div key={rule.action} className="flex items-start justify-between gap-2 rounded-lg border border-border/60 px-3 py-2">
                    <div>
                      <p className="text-sm font-medium text-foreground">{rule.action}</p>
                      <p className="text-[11px] text-muted-foreground">{rule.badge}</p>
                    </div>
                    <Badge variant="secondary">+{rule.points}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Leaderboard;

function teacherTierFromPoints(points: number) {
  if (points >= 700) return 'Master Mentor';
  if (points >= 400) return 'Senior Mentor';
  if (points >= 180) return 'Mentor';
  return 'Rising Mentor';
}
