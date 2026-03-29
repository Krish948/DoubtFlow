import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { MessageSquare, CheckCircle2, Clock, Sparkles, Bookmark, AlertTriangle, Clock3 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { formatAutoDeleteRemaining, getAutoDeleteCountdown } from '@/lib/autoDelete';

interface DoubtCardProps {
  id: string;
  subject: string;
  question: string;
  tags: string[] | null;
  status: string;
  createdAt: string;
  authorName: string;
  answerCount: number;
  hasAiSuggestion: boolean;
  solverPreference?: string;
  preferredSolverName?: string | null;
  isBookmarked?: boolean;
  onToggleBookmark?: (id: string) => void;
  showAutoDeleteTimer?: boolean;
}

export const DoubtCard = ({
  id, subject, question, tags, status, createdAt, authorName, answerCount, hasAiSuggestion, solverPreference = 'anyone', preferredSolverName, isBookmarked = false, onToggleBookmark, showAutoDeleteTimer = false,
}: DoubtCardProps) => {
  const solverLabel =
    solverPreference === 'specific_teacher'
      ? `Specific teacher: ${preferredSolverName ?? 'Selected teacher'}`
      : solverPreference === 'teachers_only'
        ? 'Teachers only'
        : 'Anyone can solve';

  const countdown = getAutoDeleteCountdown(createdAt);

  return (
    <Link to={`/doubts/${id}`}>
      <Card className="group transition-all duration-300 hover:shadow-card hover:-translate-y-0.5 border-border bg-card">
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <Badge variant="outline" className="text-xs font-medium border-primary/30 text-primary">
                  {subject}
                </Badge>
                {status === 'resolved' ? (
                  <Badge className="bg-success text-success-foreground text-xs gap-1">
                    <CheckCircle2 className="h-3 w-3" /> Resolved
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="text-xs gap-1">
                    <Clock className="h-3 w-3" /> Open
                  </Badge>
                )}
                {/* AI badge hidden - feature disabled */}
                {/* {hasAiSuggestion && (
                  <Badge className="bg-accent text-accent-foreground text-xs gap-1">
                    <Sparkles className="h-3 w-3" /> AI
                  </Badge>
                )} */}
              </div>
              <h3 className="font-display font-semibold text-foreground line-clamp-2 group-hover:text-primary transition-colors">
                {question}
              </h3>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {tags?.map((tag) => (
                  <span key={tag} className="inline-block rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">
                    #{tag}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Solver preference: {solverLabel}</p>
              {showAutoDeleteTimer && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Badge variant={countdown.isReminderWindow ? 'destructive' : 'secondary'} className="text-[11px] gap-1">
                    <Clock3 className="h-3 w-3" /> {formatAutoDeleteRemaining(countdown)}
                  </Badge>
                  {countdown.isReminderWindow && (
                    <Badge variant="destructive" className="text-[11px] gap-1">
                      <AlertTriangle className="h-3 w-3" /> Auto-delete in 7 days
                    </Badge>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>by {authorName}</span>
            <div className="flex items-center gap-3">
              {onToggleBookmark && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onToggleBookmark(id);
                  }}
                >
                  <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current text-primary' : ''}`} />
                </Button>
              )}
              <span className="flex items-center gap-1">
                <MessageSquare className="h-3.5 w-3.5" /> {answerCount}
              </span>
              <span>{formatDistanceToNow(new Date(createdAt), { addSuffix: true })}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
};
