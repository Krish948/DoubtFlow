import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';
import { getErrorMessage } from '@/lib/errors';
import type { Tables } from '@/integrations/supabase/types';
import { toggleBookmark, getBookmarkedDoubtIds } from '@/lib/bookmarks';
import { submitReport } from '@/lib/reports';
import { editAnswer, editDoubt } from '@/lib/editHistory';
import { formatAutoDeleteRemaining, getAutoDeleteCountdown } from '@/lib/autoDelete';
import { awardReputation } from '@/lib/reputation';
import { canPerformAction, canUpvoteAuthor } from '@/lib/security';
import { uploadImage, validateImageFile } from '@/lib/imageUpload';
import { EditHistory } from '@/components/EditHistory';
import { AiSuggestionView } from '@/components/AiSuggestionView';
import {
  Sparkles, CheckCircle2, Clock, ThumbsUp, ShieldCheck, Loader2, RefreshCw, MessageSquare, Bookmark, Flag,
  Pencil, Save, X, AlertTriangle, Clock3,
} from 'lucide-react';

type DoubtWithAuthor = Tables<'doubts'> & {
  profiles: Pick<Tables<'profiles'>, 'id' | 'name'> | null;
  preferred_solver: Pick<Tables<'profiles'>, 'name'> | null;
};

type AnswerWithProfile = Tables<'answers'> & {
  profiles: Pick<Tables<'profiles'>, 'name' | 'role'> | null;
};

const DoubtDetail = () => {
  const { id } = useParams<{ id: string }>();
  const { profile, user } = useAuth();
  const [doubt, setDoubt] = useState<DoubtWithAuthor | null>(null);
  const [answers, setAnswers] = useState<AnswerWithProfile[]>([]);
  const [newAnswer, setNewAnswer] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [userUpvotes, setUserUpvotes] = useState<Set<string>>(new Set());
  const [bookmarked, setBookmarked] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [answerImageFile, setAnswerImageFile] = useState<File | null>(null);
  const [answerImagePreview, setAnswerImagePreview] = useState<string | null>(null);
  const [isEditingQuestion, setIsEditingQuestion] = useState(false);
  const [editedQuestion, setEditedQuestion] = useState('');
  const [savingQuestion, setSavingQuestion] = useState(false);
  const [editingAnswerId, setEditingAnswerId] = useState<string | null>(null);
  const [editedAnswerText, setEditedAnswerText] = useState('');
  const [savingAnswerId, setSavingAnswerId] = useState<string | null>(null);
  const [now, setNow] = useState(new Date());

  const fetchData = useCallback(async () => {
    if (!id) return;
    setLoading(true);

    const [doubtRes, answersRes] = await Promise.all([
      supabase.from('doubts').select('*, profiles!doubts_posted_by_fkey(name, id), preferred_solver:profiles!doubts_preferred_solver_profile_id_fkey(name)').eq('id', id).single(),
      supabase.from('answers').select('*, profiles!answers_answered_by_fkey(name, role)').eq('doubt_id', id).order('upvotes', { ascending: false }),
    ]);

    setDoubt(doubtRes.data as DoubtWithAuthor | null);
    setAnswers(answersRes.data as AnswerWithProfile[]);

    if (profile) {
      const { data: upvotes } = await supabase.from('answer_upvotes').select('answer_id').eq('user_id', profile.id);
      setUserUpvotes(new Set(upvotes?.map(u => u.answer_id) || []));
    }

    if (user && id) {
      const bookmarkSet = await getBookmarkedDoubtIds(user.id);
      setBookmarked(bookmarkSet.has(id));
    }

    setLoading(false);
  }, [id, profile, user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 60_000);

    return () => clearInterval(timer);
  }, []);

  const handleAnswerImageChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateImageFile(file);
    if (!validation.valid) {
      toast.error(validation.error);
      e.target.value = '';
      return;
    }

    setAnswerImageFile(file);
    setAnswerImagePreview(URL.createObjectURL(file));
  };

  const removeAnswerImage = () => {
    setAnswerImageFile(null);
    setAnswerImagePreview(null);
  };

  const submitAnswer = async () => {
    if (!profile || (!newAnswer.trim() && !answerImageFile)) return;
    if (!canPerformAction('answer_post', 5, 60_000)) {
      toast.error('Rate limit reached. Please wait before posting again.');
      return;
    }

    setSubmitting(true);
    try {
      let uploadedImage: { url: string; filename: string } | null = null;
      if (answerImageFile) {
        uploadedImage = await uploadImage(answerImageFile, 'answers');
      }

      const answerText = newAnswer.trim() || 'See attached solution image.';
      const insertPayload = {
        doubt_id: id!,
        answer_text: answerText,
        answered_by: profile.id,
        image_url: uploadedImage?.url ?? null,
        image_filename: uploadedImage?.filename ?? null,
      };

      const { error } = await supabase.from('answers').insert(insertPayload);

      if (error) {
        const errorText = (error.message || '').toLowerCase();
        const missingImageColumns =
          errorText.includes('image_url') ||
          errorText.includes('image_filename') ||
          errorText.includes('column') && errorText.includes('does not exist');

        if (!missingImageColumns) {
          throw error;
        }

        const { error: fallbackError } = await supabase.from('answers').insert({
          doubt_id: id!,
          answer_text: answerText,
          answered_by: profile.id,
        });
        if (fallbackError) throw fallbackError;
      }

      setNewAnswer('');
      setAnswerImageFile(null);
      setAnswerImagePreview(null);
      await awardReputation(profile.id, 8, 'Helper');
      toast.success('Answer posted!');
      await fetchData();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to post answer'));
    } finally {
      setSubmitting(false);
    }
  };

  const toggleUpvote = async (answerId: string) => {
    if (!profile) return toast.error('Please sign in to upvote');
    const hasUpvoted = userUpvotes.has(answerId);

    try {
      if (hasUpvoted) {
        await supabase.from('answer_upvotes').delete().eq('answer_id', answerId).eq('user_id', profile.id);
        await supabase.from('answers').update({ upvotes: (answers.find(a => a.id === answerId)?.upvotes || 1) - 1 }).eq('id', answerId);
      } else {
        const targetAuthor = answers.find(a => a.id === answerId)?.answered_by;
        if (targetAuthor && !canUpvoteAuthor(profile.id, targetAuthor)) {
          toast.error('Too many upvotes for same author today');
          return;
        }
        await supabase.from('answer_upvotes').insert({ answer_id: answerId, user_id: profile.id });
        await supabase.from('answers').update({ upvotes: (answers.find(a => a.id === answerId)?.upvotes || 0) + 1 }).eq('id', answerId);
        const answerOwner = answers.find(a => a.id === answerId)?.answered_by;
        if (answerOwner) await awardReputation(answerOwner, 2, 'Upvoted');
      }
      await fetchData();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to update upvote'));
    }
  };

  const handleToggleBookmark = async () => {
    if (!user || !id) return;
    try {
      const result = await toggleBookmark(user.id, id);
      setBookmarked(result);
      toast.success(result ? 'Added to bookmarks' : 'Removed from bookmarks');
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to update bookmark'));
    }
  };

  const handleSubmitReport = async () => {
    if (!profile || !reportReason.trim() || !id) return;
    try {
      await submitReport(profile.id, 'doubt', id, reportReason.trim());
      toast.success('Report submitted');
      setReportReason('');
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to submit report'));
    }
  };

  // AI suggestion feature disabled
  // const handleRegenerateAI = async () => {
  //   if (!id) return;
  //   setRegenerating(true);
  //   try {
  //     const resp = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-suggest`, {
  //       method: 'POST',
  //       headers: {
  //         'Content-Type': 'application/json',
  //         Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
  //       },
  //       body: JSON.stringify({ doubtId: id, question: doubt?.question, subject: doubt?.subject }),
  //     });
  //     if (!resp.ok) throw new Error('AI suggestion failed');
  //     toast.success('Regenerating AI suggestion...');
  //     setTimeout(() => fetchData(), 2000);
  //   } catch (err: unknown) {
  //     toast.error(getErrorMessage(err, 'Failed to regenerate'));
  //   } finally {
  //     setRegenerating(false);
  //   }
  // };

  const startQuestionEdit = () => {
    if (!doubt) return;
    setEditedQuestion(doubt.question);
    setIsEditingQuestion(true);
  };

  const cancelQuestionEdit = () => {
    setIsEditingQuestion(false);
    setEditedQuestion('');
  };

  const saveQuestionEdit = async () => {
    if (!profile || !doubt) return;
    const nextQuestion = editedQuestion.trim();
    if (!nextQuestion) {
      toast.error('Question cannot be empty');
      return;
    }

    setSavingQuestion(true);
    try {
      if (profile.id !== doubt.posted_by) {
        toast.error('You can only edit your own question');
        return;
      }

      await editDoubt(doubt.id, { question: nextQuestion });

      setIsEditingQuestion(false);
      setEditedQuestion('');
      toast.success('Question updated');
      await fetchData();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to update question'));
    } finally {
      setSavingQuestion(false);
    }
  };

  const startAnswerEdit = (answerId: string, currentText: string) => {
    setEditingAnswerId(answerId);
    setEditedAnswerText(currentText);
  };

  const cancelAnswerEdit = () => {
    setEditingAnswerId(null);
    setEditedAnswerText('');
  };

  const saveAnswerEdit = async (answerId: string) => {
    if (!profile) return;
    const nextText = editedAnswerText.trim();
    if (!nextText) {
      toast.error('Answer cannot be empty');
      return;
    }

    setSavingAnswerId(answerId);
    try {
      const targetAnswer = answers.find((answer) => answer.id === answerId);
      if (!targetAnswer || targetAnswer.answered_by !== profile.id) {
        toast.error('You can only edit your own answer');
        return;
      }

      await editAnswer(answerId, { answer_text: nextText });

      setEditingAnswerId(null);
      setEditedAnswerText('');
      toast.success('Answer updated');
      await fetchData();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to update answer'));
    } finally {
      setSavingAnswerId(null);
    }
  };

  if (loading) return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  if (!doubt) return <div className="page-shell py-20 text-center text-muted-foreground">Doubt not found.</div>;

  const doubtCountdown = getAutoDeleteCountdown(doubt.created_at, now);

  return (
    <div className="page-shell max-w-3xl space-y-6">
      {/* Question Header */}
      <div className="panel-surface p-6">
        <div className="flex items-start gap-3 mb-4">
          <Badge variant="outline">{doubt.subject}</Badge>
          {doubt.status === 'resolved' ? (
            <Badge className="bg-success/20 text-success border-success/50"><CheckCircle2 className="h-3 w-3 mr-1" /> Resolved</Badge>
          ) : (
            <Badge className="bg-warning/20 text-warning border-warning/50"><Clock className="h-3 w-3 mr-1" /> Open</Badge>
          )}
        </div>

        {isEditingQuestion ? (
          <div className="mb-3 space-y-3">
            <Textarea
              value={editedQuestion}
              onChange={(e) => setEditedQuestion(e.target.value)}
              rows={4}
              className="resize-none"
            />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={saveQuestionEdit} disabled={savingQuestion || !editedQuestion.trim()} className="gap-1">
                {savingQuestion ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />} Save
              </Button>
              <Button size="sm" variant="outline" onClick={cancelQuestionEdit} className="gap-1">
                <X className="h-3 w-3" /> Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-start gap-2">
              <h1 className="font-display text-2xl font-bold">{doubt.question}</h1>
              {((doubt as { edit_count?: number }).edit_count ?? 0) > 0 && (
                <Badge variant="secondary" className="mt-1 text-[10px] uppercase tracking-wide">
                  Edited
                </Badge>
              )}
            </div>
            {profile?.id === doubt.posted_by && (
              <Button size="sm" variant="outline" onClick={startQuestionEdit} className="gap-1">
                <Pencil className="h-3 w-3" /> Edit
              </Button>
            )}
          </div>
        )}

        {doubt.image_url && (
          <img
            src={doubt.image_url}
            alt="Doubt"
            className="mb-4 max-h-96 w-full rounded-lg border border-border/60 object-contain"
          />
        )}

        <div className="flex flex-wrap gap-1.5 mb-4">
          {doubt.tags?.map((t: string) => <span key={t} className="badge-subtle">#{t}</span>)}
        </div>

        <div className="flex items-center justify-between text-xs text-muted-foreground border-t border-border/40 pt-4">
          <span>Asked by <strong>{doubt.profiles?.name}</strong> · {formatDistanceToNow(new Date(doubt.created_at), { addSuffix: true })}</span>
          <div className="action-group items-center">
            {profile?.id === doubt.posted_by && (
              <>
                <Badge variant={doubtCountdown.isReminderWindow ? 'destructive' : 'secondary'} className="gap-1">
                  <Clock3 className="h-3 w-3" /> {formatAutoDeleteRemaining(doubtCountdown)}
                </Badge>
                {doubtCountdown.isReminderWindow && (
                  <Badge variant="destructive" className="gap-1">
                    <AlertTriangle className="h-3 w-3" /> Auto-delete in 7 days
                  </Badge>
                )}
              </>
            )}
            <EditHistory
              entityId={doubt.id}
              entityType="doubt"
              editCount={(doubt as { edit_count?: number }).edit_count ?? 0}
            />
            <Button variant={bookmarked ? 'default' : 'outline'} size="sm" onClick={handleToggleBookmark} className="gap-1">
              <Bookmark className={`h-4 w-4 ${bookmarked ? 'fill-current' : ''}`} /> Watch
            </Button>
          </div>
        </div>
      </div>

      {/* AI Suggestion feature disabled */}

      {/* Answer Form */}
      {user && (
        <div className="panel-surface p-6">
          <h3 className="section-title">Share Your Answer</h3>
          <Textarea
            value={newAnswer}
            onChange={e => setNewAnswer(e.target.value)}
            placeholder="Provide a clear and helpful answer..."
            rows={3}
            className="resize-none text-sm mb-3"
          />

          <Input
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp"
            onChange={handleAnswerImageChange}
            disabled={submitting}
            className="mb-2"
          />
          <p className="mb-3 text-xs text-muted-foreground">Optional: upload a solution image (50KB to 5MB)</p>

          {answerImagePreview && (
            <div className="mb-3 space-y-2">
              <img src={answerImagePreview} alt="Answer preview" className="max-h-64 rounded-lg border border-border/60" />
              <Button type="button" variant="outline" size="sm" onClick={removeAnswerImage}>
                Remove image
              </Button>
            </div>
          )}

          <Button onClick={submitAnswer} disabled={submitting || (!newAnswer.trim() && !answerImageFile)} className="w-full">
            {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <MessageSquare className="mr-2 h-4 w-4" />}
            Post Answer
          </Button>
        </div>
      )}

      {/* Answers */}
      <div>
        <h2 className="section-title flex items-center gap-2"><MessageSquare className="h-5 w-5" /> Answers ({answers.length})</h2>
        {answers.length === 0 ? (
          <div className="empty-state"><p className="text-muted-foreground">No answers yet. Be the first to help!</p></div>
        ) : (
          <div className="space-y-4">
            {answers.map(a => (
              <div key={a.id} className={`panel-surface p-5 border-l-4 ${a.is_verified ? 'border-l-success' : 'border-l-muted'}`}>
                {(() => {
                  const answerCountdown = getAutoDeleteCountdown(a.created_at, now);

                  return (
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-sm text-foreground">{a.profiles?.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{a.profiles?.role} · {formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}</p>
                    {profile?.id === a.answered_by && (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Badge variant={answerCountdown.isReminderWindow ? 'destructive' : 'secondary'} className="gap-1 text-[11px]">
                          <Clock3 className="h-3 w-3" /> {formatAutoDeleteRemaining(answerCountdown)}
                        </Badge>
                        {answerCountdown.isReminderWindow && (
                          <Badge variant="destructive" className="gap-1 text-[11px]">
                            <AlertTriangle className="h-3 w-3" /> Auto-delete in 7 days
                          </Badge>
                        )}
                      </div>
                    )}
                  </div>
                  {a.is_verified && <Badge className="bg-success/20 text-success border-success/50 text-xs gap-1"><ShieldCheck className="h-3 w-3" /> Verified</Badge>}
                </div>
                  );
                })()}

                {editingAnswerId === a.id ? (
                  <div className="mb-3 space-y-3">
                    <Textarea
                      value={editedAnswerText}
                      onChange={(e) => setEditedAnswerText(e.target.value)}
                      rows={4}
                      className="resize-none text-sm"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        onClick={() => saveAnswerEdit(a.id)}
                        disabled={savingAnswerId === a.id || !editedAnswerText.trim()}
                        className="gap-1"
                      >
                        {savingAnswerId === a.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />} Save
                      </Button>
                      <Button size="sm" variant="outline" onClick={cancelAnswerEdit} className="gap-1">
                        <X className="h-3 w-3" /> Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="mb-3">
                    <div className="mb-1 flex items-center gap-2">
                      {((a as { edit_count?: number }).edit_count ?? 0) > 0 && (
                        <Badge variant="secondary" className="text-[10px] uppercase tracking-wide">
                          Edited
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">{a.answer_text}</p>
                  </div>
                )}

                {a.image_url && (
                  <img
                    src={a.image_url}
                    alt="Solution"
                    className="mb-3 max-h-80 w-full rounded-lg border border-border/60 object-contain"
                  />
                )}

                <div className="flex items-center gap-2 pt-3 border-t border-border/40">
                  <EditHistory
                    entityId={a.id}
                    entityType="answer"
                    editCount={(a as { edit_count?: number }).edit_count ?? 0}
                  />
                  <Button
                    variant={userUpvotes.has(a.id) ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => toggleUpvote(a.id)}
                    className="gap-1 text-xs h-8"
                  >
                    <ThumbsUp className={`h-3 w-3 ${userUpvotes.has(a.id) ? 'fill-current' : ''}`} /> {a.upvotes}
                  </Button>
                  {profile?.id === a.answered_by && editingAnswerId !== a.id && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => startAnswerEdit(a.id, a.answer_text)}
                      className="gap-1 text-xs h-8"
                    >
                      <Pencil className="h-3 w-3" /> Edit
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Report */}
      <details className="panel-surface p-4">
        <summary className="cursor-pointer font-medium text-sm text-muted-foreground hover:text-foreground">Report Issue</summary>
        <div className="mt-4 form-group">
          <Input placeholder="Describe the issue..." value={reportReason} onChange={e => setReportReason(e.target.value)} className="text-sm mb-2" />
          <Button variant="outline" size="sm" onClick={handleSubmitReport} className="text-xs">
            <Flag className="h-3 w-3 mr-1" /> Submit Report
          </Button>
        </div>
      </details>
    </div>
  );
};

export default DoubtDetail;
