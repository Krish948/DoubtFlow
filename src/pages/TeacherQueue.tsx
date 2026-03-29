import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Loader2, Clock3, UserCheck } from 'lucide-react';
import type { Tables } from '@/integrations/supabase/types';
import { SubjectSelector } from '@/components/SubjectSelector';
import { useAuth } from '@/contexts/AuthContext';
import { listTeacherPrioritySubjects } from '@/lib/profilePreferences';
import { toast } from 'sonner';

type QueueDoubt = Tables<'doubts'> & {
  profiles: Pick<Tables<'profiles'>, 'name'> | null;
  preferred_solver: Pick<Tables<'profiles'>, 'name'> | null;
  answerCount: number;
};

const TeacherQueue = () => {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [subject, setSubject] = useState('All');
  const [prioritySubjects, setPrioritySubjects] = useState<string[]>([]);
  const [items, setItems] = useState<QueueDoubt[]>([]);

  const assignToMe = async (doubtId: string) => {
    if (!profile) return;
    const { error } = await supabase
      .from('doubts')
      .update({ solver_preference: 'specific_teacher', preferred_solver_profile_id: profile.id })
      .eq('id', doubtId);

    if (error) {
      toast.error('Unable to assign doubt');
      return;
    }

    toast.success('Doubt assigned to you');
    setItems((prev) => prev.map((item) => item.id === doubtId
      ? { ...item, solver_preference: 'specific_teacher', preferred_solver_profile_id: profile.id, preferred_solver: { name: profile.name } }
      : item));
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const preferred = profile?.id ? await listTeacherPrioritySubjects(profile.id) : [];
      setPrioritySubjects(preferred);

      let query = supabase
        .from('doubts')
        .select('*, profiles!doubts_posted_by_fkey(name), preferred_solver:profiles!doubts_preferred_solver_profile_id_fkey(name)')
        .eq('status', 'open')
        .order('created_at', { ascending: true });

      if (subject !== 'All') query = query.eq('subject', subject);

      const { data } = await query;
      const rows = (data ?? []) as Array<Tables<'doubts'> & {
        profiles: Pick<Tables<'profiles'>, 'name'> | null;
        preferred_solver: Pick<Tables<'profiles'>, 'name'> | null;
      }>;

      const visibleRows = rows.filter((row) => {
        if (row.solver_preference !== 'specific_teacher') return true;
        return row.preferred_solver_profile_id === profile?.id;
      });

      const ids = visibleRows.map((d) => d.id);
      const { data: answers } = await supabase.from('answers').select('doubt_id').in('doubt_id', ids);
      const counts = new Map<string, number>();
      (answers ?? []).forEach((a: { doubt_id: string }) => {
        counts.set(a.doubt_id, (counts.get(a.doubt_id) ?? 0) + 1);
      });

      const withCounts: QueueDoubt[] = visibleRows.map((row) => ({ ...row, answerCount: counts.get(row.id) ?? 0 }));
      withCounts.sort((a, b) => {
        const aPriority = preferred.includes(a.subject) ? 1 : 0;
        const bPriority = preferred.includes(b.subject) ? 1 : 0;
        if (aPriority !== bPriority) return bPriority - aPriority;
        return a.answerCount - b.answerCount || +new Date(a.created_at) - +new Date(b.created_at);
      });
      setItems(withCounts);
      setLoading(false);
    };

    load();
  }, [subject, profile?.id]);

  const stats = useMemo(() => ({
    open: items.length,
    unanswered: items.filter((d) => d.answerCount === 0).length,
    urgent: items.filter((d) => Date.now() - +new Date(d.created_at) > 1000 * 60 * 60 * 24).length,
  }), [items]);

  const slaBySubject = useMemo(() => {
    const grouped = new Map<string, { urgent: number; unanswered: number }>();
    items.forEach((item) => {
      const row = grouped.get(item.subject) ?? { urgent: 0, unanswered: 0 };
      if (item.answerCount === 0) row.unanswered += 1;
      if (Date.now() - +new Date(item.created_at) > 1000 * 60 * 60 * 24) row.urgent += 1;
      grouped.set(item.subject, row);
    });

    return [...grouped.entries()]
      .map(([subjectName, row]) => ({ subjectName, ...row }))
      .sort((a, b) => b.urgent - a.urgent || b.unanswered - a.unanswered)
      .slice(0, 4);
  }, [items]);

  if (loading) {
    return <div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="page-shell space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">Teacher Priority Queue</h1>
          <p className="text-muted-foreground mt-1">Resolve unanswered and oldest doubts first.</p>
        </div>
        <div className="w-full sm:w-56">
          <SubjectSelector
            value={subject}
            onValueChange={setSubject}
            placeholder="Filter by subject"
            includeAll={true}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Open</p><p className="text-2xl font-bold">{stats.open}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Unanswered</p><p className="text-2xl font-bold">{stats.unanswered}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Older than 24h</p><p className="text-2xl font-bold">{stats.urgent}</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Queue</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {items.length === 0 ? <p className="text-sm text-muted-foreground">No open doubts in this subject.</p> : items.map((doubt) => (
            <div key={doubt.id} className="rounded-lg border p-3 hover:bg-muted/50">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <Link to={`/doubts/${doubt.id}`} className="font-medium hover:text-primary truncate block">{doubt.question}</Link>
                  <p className="text-xs text-muted-foreground">{doubt.subject} • by {doubt.profiles?.name ?? 'Unknown'}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Solver preference:{' '}
                    {doubt.solver_preference === 'specific_teacher'
                      ? `Specific teacher (${doubt.preferred_solver?.name ?? 'selected'})`
                      : doubt.solver_preference === 'teachers_only'
                        ? 'Teachers only'
                        : 'Anyone'}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  {prioritySubjects.includes(doubt.subject) && (
                    <Badge variant="outline" className="mb-1 border-primary/40 text-primary">Priority Subject</Badge>
                  )}
                  <Badge variant={doubt.answerCount === 0 ? 'destructive' : 'secondary'}>{doubt.answerCount} answers</Badge>
                  <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1 justify-end"><Clock3 className="h-3 w-3" /> {new Date(doubt.created_at).toLocaleDateString()}</p>
                </div>
              </div>
              {profile && doubt.preferred_solver_profile_id !== profile.id && (
                <div className="mt-2">
                  <Button size="sm" variant="outline" className="w-full gap-1 sm:w-auto" onClick={() => assignToMe(doubt.id)}>
                    <UserCheck className="h-3.5 w-3.5" /> Assign To Me
                  </Button>
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {slaBySubject.length > 0 && (
        <Card>
          <CardHeader><CardTitle>SLA By Subject</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {slaBySubject.map((row) => (
              <div key={row.subjectName} className="rounded-lg border p-3">
                <p className="font-medium">{row.subjectName}</p>
                <p className="text-xs text-muted-foreground">Urgent: {row.urgent} • Unanswered: {row.unanswered}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default TeacherQueue;
