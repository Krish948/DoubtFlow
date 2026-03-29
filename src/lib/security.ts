import { supabase } from '@/integrations/supabase/client';

interface RateWindow {
  count: number;
  expiresAt: number;
}

const rateKey = (action: string) => `rate_limit:${action}`;

export const canPerformAction = (action: string, limit: number, windowMs: number) => {
  const now = Date.now();
  const key = rateKey(action);
  const raw = localStorage.getItem(key);
  const parsed: RateWindow | null = raw ? (JSON.parse(raw) as RateWindow) : null;

  if (!parsed || parsed.expiresAt <= now) {
    const nextWindow: RateWindow = { count: 1, expiresAt: now + windowMs };
    localStorage.setItem(key, JSON.stringify(nextWindow));
    return true;
  }

  if (parsed.count >= limit) return false;

  const updated: RateWindow = { ...parsed, count: parsed.count + 1 };
  localStorage.setItem(key, JSON.stringify(updated));
  return true;
};

export const canUpvoteAuthor = (actorProfileId: string, targetAuthorProfileId: string) => {
  const dayBucket = new Date().toISOString().slice(0, 10);
  const key = `upvote_author:${actorProfileId}:${targetAuthorProfileId}:${dayBucket}`;
  const raw = localStorage.getItem(key);
  const current = raw ? Number(raw) : 0;
  const dailyLimit = 10;

  if (current >= dailyLimit) {
    return false;
  }

  localStorage.setItem(key, String(current + 1));
  return true;
};

export const logAdminAction = async (
  adminUserId: string,
  action: string,
  entityType: string,
  entityId?: string,
  metadata?: Record<string, string | number | boolean | null>,
) => {
  await supabase.from('admin_audit_logs').insert({
    admin_user_id: adminUserId,
    action,
    entity_type: entityType,
    entity_id: entityId ?? null,
    metadata: metadata ?? {},
  });
};
