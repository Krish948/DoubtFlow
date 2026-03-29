type SubjectSummary = {
  subject: string;
  asked: number;
  resolved: number;
};

type DuplicateCandidate = {
  id: string;
  question: string;
  subject: string;
  created_at: string;
};

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'how', 'i', 'in', 'is', 'it', 'of', 'on', 'or', 'the', 'to', 'what', 'when', 'where', 'why', 'with',
]);

const toTokens = (input: string) => {
  const normalized = input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((word) => word.trim())
    .filter((word) => word.length > 1 && !STOP_WORDS.has(word));

  return new Set(normalized);
};

export const textSimilarity = (left: string, right: string) => {
  const leftTokens = toTokens(left);
  const rightTokens = toTokens(right);

  if (leftTokens.size === 0 && rightTokens.size === 0) return 1;
  if (leftTokens.size === 0 || rightTokens.size === 0) return 0;

  let overlap = 0;
  leftTokens.forEach((token) => {
    if (rightTokens.has(token)) overlap += 1;
  });

  const union = new Set([...leftTokens, ...rightTokens]).size;
  return union ? overlap / union : 0;
};

export const rankDuplicates = (question: string, candidates: DuplicateCandidate[], minScore = 0.35) => {
  return candidates
    .map((candidate) => ({
      ...candidate,
      similarity: textSimilarity(question, candidate.question),
    }))
    .filter((candidate) => candidate.similarity >= minScore)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 3);
};

export const estimateAnswerQuality = (answerText: string) => {
  const text = answerText.trim();
  if (!text) return { score: 0, tier: 'low' as const, signals: [] as string[] };

  const lengthScore = Math.min(35, Math.floor(text.length / 18));
  const structureScore = /\n|\d\.|-\s/.test(text) ? 15 : 0;
  const exampleScore = /(example|for instance|e\.g\.|let us)/i.test(text) ? 15 : 0;
  const explanationScore = /(because|therefore|so that|which means)/i.test(text) ? 15 : 0;
  const confidencePenalty = /(not sure|maybe|i think|guess)/i.test(text) ? 10 : 0;

  const raw = lengthScore + structureScore + exampleScore + explanationScore - confidencePenalty;
  const score = Math.max(0, Math.min(100, raw));

  const signals: string[] = [];
  if (structureScore > 0) signals.push('Well structured');
  if (exampleScore > 0) signals.push('Has example');
  if (explanationScore > 0) signals.push('Explains reasoning');
  if (confidencePenalty > 0) signals.push('Low confidence wording');

  const tier = score >= 55 ? 'high' : score >= 35 ? 'medium' : 'low';
  return { score, tier, signals };
};

export const generateAnswerImprovementHints = (answerText: string) => {
  const quality = estimateAnswerQuality(answerText);
  const hints: string[] = [];

  if (quality.score < 45) {
    hints.push('Add a short step-by-step structure so learners can follow the flow.');
  }
  if (!/(example|for instance|e\.g\.)/i.test(answerText)) {
    hints.push('Include one concrete example with values or a real scenario.');
  }
  if (!/(because|therefore|which means|so that)/i.test(answerText)) {
    hints.push('Explain why each step works, not only what to do.');
  }
  if (answerText.length < 120) {
    hints.push('Expand the answer with a brief recap and common mistakes to avoid.');
  }

  return hints.slice(0, 3);
};

export const calculateLearningStreak = (dates: string[]) => {
  if (dates.length === 0) return 0;

  const sortedDays = [...new Set(
    dates.map((date) => {
      const day = new Date(date);
      day.setHours(0, 0, 0, 0);
      return day.getTime();
    }),
  )].sort((a, b) => b - a);

  let streak = 0;
  let expected = new Date();
  expected.setHours(0, 0, 0, 0);

  for (const day of sortedDays) {
    const expectedTime = expected.getTime();
    if (day === expectedTime) {
      streak += 1;
      expected = new Date(expectedTime - 24 * 60 * 60 * 1000);
      continue;
    }
    if (streak === 0 && day === expectedTime - 24 * 60 * 60 * 1000) {
      streak += 1;
      expected = new Date(day - 24 * 60 * 60 * 1000);
      continue;
    }
    if (day < expectedTime) break;
  }

  return streak;
};

export const buildStudyRecommendations = (subjects: SubjectSummary[]) => {
  const sorted = [...subjects].sort((a, b) => {
    const aRate = a.asked ? a.resolved / a.asked : 0;
    const bRate = b.asked ? b.resolved / b.asked : 0;
    return aRate - bRate || b.asked - a.asked;
  });

  return sorted.slice(0, 3).map((subject) => {
    const resolutionRate = subject.asked ? Math.round((subject.resolved / subject.asked) * 100) : 0;
    const recommendation =
      resolutionRate < 40
        ? 'Revise fundamentals and ask a focused follow-up question.'
        : resolutionRate < 70
          ? 'Practice mixed-difficulty problems and compare solutions.'
          : 'Great progress. Try challenge-level problems for mastery.';

    return {
      ...subject,
      resolutionRate,
      recommendation,
    };
  });
};

export const computeTeacherSla = (openDoubts: Array<{ created_at: string; answerCount: number }>) => {
  const now = Date.now();
  const agesInHours = openDoubts.map((row) => (now - new Date(row.created_at).getTime()) / (1000 * 60 * 60));

  const pendingOver24h = openDoubts.filter((row) => {
    const ageHours = (now - new Date(row.created_at).getTime()) / (1000 * 60 * 60);
    return ageHours >= 24 && row.answerCount === 0;
  }).length;

  const unanswered = openDoubts.filter((row) => row.answerCount === 0).length;
  const avgOpenAgeHours = agesInHours.length ? Number((agesInHours.reduce((sum, age) => sum + age, 0) / agesInHours.length).toFixed(1)) : 0;

  return {
    pendingOver24h,
    unanswered,
    avgOpenAgeHours,
    openCount: openDoubts.length,
  };
};

export const getSeasonLabel = (date = new Date()) => {
  const year = date.getFullYear();
  const month = date.getMonth();
  if (month <= 2) return `Spring ${year}`;
  if (month <= 5) return `Summer ${year}`;
  if (month <= 8) return `Monsoon ${year}`;
  return `Winter ${year}`;
};

export const getWeeklyChallengeProgress = (pointsEarnedThisWeek: number) => {
  const target = 120;
  const progress = Math.min(100, Math.round((pointsEarnedThisWeek / target) * 100));
  return {
    target,
    pointsEarnedThisWeek,
    pointsRemaining: Math.max(0, target - pointsEarnedThisWeek),
    progress,
    completed: pointsEarnedThisWeek >= target,
  };
};