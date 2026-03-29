import { useEffect, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SubjectSelector } from '@/components/SubjectSelector';
import { getErrorMessage } from '@/lib/errors';
import { canPerformAction } from '@/lib/security';
import { awardReputation } from '@/lib/reputation';
import { rankDuplicates } from '@/lib/insights';
import { autoAssignDoubtToTeacher } from '@/lib/profilePreferences';
import { uploadImage, validateImageFile } from '@/lib/imageUpload';
import { toast } from 'sonner';
import { Loader2, Sparkles, ChevronRight, Check, Upload, X, AlertCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { Tables } from '@/integrations/supabase/types';

type SolverPreference = 'anyone' | 'teachers_only' | 'specific_teacher';
type FormStep = 1 | 2 | 3;

const STEPS = [
  { number: 1, label: 'Question', icon: '❓' },
  { number: 2, label: 'Details & Preferences', icon: '⚙️' },
  { number: 3, label: 'Review', icon: '✓' },
];

const PostDoubt = () => {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState<FormStep>(1);
  const [subject, setSubject] = useState('');
  const [question, setQuestion] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [solverPreference, setSolverPreference] = useState<SolverPreference>('anyone');
  const [preferredTeacherId, setPreferredTeacherId] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [teachers, setTeachers] = useState<Array<Pick<Tables<'profiles'>, 'id' | 'name'>>>([]);
  const [duplicateMatches, setDuplicateMatches] = useState<Array<{ id: string; question: string; subject: string; similarity: number }>>([]);
  const [allowDuplicatePost, setAllowDuplicatePost] = useState(false);
  const [loading, setLoading] = useState(false);

  const isStudent = profile?.role === 'student';

  // Validation helpers
  const isStep1Valid = subject && question.trim();
  const isStep2Valid = true; // Tags and image are optional
  const hasValidSolverPreference = !isStudent || (solverPreference !== 'specific_teacher' || preferredTeacherId);
  const isStep3Valid = isStep1Valid && isStep2Valid && hasValidSolverPreference;

  const handleNextStep = async () => {
    if (step === 1 && !isStep1Valid) {
      toast.error('Please fill in subject and question');
      return;
    }

    if (step === 1 && !allowDuplicatePost) {
      const { data: recentDoubts } = await supabase
        .from('doubts')
        .select('id, question, subject, created_at')
        .eq('subject', subject)
        .order('created_at', { ascending: false })
        .limit(30);

      const ranked = rankDuplicates(
        question.trim(),
        (recentDoubts ?? []) as Array<{ id: string; question: string; subject: string; created_at: string }>,
      );

      if (ranked.length > 0) {
        setDuplicateMatches(ranked);
        toast.error('Similar doubts found. Review them before proceeding.');
        return;
      }
    }

    if (step === 2 && isStudent && solverPreference === 'specific_teacher' && !preferredTeacherId) {
      toast.error('Please select a preferred teacher');
      return;
    }

    setStep((prev) => (prev + 1) as FormStep);
    window.scrollTo(0, 0);
  };

  const handlePrevStep = () => {
    setStep((prev) => (prev - 1) as FormStep);
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    if (!isStudent) return;
    supabase
      .from('profiles')
      .select('id, name')
      .eq('role', 'teacher')
      .order('name', { ascending: true })
      .then(({ data }) => {
        setTeachers((data as Array<Pick<Tables<'profiles'>, 'id' | 'name'>>) ?? []);
      });
  }, [isStudent]);

  const handleImageChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateImageFile(file);
    if (!validation.valid) {
      toast.error(validation.error);
      e.target.value = '';
      return;
    }

    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview(null);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!profile) return;
    if (!subject || !question.trim()) {
      toast.error('Please fill in all required fields');
      return;
    }

    if (isStudent && solverPreference === 'specific_teacher' && !preferredTeacherId) {
      toast.error('Please select a preferred teacher');
      return;
    }

    if (!canPerformAction('doubt_post', 3, 60_000)) {
      toast.error('Rate limit reached. Please wait before posting another doubt.');
      return;
    }

    setLoading(true);
    const tags = tagsInput.split(',').map((t) => t.trim()).filter(Boolean);

    try {
      let uploadedImage: { url: string; filename: string } | null = null;
      if (imageFile) {
        uploadedImage = await uploadImage(imageFile, 'doubts');
      }

      const fallbackPayload = {
        subject,
        question: question.trim(),
        tags,
        posted_by: profile.id,
      };

      const basePayload = {
        ...fallbackPayload,
        image_url: uploadedImage?.url ?? null,
        image_filename: uploadedImage?.filename ?? null,
      };

      const extendedPayload = {
        ...basePayload,
        solver_preference: isStudent ? solverPreference : 'anyone',
        preferred_solver_profile_id: isStudent && solverPreference === 'specific_teacher' ? preferredTeacherId : null,
      };

      let doubt: { id: string } | null = null;

      const primaryInsert = await supabase
        .from('doubts')
        .insert(extendedPayload)
        .select('id')
        .single();

      if (!primaryInsert.error) {
        doubt = primaryInsert.data;
      } else {
        const errorText = (primaryInsert.error.message || '').toLowerCase();
        const missingNewColumns =
          errorText.includes('solver_preference') ||
          errorText.includes('preferred_solver_profile_id') ||
          errorText.includes('image_url') ||
          errorText.includes('image_filename') ||
          errorText.includes('column') && errorText.includes('does not exist');

        if (!missingNewColumns) {
          throw primaryInsert.error;
        }

        // Backward-compatible fallback if DB migration is not applied yet.
        const fallbackInsert = await supabase
          .from('doubts')
          .insert(fallbackPayload)
          .select('id')
          .single();

        if (fallbackInsert.error) throw fallbackInsert.error;
        doubt = fallbackInsert.data;
      }

      if (!doubt) {
        throw new Error('Doubt could not be created');
      }

      await awardReputation(profile.id, 5, 'Curious Learner');

      if (isStudent && solverPreference !== 'specific_teacher') {
        try {
          const assignedTeacher = await autoAssignDoubtToTeacher(doubt.id, subject);
          if (assignedTeacher) {
            toast.message('Doubt auto-routed to a specialist teacher based on subject and load.');
          }
        } catch {
          // Keep posting flow successful even if auto-routing fails.
        }
      }

      // AI suggestion feature disabled
      // try {
      //   const resp = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-suggest`, {
      //     method: 'POST',
      //     headers: {
      //       'Content-Type': 'application/json',
      //       Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      //     },
      //     body: JSON.stringify({ doubtId: doubt.id, question: question.trim(), subject }),
      //   });
      //   if (!resp.ok) console.warn('AI suggestion failed');
      // } catch {
      //   console.warn('AI suggestion request failed');
      // }

      toast.success('Doubt posted!');
      setAllowDuplicatePost(false);
      setDuplicateMatches([]);
      setImageFile(null);
      setImagePreview(null);
      navigate(`/doubts/${doubt.id}`);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to post doubt'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary/5 via-background to-background">
      {/* Hero Section */}
      <div className="border-b border-border/50 bg-gradient-to-r from-primary/10 via-accent/5 to-background py-12 md:py-16">
        <div className="container">
          <div className="flex items-center gap-3 mb-4">
            <Sparkles className="h-8 w-8 text-primary" />
            <h1 className="font-display text-4xl md:text-5xl font-bold text-foreground">Ask a Question</h1>
          </div>
          <p className="text-lg text-muted-foreground max-w-2xl">
            Share your doubt with the community. Teachers and peers can verify and guide you.
          </p>
        </div>
      </div>

      <div className="container py-12">
        {/* Step Indication */}
        <div className="mb-8">
          <div className="flex justify-between mb-4">
            {STEPS.map((s) => (
              <div key={s.number} className="flex flex-col items-center">
                <div className={`h-12 w-12 rounded-full flex items-center justify-center font-bold text-lg transition-all ${
                  s.number < step
                    ? 'bg-primary text-white'
                    : s.number === step
                      ? 'bg-primary/20 text-primary border-2 border-primary'
                      : 'bg-muted text-muted-foreground'
                }`}>
                  {s.number < step ? <Check className="h-6 w-6" /> : s.icon}
                </div>
                <p className={`text-xs font-medium mt-2 ${s.number === step ? 'text-primary' : 'text-muted-foreground'}`}>
                  {s.label}
                </p>
              </div>
            ))}
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-primary to-accent transition-all duration-300"
              style={{ width: `${((step - 1) / (STEPS.length - 1)) * 100}%` }}
            />
          </div>
        </div>

        {/* Form Card */}
        <div className="max-w-2xl mx-auto">
          <Card className="border-border/50">
            <CardHeader>
              <CardTitle className="text-2xl">{STEPS[step - 1].label}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Step 1: Subject & Question */}
              {step === 1 && (
                <div className="space-y-6">
                  {duplicateMatches.length > 0 && (
                    <div className="rounded-xl border border-yellow-500/50 bg-yellow-500/5 p-4">
                      <div className="flex gap-3">
                        <AlertCircle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-yellow-900 mb-2">Similar Questions Found</p>
                          <p className="text-sm text-yellow-800 mb-3">
                            These questions might already have answers. Review them first:
                          </p>
                          <div className="space-y-2">
                            {duplicateMatches.slice(0, 2).map((match) => (
                              <Link key={match.id} to={`/doubts/${match.id}`} className="block text-sm text-blue-600 hover:underline break-words">
                                → {match.question.substring(0, 70)}...
                              </Link>
                            ))}
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="mt-3"
                            onClick={() => {
                              setAllowDuplicatePost(true);
                              setDuplicateMatches([]);
                            }}
                          >
                            Continue Anyway
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="subject" className="text-base font-semibold">Subject *</Label>
                    <p className="text-sm text-muted-foreground">What academic subject is this about?</p>
                    <SubjectSelector
                      value={subject}
                      onValueChange={setSubject}
                      placeholder="Select subject..."
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="question" className="text-base font-semibold">Your Question *</Label>
                    <p className="text-sm text-muted-foreground">Be specific and provide context to help others understand</p>
                    <Textarea
                      id="question"
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="Describe your problem in detail. What have you already tried? Any error messages?"
                      rows={6}
                      required
                      className="resize-none"
                    />
                    <p className="text-xs text-muted-foreground">
                      {question.length} characters ({Math.ceil(question.length / 10)} words)
                    </p>
                  </div>
                </div>
              )}

              {/* Step 2: Details & Preferences */}
              {step === 2 && (
                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="image" className="text-base font-semibold flex items-center gap-2">
                      <Upload className="h-4 w-4" /> Upload Image (Optional)
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Add a screenshot or diagram (JPG, PNG, GIF, WebP • Max 5MB)
                    </p>
                    {!imagePreview ? (
                      <Input
                        id="image"
                        type="file"
                        accept="image/jpeg,image/png,image/gif,image/webp"
                        onChange={handleImageChange}
                        disabled={loading}
                        className="cursor-pointer"
                      />
                    ) : (
                      <div className="space-y-3">
                        <div className="rounded-lg border border-border/50 overflow-hidden bg-background/50">
                          <img src={imagePreview} alt="Doubt preview" className="max-h-96 w-full object-cover" />
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={removeImage}
                          className="w-full"
                        >
                          <X className="h-4 w-4 mr-2" /> Remove Image
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="h-px bg-border/50" />

                  <div className="space-y-2">
                    <Label htmlFor="tags" className="text-base font-semibold">Topic Tags (Optional)</Label>
                    <p className="text-sm text-muted-foreground">Add relevant keywords separated by commas</p>
                    <Input
                      id="tags"
                      value={tagsInput}
                      onChange={(e) => setTagsInput(e.target.value)}
                      placeholder="e.g. calculus, derivatives, optimization"
                      className="text-sm"
                    />
                    {tagsInput && (
                      <div className="flex flex-wrap gap-2 pt-2">
                        {tagsInput.split(',').map((tag) => tag.trim()).filter(Boolean).map((tag) => (
                          <Badge key={tag} variant="secondary">{tag}</Badge>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="h-px bg-border/50" />

                  {isStudent ? (
                    <div className="space-y-2">
                      <Label className="text-base font-semibold">Who Should Respond?</Label>
                      <p className="text-sm text-muted-foreground">Choose who can answer your question</p>
                      <div className="space-y-3 mt-4">
                        {[
                          { value: 'anyone', label: 'Anyone', description: 'Students or teachers' },
                          { value: 'teachers_only', label: 'Teachers Only', description: 'Only verified teachers' },
                          { value: 'specific_teacher', label: 'Specific Teacher', description: 'One particular teacher' },
                        ].map((option) => (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => setSolverPreference(option.value as SolverPreference)}
                            className={`w-full text-left rounded-lg border-2 p-4 transition-all ${
                              solverPreference === option.value
                                ? 'border-primary bg-primary/5'
                                : 'border-border/50 hover:border-border'
                            }`}
                          >
                            <p className="font-semibold text-foreground">{option.label}</p>
                            <p className="text-sm text-muted-foreground">{option.description}</p>
                          </button>
                        ))}
                      </div>

                      {solverPreference === 'specific_teacher' && (
                        <div className="space-y-2 mt-4">
                          <Label htmlFor="teacher" className="text-base font-semibold">Select Teacher *</Label>
                          <Select value={preferredTeacherId} onValueChange={setPreferredTeacherId}>
                            <SelectTrigger id="teacher" className="h-12">
                              <SelectValue placeholder="Choose a teacher..." />
                            </SelectTrigger>
                            <SelectContent>
                              {teachers.length === 0 ? (
                                <SelectItem value="none" disabled>No teachers available</SelectItem>
                              ) : (
                                teachers.map((teacher) => (
                                  <SelectItem key={teacher.id} value={teacher.id}>{teacher.name}</SelectItem>
                                ))
                              )}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-lg border-2 border-dashed border-border/50 bg-background/50 p-8 text-center">
                      <p className="text-muted-foreground">
                        As a {profile?.role}, questions are automatically routed to the appropriate responder.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Step 3: Review */}
              {step === 3 && (
                <div className="space-y-4">
                  <div className="rounded-lg border border-border/50 bg-background/50 p-4 space-y-3">
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground uppercase">Subject</p>
                      <p className="text-foreground font-semibold mt-1">{subject}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground uppercase">Question</p>
                      <p className="text-foreground line-clamp-3 mt-1">{question}</p>
                    </div>
                    {tagsInput && (
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">Tags</p>
                        <div className="flex flex-wrap gap-2">
                          {tagsInput.split(',').map((tag) => tag.trim()).filter(Boolean).map((tag) => (
                            <Badge key={tag} variant="secondary">{tag}</Badge>
                          ))}
                        </div>
                      </div>
                    )}
                    {imagePreview && (
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">Image</p>
                        <img src={imagePreview} alt="Doubt preview" className="max-h-32 rounded-md border border-border/50" />
                      </div>
                    )}
                    {isStudent && (
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground uppercase">Responses From</p>
                        <p className="text-foreground mt-1">
                          {solverPreference === 'anyone' && 'Anyone (Students or Teachers)'}
                          {solverPreference === 'teachers_only' && 'Teachers Only'}
                          {solverPreference === 'specific_teacher' && `${teachers.find((t) => t.id === preferredTeacherId)?.name || 'Selected Teacher'}`}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Navigation Buttons */}
              <div className="flex gap-3 pt-6 border-t border-border/50">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePrevStep}
                  disabled={step === 1 || loading}
                  className="flex-1"
                >
                  Previous
                </Button>
                {step !== 3 ? (
                  <Button
                    type="button"
                    onClick={handleNextStep}
                    disabled={loading}
                    className="flex-1"
                  >
                    Next
                    <ChevronRight className="h-4 w-4 ml-2" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={handleSubmit}
                    disabled={loading || !isStep3Valid}
                    size="lg"
                    className="flex-1 bg-gradient-to-r from-primary to-accent"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Posting...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4 mr-2" />
                        Post Doubt
                      </>
                    )}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Info Card */}
          <div className="mt-6 rounded-lg border border-border/50 bg-background/50 p-4 text-sm text-muted-foreground">
            <p>💡 <strong>Pro Tip:</strong> Clear and detailed questions get better answers. Include what you've already tried!</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PostDoubt;
