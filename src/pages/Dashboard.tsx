import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, Plus, MessageSquare, CheckCircle2, Users, BookOpen, Sparkles, ShieldCheck, ShieldAlert, Gavel, BarChart3, Target, TrendingUp, AlertCircle, Award, Clock, Flame, AlertTriangle } from 'lucide-react';
import type { Tables } from '@/integrations/supabase/types';
import { buildStudyRecommendations, calculateLearningStreak, computeTeacherSla } from '@/lib/insights';
import { getProfilePreferences, listTeacherPrioritySubjects } from '@/lib/profilePreferences';

type DashboardStats = {
  totalUsers?: number;
  totalDoubts?: number;
  totalAnswers?: number;
  resolved?: number;
  open?: number;
  verifiedAnswers?: number;
  myDoubts?: number;
  myAnswers?: number;
  resolutionRate?: number;
  learningStreak?: number;
  pendingOver24h?: number;
  unansweredQueue?: number;
  avgOpenAgeHours?: number;
  pendingReports?: number;
  blockedRatio?: number;
};

type RecentDoubt = Tables<'doubts'> & {
  profiles: Pick<Tables<'profiles'>, 'name'> | null;
};

const Dashboard = () => {
  const { profile } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({});
  const [teacherPrioritySubjects, setTeacherPrioritySubjects] = useState<string[]>([]);
  const [studyRecommendations, setStudyRecommendations] = useState<Array<{ subject: string; asked: number; resolved: number; resolutionRate: number; recommendation: string }>>([]);
  const [weakTopicAlerts, setWeakTopicAlerts] = useState<Array<{ subject: string; resolutionRate: number; pending: number }>>([]);
  const [studentWeeklyTarget, setStudentWeeklyTarget] = useState(5);
  const [weeklyProgress, setWeeklyProgress] = useState(0);
  const [recentDoubts, setRecentDoubts] = useState<RecentDoubt[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDashboard = useCallback(async () => {
    if (!profile) return;

    setLoading(true);

    if (profile?.role === 'admin') {
      const [users, doubts, answers, pendingReports] = await Promise.all([
        supabase.from('profiles').select('id', { count: 'exact' }),
        supabase.from('doubts').select('id, status, created_at', { count: 'exact' }),
        supabase.from('answers').select('id', { count: 'exact' }),
        supabase.from('reports').select('id', { count: 'exact' }).eq('status', 'pending'),
      ]);
      const resolvedCount = doubts.data?.filter((d) => d.status === 'resolved').length || 0;
      const blockedUsers = users.count ? (await supabase.from('profiles').select('id', { count: 'exact' }).eq('is_blocked', true)).count ?? 0 : 0;
      setStats({
        totalUsers: users.count || 0,
        totalDoubts: doubts.count || 0,
        totalAnswers: answers.count || 0,
        resolved: resolvedCount,
        open: (doubts.count || 0) - resolvedCount,
        pendingReports: pendingReports.count || 0,
        blockedRatio: users.count ? Math.round((blockedUsers / users.count) * 100) : 0,
      });
    } else if (profile?.role === 'teacher') {
      const prioritySubjects = await listTeacherPrioritySubjects(profile.id);
      setTeacherPrioritySubjects(prioritySubjects);

      const [doubts, verified, openDoubts] = await Promise.all([
        supabase.from('doubts').select('id', { count: 'exact' }),
        supabase.from('answers').select('id', { count: 'exact' }).eq('is_verified', true),
        supabase.from('doubts').select('id, created_at').eq('status', 'open'),
      ]);

      const openIds = (openDoubts.data ?? []).map((row) => row.id);
      const { data: openAnswers } = openIds.length === 0
        ? { data: [] as Array<Pick<Tables<'answers'>, 'doubt_id'>> }
        : await supabase.from('answers').select('doubt_id').in('doubt_id', openIds);

      const countByDoubt = new Map<string, number>();
      (openAnswers ?? []).forEach((row) => {
        countByDoubt.set(row.doubt_id, (countByDoubt.get(row.doubt_id) ?? 0) + 1);
      });

      const sla = computeTeacherSla((openDoubts.data ?? []).map((row) => ({
        created_at: row.created_at,
        answerCount: countByDoubt.get(row.id) ?? 0,
      })));

      setStats({
        totalDoubts: doubts.count || 0,
        verifiedAnswers: verified.count || 0,
        pendingOver24h: sla.pendingOver24h,
        unansweredQueue: sla.unanswered,
        avgOpenAgeHours: sla.avgOpenAgeHours,
      });
    } else {
      const prefs = await getProfilePreferences(profile.id);
      setStudentWeeklyTarget(prefs.student_weekly_target);

      const [myDoubts, myAnswers] = await Promise.all([
        supabase.from('doubts').select('id, status, subject, created_at').eq('posted_by', profile.id),
        supabase.from('answers').select('id, created_at').eq('answered_by', profile.id),
      ]);
      const resolved = myDoubts.data?.filter((d) => d.status === 'resolved').length || 0;
      const total = myDoubts.data?.length || 0;
      const streak = calculateLearningStreak([
        ...(myDoubts.data ?? []).map((d) => d.created_at),
        ...(myAnswers.data ?? []).map((a) => a.created_at),
      ]);

      const bySubject = new Map<string, { asked: number; resolved: number }>();
      (myDoubts.data ?? []).forEach((doubt) => {
        const current = bySubject.get(doubt.subject) ?? { asked: 0, resolved: 0 };
        current.asked += 1;
        if (doubt.status === 'resolved') current.resolved += 1;
        bySubject.set(doubt.subject, current);
      });

      setStudyRecommendations(buildStudyRecommendations(
        Array.from(bySubject.entries()).map(([subject, values]) => ({
          subject,
          asked: values.asked,
          resolved: values.resolved,
        })),
      ));

      const unresolvedBySubject = new Map<string, { total: number; resolved: number; pending: number }>();
      (myDoubts.data ?? []).forEach((doubt) => {
        const row = unresolvedBySubject.get(doubt.subject) ?? { total: 0, resolved: 0, pending: 0 };
        row.total += 1;
        if (doubt.status === 'resolved') row.resolved += 1;
        else row.pending += 1;
        unresolvedBySubject.set(doubt.subject, row);
      });

      setWeakTopicAlerts(
        [...unresolvedBySubject.entries()]
          .map(([subject, row]) => ({
            subject,
            resolutionRate: row.total ? Math.round((row.resolved / row.total) * 100) : 0,
            pending: row.pending,
          }))
          .filter((item) => item.resolutionRate < 60 || item.pending >= 2)
          .sort((a, b) => a.resolutionRate - b.resolutionRate || b.pending - a.pending)
          .slice(0, 3),
      );

      const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const weeklyActions =
        (myDoubts.data ?? []).filter((d) => +new Date(d.created_at) >= oneWeekAgo).length +
        (myAnswers.data ?? []).filter((a) => +new Date(a.created_at) >= oneWeekAgo).length;
      setWeeklyProgress(Math.min(100, Math.round((weeklyActions / Math.max(1, prefs.student_weekly_target)) * 100)));

      setStats({
        myDoubts: total,
        myAnswers: myAnswers.data?.length || 0,
        resolved,
        resolutionRate: total ? Math.round((resolved / total) * 100) : 0,
        learningStreak: streak,
      });
    }

    if (profile?.role === 'teacher') {
      const preferredSubjects = await listTeacherPrioritySubjects(profile.id);
      setTeacherPrioritySubjects(preferredSubjects);

      if (preferredSubjects.length > 0) {
        const [preferredRes, fallbackRes] = await Promise.all([
          supabase
            .from('doubts')
            .select('*, profiles!doubts_posted_by_fkey(name)')
            .in('subject', preferredSubjects)
            .order('created_at', { ascending: false })
            .limit(8),
          supabase
            .from('doubts')
            .select('*, profiles!doubts_posted_by_fkey(name)')
            .order('created_at', { ascending: false })
            .limit(20),
        ]);

        const preferred = (preferredRes.data as RecentDoubt[] | null) ?? [];
        const fallback = (fallbackRes.data as RecentDoubt[] | null) ?? [];
        const deduped = [...preferred, ...fallback].filter((row, idx, arr) => arr.findIndex((x) => x.id === row.id) === idx);
        setRecentDoubts(deduped.slice(0, 8));
      } else {
        const { data } = await supabase
          .from('doubts')
          .select('*, profiles!doubts_posted_by_fkey(name)')
          .order('created_at', { ascending: false })
          .limit(8);
        setRecentDoubts((data as RecentDoubt[]) || []);
      }
    } else {
      const { data } = await supabase
        .from('doubts')
        .select('*, profiles!doubts_posted_by_fkey(name)')
        .order('created_at', { ascending: false })
        .limit(5);
      setRecentDoubts((data as RecentDoubt[]) || []);
    }
    setLoading(false);
  }, [profile]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const statCards = profile?.role === 'admin'
    ? [
        { label: 'Total Users', value: stats.totalUsers, icon: Users, color: 'text-primary' },
        { label: 'Total Doubts', value: stats.totalDoubts, icon: MessageSquare, color: 'text-info' },
        { label: 'Resolved', value: stats.resolved, icon: CheckCircle2, color: 'text-success' },
        { label: 'Open', value: stats.open, icon: BookOpen, color: 'text-warning' },
        { label: 'Pending Reports', value: stats.pendingReports, icon: ShieldAlert, color: 'text-destructive' },
        { label: 'Blocked Ratio', value: `${stats.blockedRatio ?? 0}%`, icon: Gavel, color: 'text-muted-foreground' },
      ]
    : profile?.role === 'teacher'
    ? [
        { label: 'Total Doubts', value: stats.totalDoubts, icon: MessageSquare, color: 'text-primary' },
        { label: 'Verified Answers', value: stats.verifiedAnswers, icon: ShieldCheck, color: 'text-success' },
        { label: 'Unanswered Queue', value: stats.unansweredQueue, icon: BookOpen, color: 'text-warning' },
        { label: 'Pending >24h', value: stats.pendingOver24h, icon: Sparkles, color: 'text-destructive' },
      ]
    : [
        { label: 'My Doubts', value: stats.myDoubts, icon: MessageSquare, color: 'text-primary' },
        { label: 'My Answers', value: stats.myAnswers, icon: BookOpen, color: 'text-info' },
        { label: 'Resolved', value: stats.resolved, icon: CheckCircle2, color: 'text-success' },
        { label: 'Learning Streak', value: `${stats.learningStreak ?? 0} days`, icon: Sparkles, color: 'text-accent' },
      ];

  const isDashboardTitle = profile?.role === 'admin' ? '🔧 Admin' : profile?.role === 'teacher' ? '👨‍🏫 Teaching' : '📚 Learning';

  return (
    <div className="min-h-screen bg-background">
      {/* Modern Hero Header */}
      <div className="border-b border-border/50 bg-gradient-to-r from-primary/10 via-accent/5 to-background py-12 md:py-16">
        <div className="container">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-4xl md:text-5xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                {isDashboardTitle} Dashboard
              </h1>
              <p className="text-lg text-muted-foreground mt-2">Welcome back, <span className="font-semibold text-foreground">{profile?.name}</span>!</p>
            </div>
            {profile?.role !== 'admin' && (
              <Link to="/doubts/new">
                <Button size="lg" className="gap-2 whitespace-nowrap">
                  <Plus className="h-5 w-5" /> Post Doubt
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="container py-12 space-y-8">
      {/* ==================== TEACHER DASHBOARD ==================== */}
      {profile?.role === 'teacher' && (
        <>
          {/* Quick Action Bar */}
          <div className="grid gap-4 md:grid-cols-4">
            <Link to="/teacher/queue" className="md:col-span-2">
              <Card className="h-full hover:bg-muted/50 transition-colors cursor-pointer bg-gradient-to-br from-primary/5 to-transparent border-primary/20">
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">Queue Items</p>
                      <p className="font-display text-2xl font-bold text-foreground mt-1">{stats.unansweredQueue || 0}</p>
                    </div>
                    <MessageSquare className="h-8 w-8 text-primary opacity-40" />
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link to="/teacher/queue" className="md:col-span-2">
              <Card className="h-full hover:bg-muted/50 transition-colors cursor-pointer bg-gradient-to-br from-destructive/5 to-transparent border-destructive/20">
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">Delayed (&gt;24h)</p>
                      <p className="font-display text-2xl font-bold text-foreground mt-1">{stats.pendingOver24h || 0}</p>
                    </div>
                    <Clock className="h-8 w-8 text-destructive opacity-40" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          </div>

          {/* Teacher Stats Grid */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Doubts</p>
                    <p className="font-display text-2xl font-bold text-foreground mt-1">{stats.totalDoubts || 0}</p>
                  </div>
                  <MessageSquare className="h-8 w-8 text-primary opacity-40" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Verified Answers</p>
                    <p className="font-display text-2xl font-bold text-foreground mt-1">{stats.verifiedAnswers || 0}</p>
                  </div>
                  <ShieldCheck className="h-8 w-8 text-success opacity-40" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Avg Age (Hours)</p>
                    <p className="font-display text-2xl font-bold text-foreground mt-1">{stats.avgOpenAgeHours?.toFixed(1) || 0}h</p>
                  </div>
                  <TrendingUp className="h-8 w-8 text-info opacity-40" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Teacher Performance & Subject Preferences */}
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-lg flex items-center gap-2">
                  <Award className="h-5 w-5" /> Teaching Profile
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Answer Verification Rate</span>
                    <span className="font-medium">{stats.totalDoubts ? Math.round(((stats.verifiedAnswers || 0) / stats.totalDoubts) * 100) : 0}%</span>
                  </div>
                  <Progress value={stats.totalDoubts ? Math.round(((stats.verifiedAnswers || 0) / stats.totalDoubts) * 100) : 0} />
                </div>
                <div className="rounded-lg bg-muted/30 p-3">
                  <p className="text-xs text-muted-foreground mb-1">SLA Health</p>
                  <p className="text-sm font-medium">{(stats.pendingOver24h || 0) === 0 ? '✓ All items within SLA' : `⚠ ${stats.pendingOver24h} items delayed`}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="font-display text-lg flex items-center gap-2">
                  <Sparkles className="h-5 w-5" /> Priority Subjects
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {teacherPrioritySubjects.length > 0 ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2">
                    {teacherPrioritySubjects.map((subject) => (
                      <Badge key={subject} variant="outline" className="border-primary/40 text-primary bg-primary/5 text-xs">
                        {subject}
                      </Badge>
                    ))}
                    </div>
                    <Link to="/settings" className="block pt-2">
                      <Button variant="ghost" size="sm" className="w-full text-xs">Edit Subjects</Button>
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">No subjects configured yet.</p>
                    <Link to="/settings">
                      <Button size="sm" className="w-full">Configure Subjects</Button>
                    </Link>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Recent Doubts Tabs */}
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-lg">Queue Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="priority" className="w-full">
                <TabsList className="flex w-full items-center justify-start gap-2 overflow-x-auto whitespace-nowrap">
                  <TabsTrigger value="priority" className="shrink-0">Priority Only</TabsTrigger>
                  <TabsTrigger value="open" className="shrink-0">All Open</TabsTrigger>
                  <TabsTrigger value="unanswered" className="shrink-0">Unanswered</TabsTrigger>
                </TabsList>
                <TabsContent value="priority" className="space-y-2 mt-4">
                  {recentDoubts
                    .filter((d) => teacherPrioritySubjects.includes(d.subject))
                    .slice(0, 5)
                    .map((d) => (
                      <Link key={d.id} to={`/doubts/${d.id}`} className="flex flex-col gap-2 p-3 rounded-lg border transition-colors hover:bg-muted sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground truncate">{d.question}</p>
                          <p className="text-xs text-muted-foreground">{d.profiles?.name} · {d.subject}</p>
                        </div>
                        <Badge variant={d.status === 'resolved' ? 'default' : 'secondary'} className={d.status === 'resolved' ? 'bg-success text-success-foreground' : ''}>
                          {d.status}
                        </Badge>
                      </Link>
                    ))}
                  {recentDoubts.filter((d) => teacherPrioritySubjects.includes(d.subject)).length === 0 && (
                    <p className="text-sm text-muted-foreground py-4 text-center">No priority doubts</p>
                  )}
                </TabsContent>
                <TabsContent value="open" className="space-y-2 mt-4">
                  {recentDoubts.filter((d) => d.status === 'open').slice(0, 5).map((d) => (
                    <Link key={d.id} to={`/doubts/${d.id}`} className="flex flex-col gap-2 p-3 rounded-lg border transition-colors hover:bg-muted sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground truncate">{d.question}</p>
                        <p className="text-xs text-muted-foreground">{d.profiles?.name} · {d.subject}</p>
                      </div>
                      <Badge variant="secondary">open</Badge>
                    </Link>
                  ))}
                </TabsContent>
                <TabsContent value="unanswered" className="space-y-2 mt-4">
                  {recentDoubts.slice(0, 5).map((d) => (
                    <Link key={d.id} to={`/doubts/${d.id}`} className="flex flex-col gap-2 p-3 rounded-lg border transition-colors hover:bg-muted sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground truncate">{d.question}</p>
                        <p className="text-xs text-muted-foreground">{d.profiles?.name} · {d.subject}</p>
                      </div>
                      <Badge variant="outline">view</Badge>
                    </Link>
                  ))}
                </TabsContent>
              </Tabs>
              <Link to="/teacher/queue" className="block mt-4">
                <Button className="w-full">Go to Full Queue</Button>
              </Link>
            </CardContent>
          </Card>
        </>
      )}

      {/* ==================== STUDENT DASHBOARD ==================== */}
      {profile?.role === 'student' && (
        <>
          {/* Learning Progress Hero */}
          <Card className="border-primary/20 bg-gradient-to-r from-primary/10 via-background to-accent/10">
            <CardContent className="p-6">
              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <h2 className="font-display text-2xl font-bold text-foreground mb-4">Your Learning Journey</h2>
                  <div className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium">Learning Streak</span>
                        <Flame className="h-4 w-4 text-destructive" />
                      </div>
                      <p className="font-display text-3xl font-bold text-foreground">{stats.learningStreak || 0} days</p>
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium">Questions Resolved</span>
                        <CheckCircle2 className="h-4 w-4 text-success" />
                      </div>
                      <p className="font-display text-3xl font-bold text-foreground">{stats.resolved || 0}/<span className="text-2xl text-muted-foreground">{stats.myDoubts}</span></p>
                    </div>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="rounded-lg bg-white/50 dark:bg-black/20 p-4">
                    <p className="text-sm text-muted-foreground mb-2">Resolution Rate</p>
                    <p className="font-display text-4xl font-bold text-foreground">{stats.resolutionRate || 0}%</p>
                    <Progress value={stats.resolutionRate || 0} className="mt-3" />
                  </div>
                  <div className="rounded-lg bg-white/50 dark:bg-black/20 p-4">
                    <p className="text-sm text-muted-foreground mb-2">Total Contributions</p>
                    <div className="flex gap-4">
                      <div>
                        <p className="text-xs text-muted-foreground">Doubts</p>
                        <p className="font-display text-2xl font-bold">{stats.myDoubts || 0}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Answers</p>
                        <p className="font-display text-2xl font-bold">{stats.myAnswers || 0}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Weekly Goal */}
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-lg flex items-center gap-2">
                <Target className="h-5 w-5" /> Weekly Learning Goal
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">Target: <span className="font-bold text-foreground">{studentWeeklyTarget}</span> learning actions per week (doubts + answers)</p>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm">Progress</span>
                  <span className="font-bold">{weeklyProgress}%</span>
                </div>
                <Progress value={weeklyProgress} className="h-2" />
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div className="rounded-lg bg-muted/50 p-3 text-center">
                  <p className="text-xs text-muted-foreground">Completed</p>
                  <p className="font-bold text-lg">{Math.round((weeklyProgress / 100) * studentWeeklyTarget)}</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-3 text-center">
                  <p className="text-xs text-muted-foreground">Goal</p>
                  <p className="font-bold text-lg">{studentWeeklyTarget}</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-3 text-center">
                  <p className="text-xs text-muted-foreground">Remaining</p>
                  <p className="font-bold text-lg">{Math.max(0, studentWeeklyTarget - Math.round((weeklyProgress / 100) * studentWeeklyTarget))}</p>
                </div>
              </div>
              <Link to="/settings" className="block">
                <Button variant="outline" size="sm" className="w-full">Adjust Goal</Button>
              </Link>
            </CardContent>
          </Card>

          {/* Weak Topics Alert */}
          {weakTopicAlerts.length > 0 && (
            <Card className="border-destructive/30 bg-destructive/5">
              <CardHeader>
                <CardTitle className="font-display text-lg flex items-center gap-2 text-destructive">
                  <AlertCircle className="h-5 w-5" /> Areas Needing Attention
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {weakTopicAlerts.map((item) => (
                    <div key={item.subject} className="rounded-lg border border-destructive/20 bg-card p-4">
                      <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <p className="font-medium text-foreground">{item.subject}</p>
                        <Badge variant="outline" className="border-destructive/50 text-destructive">{item.resolutionRate}% resolved</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mb-3">{item.pending} unresolved doubt{item.pending > 1 ? 's' : ''} • Consider focusing extra practice here</p>
                      <Link to="/doubts">
                        <Button size="sm" variant="outline">Practice This Topic</Button>
                      </Link>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Study Recommendations */}
          {studyRecommendations.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-lg flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" /> Subject Performance & Recommendations
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {studyRecommendations.map((item) => (
                    <div key={item.subject} className="rounded-lg border p-4 hover:bg-muted/50 transition-colors">
                      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="font-medium text-foreground">{item.subject}</p>
                          <p className="text-xs text-muted-foreground">{item.asked} question{item.asked > 1 ? 's' : ''} asked</p>
                        </div>
                        <Badge className={item.resolutionRate >= 75 ? 'bg-success text-success-foreground' : item.resolutionRate >= 50 ? 'bg-warning text-warning-foreground' : 'bg-destructive text-destructive-foreground'}>
                          {item.resolutionRate}% resolved
                        </Badge>
                      </div>
                      <Progress value={item.resolutionRate} className="mb-2" />
                      <p className="text-sm text-muted-foreground italic">{item.recommendation}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-lg">Recent Activity in Community</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {recentDoubts.map((d) => (
                  <Link key={d.id} to={`/doubts/${d.id}`} className="flex flex-col gap-2 rounded-lg border p-3 transition-colors hover:bg-muted sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground truncate">{d.question}</p>
                      <p className="text-xs text-muted-foreground">{d.profiles?.name} · {d.subject}</p>
                    </div>
                    <Badge variant={d.status === 'resolved' ? 'default' : 'secondary'} className={d.status === 'resolved' ? 'bg-success text-success-foreground' : ''}>
                      {d.status}
                    </Badge>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* ==================== ADMIN DASHBOARD ==================== */}
      {profile?.role === 'admin' && (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {statCards.map((s, i) => (
              <Card key={i} className="animate-fade-in" style={{ animationDelay: `${i * 100}ms` }}>
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">{s.label}</p>
                      <p className="font-display text-3xl font-bold text-foreground mt-1">{s.value}</p>
                    </div>
                    <s.icon className={`h-8 w-8 ${s.color} opacity-60`} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {stats.pendingReports && stats.pendingReports > 0 && (
            <Card className="border-destructive/30 bg-destructive/5">
              <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="h-5 w-5 text-destructive mt-0.5" />
                  <div>
                    <p className="font-medium">Moderation Attention Needed</p>
                    <p className="text-sm text-muted-foreground">{stats.pendingReports} pending report{stats.pendingReports > 1 ? 's' : ''} require review.</p>
                  </div>
                </div>
                <Link to="/admin/moderation"><Button size="sm">Open Moderation</Button></Link>
              </CardContent>
            </Card>
          )}

          <Card className="border-primary/20 bg-gradient-to-r from-primary/10 via-background to-background">
            <CardHeader>
              <CardTitle className="font-display text-lg">Admin Command Center</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">Manage users, investigate reports, and monitor platform health from one place.</p>
              <div className="flex flex-wrap gap-2">
                <Link to="/admin">
                  <Button className="w-full gap-2 sm:w-auto"><Users className="h-4 w-4" /> Open Admin Panel</Button>
                </Link>
                <Link to="/admin/moderation">
                  <Button variant="outline" className="w-full gap-2 sm:w-auto"><ShieldAlert className="h-4 w-4" /> Moderation Queue</Button>
                </Link>
                <Link to="/analytics">
                  <Button variant="outline" className="w-full gap-2 sm:w-auto"><BarChart3 className="h-4 w-4" /> Analytics</Button>
                </Link>
              </div>
              <div className="rounded-lg border p-3 bg-card/50">
                <p className="text-xs text-muted-foreground">Operational Note</p>
                <p className="text-sm mt-1">
                  {stats.pendingReports && stats.pendingReports > 0
                    ? `${stats.pendingReports} report${stats.pendingReports > 1 ? 's are' : ' is'} waiting for moderation attention.`
                    : 'No pending moderation reports right now.'}
                </p>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
    </div>
  );
};

export default Dashboard;
