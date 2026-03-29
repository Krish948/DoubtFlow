import { supabase } from '@/integrations/supabase/client';

type ReputationDb = {
  from: (_table: string) => {
    select: (_query: string) => {
      eq: (_column: string, _value: string) => {
        maybeSingle: () => Promise<{ data: { points?: number; badges?: string[] } | null }>;
      };
    };
    upsert: (_payload: Record<string, unknown>) => Promise<unknown>;
  };
};

const db = supabase as unknown as ReputationDb;

export const POINTS_PER_LEVEL = 100;

export const POINTS_SYSTEM = [
  { action: 'Ask a doubt', points: 5, badge: 'Curious Learner' },
  { action: 'Post an answer', points: 8, badge: 'Contributor' },
  { action: 'Answer upvoted', points: 2, badge: 'Upvoted' },
  { action: 'Answer verified', points: 20, badge: 'Verified Expert' },
] as const;

export const levelFromPoints = (points: number) => Math.max(1, Math.floor(points / POINTS_PER_LEVEL) + 1);

export const getLevelProgress = (points: number) => {
  const level = levelFromPoints(points);
  const currentLevelStart = (level - 1) * POINTS_PER_LEVEL;
  const nextLevelStart = level * POINTS_PER_LEVEL;
  const pointsInLevel = points - currentLevelStart;
  const progressPercent = Math.min(100, Math.max(0, (pointsInLevel / POINTS_PER_LEVEL) * 100));

  return {
    level,
    currentLevelStart,
    nextLevelStart,
    pointsToNextLevel: Math.max(0, nextLevelStart - points),
    progressPercent,
  };
};

export const awardReputation = async (profileId: string, pointsDelta: number, badge?: string) => {
  try {
    const { data } = await db.from('user_reputation').select('points, badges').eq('profile_id', profileId).maybeSingle();
    const currentPoints = Number(data?.points ?? 0);
    const currentBadges = Array.isArray(data?.badges) ? data.badges : [];
    const nextPoints = Math.max(0, currentPoints + pointsDelta);
    const nextBadges = badge && !currentBadges.includes(badge) ? [...currentBadges, badge] : currentBadges;

    await db.from('user_reputation').upsert({
      profile_id: profileId,
      points: nextPoints,
      level: levelFromPoints(nextPoints),
      badges: nextBadges,
      updated_at: new Date().toISOString(),
    });
  } catch (error) {
    // Do not block core user actions (posting/upvoting/verifying) if reputation write fails.
    console.warn('Failed to update user_reputation:', error);
  }
};

export interface LeaderboardEntry {
  profileId: string;
  name: string;
  role: string;
  points: number;
  level: number;
  badges: string[];
  badgeCount: number;
}

export const getLeaderboard = async (): Promise<LeaderboardEntry[]> => {
  const [profilesRes, doubtsRes, answersRes] = await Promise.all([
    supabase.from('profiles').select('id, name, role'),
    supabase.from('doubts').select('posted_by'),
    supabase.from('answers').select('answered_by, upvotes, is_verified'),
  ]);

  const profiles = profilesRes.data ?? [];
  const doubts = doubtsRes.data ?? [];
  const answers = answersRes.data ?? [];

  const doubtsByProfile = new Map<string, number>();
  const answersByProfile = new Map<string, number>();
  const answerUpvotesByProfile = new Map<string, number>();
  const verifiedAnswersByProfile = new Map<string, number>();

  doubts.forEach((doubt) => {
    doubtsByProfile.set(doubt.posted_by, (doubtsByProfile.get(doubt.posted_by) ?? 0) + 1);
  });

  answers.forEach((answer) => {
    answersByProfile.set(answer.answered_by, (answersByProfile.get(answer.answered_by) ?? 0) + 1);
    answerUpvotesByProfile.set(answer.answered_by, (answerUpvotesByProfile.get(answer.answered_by) ?? 0) + Math.max(0, Number(answer.upvotes ?? 0)));
    if (answer.is_verified) {
      verifiedAnswersByProfile.set(answer.answered_by, (verifiedAnswersByProfile.get(answer.answered_by) ?? 0) + 1);
    }
  });

  const leaderboard = profiles
    .filter((profile) => profile.role !== 'admin')
    .map((profile) => {
    const doubtsCount = doubtsByProfile.get(profile.id) ?? 0;
    const answersCount = answersByProfile.get(profile.id) ?? 0;
    const upvotesOnAnswers = answerUpvotesByProfile.get(profile.id) ?? 0;
    const verifiedCount = verifiedAnswersByProfile.get(profile.id) ?? 0;

    const points =
      doubtsCount * 5 +
      answersCount * 8 +
      upvotesOnAnswers * 2 +
      verifiedCount * 20;

    const badges: string[] = [];
    if (doubtsCount > 0) badges.push('Curious Learner');
    if (answersCount > 0) badges.push('Contributor');
    if (upvotesOnAnswers > 0) badges.push('Upvoted');
    if (verifiedCount > 0) badges.push('Verified Expert');

    if (points >= 250) badges.push('Rising Star');
    if (points >= 500) badges.push('Top Mentor');

      return {
        profileId: profile.id,
        name: profile.name ?? 'Unknown',
        role: profile.role ?? 'student',
        points,
        level: levelFromPoints(points),
        badges,
        badgeCount: badges.length,
      } satisfies LeaderboardEntry;
    });

  return leaderboard
    .sort((a, b) => b.points - a.points || b.level - a.level || b.badgeCount - a.badgeCount)
    .slice(0, 50);
};
