import { useState, useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, MessageSquare, CheckCircle2, ThumbsUp, Star, Clock3, AlertTriangle } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { formatAutoDeleteRemaining, getAutoDeleteCountdown } from '@/lib/autoDelete';
import {
  getUserDoubts,
  getUserAnswers,
  getUserActivityStats,
  type UserDoubt,
  type UserAnswer,
  type UserActivityStats,
} from '@/lib/userActivity';

interface UserActivityPanelProps {
  profileId: string;
}

export const UserActivityPanel = ({ profileId }: UserActivityPanelProps) => {
  const [doubts, setDoubts] = useState<UserDoubt[]>([]);
  const [answers, setAnswers] = useState<UserAnswer[]>([]);
  const [stats, setStats] = useState<UserActivityStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(new Date());
  const [doubtPage, setDoubtPage] = useState(0);
  const [answerPage, setAnswerPage] = useState(0);

  const ITEMS_PER_PAGE = 10;

  useEffect(() => {
    loadData();
  }, [profileId]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 60_000);

    return () => clearInterval(timer);
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [doubtsData, answersData, statsData] = await Promise.all([
        getUserDoubts(profileId, ITEMS_PER_PAGE, 0),
        getUserAnswers(profileId, ITEMS_PER_PAGE, 0),
        getUserActivityStats(profileId),
      ]);
      setDoubts(doubtsData);
      setAnswers(answersData);
      setStats(statsData);
    } catch (error) {
      toast.error('Failed to load activity');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const loadMoreDoubts = async () => {
    try {
      const newPage = doubtPage + 1;
      const moreDoubts = await getUserDoubts(
        profileId,
        ITEMS_PER_PAGE,
        newPage * ITEMS_PER_PAGE
      );
      setDoubts([...doubts, ...moreDoubts]);
      setDoubtPage(newPage);
    } catch (error) {
      toast.error('Failed to load more doubts');
    }
  };

  const loadMoreAnswers = async () => {
    try {
      const newPage = answerPage + 1;
      const moreAnswers = await getUserAnswers(
        profileId,
        ITEMS_PER_PAGE,
        newPage * ITEMS_PER_PAGE
      );
      setAnswers([...answers, ...moreAnswers]);
      setAnswerPage(newPage);
    } catch (error) {
      toast.error('Failed to load more answers');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="animate-spin" size={32} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Statistics Overview */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <p className="text-3xl font-bold">{stats.totalDoubts}</p>
                <p className="text-sm text-gray-600">Doubts Asked</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <p className="text-3xl font-bold">{stats.totalAnswers}</p>
                <p className="text-sm text-gray-600">Answers Given</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <p className="text-3xl font-bold">{stats.resolvedDoubts}</p>
                <p className="text-sm text-gray-600">Resolved</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <p className="text-3xl font-bold">{stats.averageRating.toFixed(1)}</p>
                <p className="text-sm text-gray-600">Avg Rating</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tabs for Doubts and Answers */}
      <Tabs defaultValue="doubts" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="doubts">
            <MessageSquare className="mr-2" size={18} />
            My Doubts ({stats?.totalDoubts || 0})
          </TabsTrigger>
          <TabsTrigger value="answers">
            <CheckCircle2 className="mr-2" size={18} />
            My Answers ({stats?.totalAnswers || 0})
          </TabsTrigger>
        </TabsList>

        {/* Doubts Tab */}
        <TabsContent value="doubts" className="space-y-4">
          {doubts.length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-center text-gray-500">
                No doubts posted yet
              </CardContent>
            </Card>
          ) : (
            <>
              {doubts.map((doubt) => (
                <Link key={doubt.id} to={`/doubts/${doubt.id}`}>
                  {(() => {
                    const countdown = getAutoDeleteCountdown(doubt.created_at, now);

                    return (
                  <Card className="hover:shadow-md transition-shadow cursor-pointer">
                    <CardHeader className="pb-3">
                      <div className="flex justify-between items-start gap-4">
                        <div className="flex-1 min-w-0">
                          <CardTitle className="text-base truncate">
                            {doubt.question}
                          </CardTitle>
                          <div className="flex gap-2 mt-2 flex-wrap">
                            <Badge variant="outline">{doubt.subject}</Badge>
                            {doubt.status === 'resolved' && (
                              <Badge className="bg-green-100 text-green-800">
                                Resolved
                              </Badge>
                            )}
                            <Badge variant={countdown.isReminderWindow ? 'destructive' : 'secondary'} className="gap-1">
                              <Clock3 size={12} /> {formatAutoDeleteRemaining(countdown)}
                            </Badge>
                            {countdown.isReminderWindow && (
                              <Badge variant="destructive" className="gap-1">
                                <AlertTriangle size={12} /> Auto-delete in 7 days
                              </Badge>
                            )}
                          </div>
                        </div>
                        <span className="text-xs text-gray-500 whitespace-nowrap">
                          {formatDistanceToNow(new Date(doubt.created_at), {
                            addSuffix: true,
                          })}
                        </span>
                      </div>
                    </CardHeader>
                  </Card>
                    );
                  })()}
                </Link>
              ))}

              {doubts.length >= ITEMS_PER_PAGE && (
                <button
                  onClick={loadMoreDoubts}
                  className="w-full py-2 text-center text-blue-600 hover:text-blue-800 font-medium"
                >
                  Load More Doubts
                </button>
              )}
            </>
          )}
        </TabsContent>

        {/* Answers Tab */}
        <TabsContent value="answers" className="space-y-4">
          {answers.length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-center text-gray-500">
                No answers given yet
              </CardContent>
            </Card>
          ) : (
            <>
              {answers.map((answer) => (
                <Link key={answer.id} to={`/doubts/${answer.doubt_id}`}>
                  {(() => {
                    const countdown = getAutoDeleteCountdown(answer.created_at, now);

                    return (
                  <Card className="hover:shadow-md transition-shadow cursor-pointer">
                    <CardHeader className="pb-3">
                      <div className="flex justify-between items-start gap-4">
                        <div className="flex-1 min-w-0">
                          <CardTitle className="text-base truncate">
                            {answer.doubt?.question || 'Unknown doubt'}
                          </CardTitle>
                          <p className="text-sm text-gray-600 line-clamp-2 mt-1">
                            {answer.answer_text}
                          </p>
                          <div className="flex gap-4 mt-2 text-sm">
                            <div className="flex items-center gap-1">
                              <ThumbsUp size={16} className="text-blue-600" />
                              <span className="text-gray-600">{answer.upvotes}</span>
                            </div>
                            {answer.is_verified && (
                              <div className="flex items-center gap-1 text-green-600">
                                <CheckCircle2 size={16} />
                                <span>Verified</span>
                              </div>
                            )}
                            <Badge variant={countdown.isReminderWindow ? 'destructive' : 'secondary'} className="gap-1">
                              <Clock3 size={12} /> {formatAutoDeleteRemaining(countdown)}
                            </Badge>
                            {countdown.isReminderWindow && (
                              <Badge variant="destructive" className="gap-1">
                                <AlertTriangle size={12} /> Auto-delete in 7 days
                              </Badge>
                            )}
                          </div>
                        </div>
                        <span className="text-xs text-gray-500 whitespace-nowrap">
                          {formatDistanceToNow(new Date(answer.created_at), {
                            addSuffix: true,
                          })}
                        </span>
                      </div>
                    </CardHeader>
                  </Card>
                    );
                  })()}
                </Link>
              ))}

              {answers.length >= ITEMS_PER_PAGE && (
                <button
                  onClick={loadMoreAnswers}
                  className="w-full py-2 text-center text-blue-600 hover:text-blue-800 font-medium"
                >
                  Load More Answers
                </button>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default UserActivityPanel;
