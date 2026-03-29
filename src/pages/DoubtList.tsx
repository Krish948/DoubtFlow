import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { DoubtCard } from '@/components/doubts/DoubtCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SubjectSelector } from '@/components/SubjectSelector';
import { Plus, Search, Loader2, Save, Star } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import type { Tables } from '@/integrations/supabase/types';
import { getBookmarkedDoubtIds, toggleBookmark } from '@/lib/bookmarks';
const PAGE_SIZE = 15;

type DoubtListItem = Tables<'doubts'> & {
  profiles: Pick<Tables<'profiles'>, 'name'> | null;
  preferred_solver: Pick<Tables<'profiles'>, 'name'> | null;
};

const DoubtList = () => {
  const { user, profile } = useAuth();
  const [doubts, setDoubts] = useState<DoubtListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState('All');
  const [status, setStatus] = useState<'all' | 'open' | 'resolved'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'mostAnswered' | 'unanswered'>('newest');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [answerCounts, setAnswerCounts] = useState<Record<string, number>>({});
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [visibleOwnCount, setVisibleOwnCount] = useState(PAGE_SIZE);
  const [visibleCommunityCount, setVisibleCommunityCount] = useState(PAGE_SIZE);

  const presetKey = 'doubtflow:doubt-filter-preset';

  const applyPreset = useCallback(() => {
    const raw = localStorage.getItem(presetKey);
    if (!raw) return;
    try {
      const preset = JSON.parse(raw) as {
        subject: string;
        status: 'all' | 'open' | 'resolved';
        sortBy: 'newest' | 'oldest' | 'mostAnswered' | 'unanswered';
        onlyBookmarked: boolean;
      };
      setSubject(preset.subject ?? 'All');
      setStatus(preset.status ?? 'all');
      setSortBy(preset.sortBy ?? 'newest');
      setOnlyBookmarked(Boolean(preset.onlyBookmarked));
    } catch {
      localStorage.removeItem(presetKey);
    }
  }, []);

  useEffect(() => {
    applyPreset();
  }, [applyPreset]);

  const fetchDoubts = useCallback(async () => {
    setLoading(true);

    let query = supabase
      .from('doubts')
      .select('*, profiles!doubts_posted_by_fkey(name), preferred_solver:profiles!doubts_preferred_solver_profile_id_fkey(name)');

    if (sortBy === 'oldest') query = query.order('created_at', { ascending: true });
    else query = query.order('created_at', { ascending: false });

    if (subject !== 'All') {
      query = query.eq('subject', subject);
    }

    if (status !== 'all') {
      query = query.eq('status', status);
    }

    const { data } = await query;
    const rows = (data as DoubtListItem[]) || [];
    setDoubts(rows);

    if (rows.length > 0) {
      const ids = rows.map((d) => d.id);
      const { data: answers } = await supabase
        .from('answers')
        .select('doubt_id')
        .in('doubt_id', ids);
      setAnswerCounts(() => {
        const counts: Record<string, number> = {};
        answers?.forEach((a: Pick<Tables<'answers'>, 'doubt_id'>) => {
          counts[a.doubt_id] = (counts[a.doubt_id] || 0) + 1;
        });
        return counts;
      });
    } else {
      setAnswerCounts({});
    }

    if (user) {
      const ids = await getBookmarkedDoubtIds(user.id);
      setBookmarkedIds(ids);
    }

    setLoading(false);
  }, [subject, status, sortBy, user]);

  useEffect(() => {
    fetchDoubts();
  }, [fetchDoubts]);

  useEffect(() => {
    setVisibleOwnCount(PAGE_SIZE);
    setVisibleCommunityCount(PAGE_SIZE);
  }, [search, subject, status, sortBy, onlyBookmarked, profile?.id]);

  const filtered = doubts
    .filter((d) =>
      d.question.toLowerCase().includes(search.toLowerCase()) ||
      d.tags?.some((t: string) => t.toLowerCase().includes(search.toLowerCase()))
    )
    .filter((d) => (onlyBookmarked ? bookmarkedIds.has(d.id) : true))
    .filter((d) => (sortBy === 'unanswered' ? (answerCounts[d.id] || 0) === 0 : true))
    .sort((a, b) => {
      if (sortBy === 'mostAnswered') return (answerCounts[b.id] || 0) - (answerCounts[a.id] || 0);
      return 0;
    });

  const ownDoubts = profile ? filtered.filter((d) => d.posted_by === profile.id) : [];
  const communityDoubts = profile ? filtered.filter((d) => d.posted_by !== profile.id) : filtered;
  const visibleOwnDoubts = ownDoubts.slice(0, visibleOwnCount);
  const visibleCommunityDoubts = communityDoubts.slice(0, visibleCommunityCount);

  const handleSavePreset = () => {
    localStorage.setItem(presetKey, JSON.stringify({ subject, status, sortBy, onlyBookmarked }));
    toast.success('Current filters saved as your default preset');
  };

  const handleToggleBookmark = async (doubtId: string) => {
    if (!user) {
      toast.error('Please sign in to use watchlist');
      return;
    }
    const currently = bookmarkedIds.has(doubtId);
    await toggleBookmark(user.id, doubtId, currently);
    const next = new Set(bookmarkedIds);
    if (currently) next.delete(doubtId);
    else next.add(doubtId);
    setBookmarkedIds(next);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary/5 via-background to-background">
      {/* Hero Section */}
      <div className="border-b border-border/50 bg-gradient-to-r from-primary/10 via-accent/5 to-background shadow-sm">
        <div className="container py-12 md:py-16">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <h1 className="font-display text-4xl md:text-5xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                Browse Doubts
              </h1>
              <p className="mt-2 text-lg text-muted-foreground">
                Search, filter, and discover academic questions from the community
              </p>
              <div className="mt-4 flex gap-2 text-sm">
                <div className="px-3 py-1 rounded-full bg-primary/10 text-primary font-medium">
                  {doubts.length} total questions
                </div>
                <div className="px-3 py-1 rounded-full bg-accent/10 text-accent font-medium">
                  {communityDoubts.length} public
                </div>
              </div>
            </div>
            {user && (
              <Link to="/doubts/new" className="w-full sm:w-auto">
                <Button size="lg" className="gap-2 w-full sm:w-auto">
                  <Plus className="h-5 w-5" /> Post a Doubt
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="container py-8">
        {/* Search & Filters Bar */}
        <div className="mb-8 space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-end">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search doubts by question or tags..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-12 h-12 text-base"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 md:flex md:gap-2 md:flex-row">
              <SubjectSelector
                value={subject}
                onValueChange={setSubject}
                placeholder="Subject"
                includeAll={true}
              />
              <Select value={status} onValueChange={(value: 'all' | 'open' | 'resolved') => setStatus(value)}>
                <SelectTrigger className="h-12">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                </SelectContent>
              </Select>
              <Select value={sortBy} onValueChange={(value: 'newest' | 'oldest' | 'mostAnswered' | 'unanswered') => setSortBy(value)}>
                <SelectTrigger className="h-12">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest First</SelectItem>
                  <SelectItem value="oldest">Oldest First</SelectItem>
                  <SelectItem value="mostAnswered">Most Answered</SelectItem>
                  <SelectItem value="unanswered">Unanswered Only</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Quick Filters */}
          <div className="flex flex-wrap gap-2">
            <Button
              variant={onlyBookmarked ? 'default' : 'outline'}
              size="sm"
              onClick={() => setOnlyBookmarked((v) => !v)}
              className="gap-2"
            >
              <Star className="h-4 w-4" />
              {onlyBookmarked ? 'Watchlist' : 'Show Watchlist'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={handleSavePreset}
            >
              <Save className="h-4 w-4" /> Save as Default
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="space-y-12">
            {/* My Doubts Section */}
            {profile && ownDoubts.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-1 rounded-full bg-gradient-to-b from-primary to-accent" />
                  <div>
                    <h2 className="font-display text-2xl font-bold text-foreground">My Doubts & Responses</h2>
                    <p className="text-sm text-muted-foreground">Track your questions and answers received</p>
                  </div>
                  <Badge className="ml-auto">{ownDoubts.length} questions</Badge>
                </div>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {visibleOwnDoubts.map((d) => (
                    <DoubtCard
                      key={d.id}
                      id={d.id}
                      subject={d.subject}
                      question={d.question}
                      tags={d.tags}
                      status={d.status}
                      createdAt={d.created_at}
                      authorName={d.profiles?.name || 'Unknown'}
                      answerCount={answerCounts[d.id] || 0}
                      hasAiSuggestion={false}
                      solverPreference={d.solver_preference}
                      preferredSolverName={d.preferred_solver?.name ?? null}
                      isBookmarked={bookmarkedIds.has(d.id)}
                      onToggleBookmark={handleToggleBookmark}
                      showAutoDeleteTimer={profile?.id === d.posted_by}
                    />
                  ))}
                </div>
                {visibleOwnCount < ownDoubts.length && (
                  <div className="flex justify-center pt-4">
                    <Button
                      variant="outline"
                      onClick={() => setVisibleOwnCount((count) => count + PAGE_SIZE)}
                      className="gap-2"
                    >
                      Load More My Doubts
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Community Doubts Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-1 rounded-full bg-gradient-to-b from-accent to-primary/50" />
                <div>
                  <h2 className="font-display text-2xl font-bold text-foreground">Community Doubts</h2>
                  <p className="text-sm text-muted-foreground">Explore questions from other learners</p>
                </div>
                <Badge className="ml-auto">{communityDoubts.length} questions</Badge>
              </div>
              
              {communityDoubts.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-border bg-muted/20 py-16 text-center">
                  <Search className="mx-auto h-12 w-12 text-muted-foreground/50 mb-4" />
                  <p className="text-lg font-medium text-foreground">No questions found</p>
                  <p className="text-sm text-muted-foreground mt-2">Try adjusting your filters or search terms</p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {visibleCommunityDoubts.map((d) => (
                    <DoubtCard
                      key={d.id}
                      id={d.id}
                      subject={d.subject}
                      question={d.question}
                      tags={d.tags}
                      status={d.status}
                      createdAt={d.created_at}
                      authorName={d.profiles?.name || 'Unknown'}
                      answerCount={answerCounts[d.id] || 0}
                      hasAiSuggestion={false}
                      solverPreference={d.solver_preference}
                      preferredSolverName={d.preferred_solver?.name ?? null}
                      isBookmarked={bookmarkedIds.has(d.id)}
                      onToggleBookmark={handleToggleBookmark}
                      showAutoDeleteTimer={profile?.id === d.posted_by}
                    />
                  ))}
                </div>
              )}

              {visibleCommunityCount < communityDoubts.length && (
                <div className="flex justify-center pt-4">
                  <Button
                    variant="outline"
                    onClick={() => setVisibleCommunityCount((count) => count + PAGE_SIZE)}
                    className="gap-2"
                  >
                    Load More Questions
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DoubtList;
