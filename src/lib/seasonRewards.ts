import { supabase } from '@/integrations/supabase/client';

type DynamicDb = {
  from: (_table: string) => {
    select: (_query: string) => {
      eq: (_column: string, _value: string) => {
        eq: (_column2: string, _value2: string) => {
          eq: (_column3: string, _value3: string) => {
            maybeSingle: () => Promise<{ data: { id: string } | null }>;
          };
        };
      };
    };
    insert: (_payload: Record<string, unknown>) => Promise<{ error: { code?: string } | null }>;
  };
};

const db = supabase as unknown as DynamicDb;

export const buildSeasonKey = (scope: 'weekly' | 'monthly', date = new Date()) => {
  const year = date.getFullYear();
  if (scope === 'monthly') {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `monthly-${year}-${month}`;
  }

  const firstDay = new Date(date.getFullYear(), 0, 1);
  const pastDays = Math.floor((date.getTime() - firstDay.getTime()) / 86400000);
  const week = Math.ceil((pastDays + firstDay.getDay() + 1) / 7);
  return `weekly-${year}-W${String(week).padStart(2, '0')}`;
};

export const hasClaimedSeasonReward = async (profileId: string, seasonKey: string, rewardType: string) => {
  const { data } = await db
    .from('season_reward_claims')
    .select('id')
    .eq('profile_id', profileId)
    .eq('season_key', seasonKey)
    .eq('reward_type', rewardType)
    .maybeSingle();

  return Boolean(data?.id);
};

export const claimSeasonReward = async (profileId: string, seasonKey: string, rewardType: string) => {
  const { error } = await db.from('season_reward_claims').insert({
    profile_id: profileId,
    season_key: seasonKey,
    reward_type: rewardType,
  });

  if (error?.code === '23505') return { ok: false, reason: 'already-claimed' as const };
  if (error) throw error;
  return { ok: true as const };
};
