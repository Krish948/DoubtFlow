import { type ComponentType, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, BarChart3, TrendingUp, MessageSquare, CheckCircle2, Users, ShieldCheck, Target, Clock3, Gauge } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BarChart } from '@/components/BarChart';

type TimeRange = 'week' | 'month' | 'year';

type AnalyticsStats = {
  totalDoubts: number;
  resolvedDoubts: number;
  totalAnswers: number;
  verifiedAnswers: number;
  totalUsers: number;
};

type SubjectCount = {
  label: string;
  value: number;
};

const numberFormatter = new Intl.NumberFormat('en-US');

const getWindowStart = (range: TimeRange) => {
  const now = Date.now();
  if (range === 'week') return new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
  if (range === 'month') return new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();
  return new Date(now - 365 * 24 * 60 * 60 * 1000).toISOString();
};

const Analytics = () => {
  const { profile } = useAuth();
  const [range, setRange] = useState<TimeRange>('month');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<AnalyticsStats>({
    totalDoubts: 0,
    resolvedDoubts: 0,
    totalAnswers: 0,
    verifiedAnswers: 0,
    totalUsers: 0,
  });
  const [subjectData, setSubjectData] = useState<SubjectCount[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const fetchAnalytics = async () => {
      if (!profile) {
        if (isMounted) {
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const since = getWindowStart(range);

        const doubtsQuery = supabase
          .from('doubts')
          .select('id, status, subject, posted_by, created_at')
          .gte('created_at', since);

        const answersQuery = supabase
          .from('answers')
          .select('id, is_verified, answered_by, created_at')
          .gte('created_at', since);

        const usersQuery = supabase
          .from('profiles')
          .select('id', { count: 'exact', head: true });

        const [{ data: doubts, error: doubtsError }, { data: answers, error: answersError }, { count: usersCount, error: usersError }] = await Promise.all([
          doubtsQuery,
          answersQuery,
          usersQuery,
        ]);

        if (doubtsError) throw doubtsError;
        if (answersError) throw answersError;
        if (usersError) throw usersError;

        const safeDoubts = doubts ?? [];
        const safeAnswers = answers ?? [];

        const scopedDoubts = profile.role === 'student'
          ? safeDoubts.filter((d) => d.posted_by === profile.id)
          : safeDoubts;

        const scopedAnswers = profile.role === 'student'
          ? safeAnswers.filter((a) => a.answered_by === profile.id)
          : safeAnswers;

        const resolved = scopedDoubts.filter((d) => d.status === 'resolved').length;
        const verified = scopedAnswers.filter((a) => a.is_verified).length;

        const bySubject = new Map<string, number>();
        scopedDoubts.forEach((doubt) => {
          const subject = doubt.subject || 'Unknown';
          bySubject.set(subject, (bySubject.get(subject) ?? 0) + 1);
        });

        const subjects = [...bySubject.entries()]
          .map(([label, value]) => ({ label, value }))
          .sort((a, b) => b.value - a.value)
          .slice(0, 8);

        if (isMounted) {
          setStats({
            totalDoubts: scopedDoubts.length,
            resolvedDoubts: resolved,
            totalAnswers: scopedAnswers.length,
            verifiedAnswers: verified,
            totalUsers: usersCount ?? 0,
          });
          setSubjectData(subjects);
        }
      } catch (err) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Failed to load analytics');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchAnalytics();
    return () => {
      isMounted = false;
    };
  }, [profile, range]);

  const resolutionRate = useMemo(() => {
    if (!stats.totalDoubts) return 0;
    return Math.round((stats.resolvedDoubts / stats.totalDoubts) * 100);
  }, [stats.resolvedDoubts, stats.totalDoubts]);

  const verifiedRate = useMemo(() => {
    if (!stats.totalAnswers) return 0;
    return Math.round((stats.verifiedAnswers / stats.totalAnswers) * 100);
  }, [stats.verifiedAnswers, stats.totalAnswers]);

  const unansweredDoubts = Math.max(stats.totalDoubts - stats.resolvedDoubts, 0);
  const topSubject = subjectData[0];
  const averageAnswersPerDoubt = stats.totalDoubts ? (stats.totalAnswers / stats.totalDoubts).toFixed(1) : '0.0';

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-muted/20 to-background">
      <div className="container space-y-8 py-8 md:py-10">
        <Card className="overflow-hidden border-border/70">
          <CardContent className="grid gap-6 p-6 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/5 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary">
                <BarChart3 className="h-3.5 w-3.5" /> Analytics Console
              </p>
              <h1 className="font-display text-3xl font-bold tracking-tight text-foreground md:text-4xl">
                Performance Intelligence
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground md:text-base">
                Analyze platform activity, monitor quality, and track your contribution health over time.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <Button variant={range === 'week' ? 'default' : 'outline'} size="sm" onClick={() => setRange('week')}>This Week</Button>
                <Button variant={range === 'month' ? 'default' : 'outline'} size="sm" onClick={() => setRange('month')}>This Month</Button>
                <Button variant={range === 'year' ? 'default' : 'outline'} size="sm" onClick={() => setRange('year')}>This Year</Button>
              </div>
              <div className="flex justify-end">
                <Badge variant="secondary">{profile?.role?.toUpperCase() || 'USER'}</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        {error && (
          <Card className="border-destructive/40">
            <CardContent className="p-4 text-sm text-destructive">{error}</CardContent>
          </Card>
        )}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total Doubts" value={numberFormatter.format(stats.totalDoubts)} icon={MessageSquare} color="text-primary" />
          <StatCard label="Resolved Cases" value={numberFormatter.format(stats.resolvedDoubts)} icon={CheckCircle2} color="text-success" />
          <StatCard label="Resolution Rate" value={`${resolutionRate}%`} icon={TrendingUp} color="text-info" />
          <StatCard
            label={profile?.role === 'admin' ? 'Total Users' : 'Verified Answers'}
            value={numberFormatter.format(profile?.role === 'admin' ? stats.totalUsers : stats.verifiedAnswers)}
            icon={profile?.role === 'admin' ? Users : ShieldCheck}
            color="text-warning"
          />
        </div>

        <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle>Subject Activity Distribution</CardTitle>
              <CardDescription>Top subjects by doubt volume in the selected window.</CardDescription>
            </CardHeader>
            <CardContent>
              {subjectData.length > 0 ? (
                <BarChart data={subjectData} color="accent" maxItems={8} />
              ) : (
                <p className="text-sm text-muted-foreground">No subject activity in this period.</p>
              )}
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Gauge className="h-4 w-4 text-primary" /> Snapshot
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <MetricRow label="Unresolved Doubts" value={numberFormatter.format(unansweredDoubts)} icon={Clock3} />
                <MetricRow label="Verification Rate" value={`${verifiedRate}%`} icon={Target} />
                <MetricRow label="Answers per Doubt" value={averageAnswersPerDoubt} icon={TrendingUp} />
                <MetricRow label="Top Subject" value={topSubject ? `${topSubject.label} (${topSubject.value})` : 'No data'} icon={BarChart3} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Insights</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>
                  {resolutionRate >= 70
                    ? 'Resolution performance is strong in this period. Focus on sustaining response quality.'
                    : 'Resolution performance is below target. Prioritize unresolved doubts and review response quality.'}
                </p>
                <p>
                  {verifiedRate >= 50
                    ? 'Verification ratio indicates healthy answer trust.'
                    : 'Verification ratio is low; encourage high-quality answers and faster validation.'}
                </p>
              </CardContent>
            </Card>

            <div className="flex justify-end">
              <Link to="/dashboard">
                <Button variant="outline">Back to Dashboard</Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

type StatCardProps = {
  label: string;
  value: string | number;
  icon: ComponentType<{ className?: string }>;
  color: string;
};

const StatCard = ({ label, value, icon: Icon, color }: StatCardProps) => (
  <Card className="border-border/70 bg-card/80">
    <CardContent className="p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-1 font-display text-3xl font-bold text-foreground">{value}</p>
        </div>
        <Icon className={`h-8 w-8 ${color} opacity-60`} />
      </div>
    </CardContent>
  </Card>
);

type MetricRowProps = {
  label: string;
  value: string;
  icon: ComponentType<{ className?: string }>;
};

const MetricRow = ({ label, value, icon: Icon }: MetricRowProps) => (
  <div className="flex items-start justify-between gap-3 rounded-lg border border-border/60 bg-muted/20 p-3">
    <div className="min-w-0">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-sm font-medium text-foreground">{value}</p>
    </div>
    <Icon className="mt-0.5 h-4 w-4 text-muted-foreground" />
  </div>
);

export default Analytics;
