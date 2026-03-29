import { supabase } from '@/integrations/supabase/client';

export type ReportTargetType = 'doubt' | 'answer' | 'user';

export const submitReport = async (
  reporterProfileId: string,
  targetType: ReportTargetType,
  targetId: string,
  reason: string,
) => {
  await supabase.from('reports').insert({
    reporter_profile_id: reporterProfileId,
    target_type: targetType,
    target_id: targetId,
    reason,
  });
};

export interface ReportRow {
  id: string;
  target_type: ReportTargetType;
  target_id: string;
  reason: string;
  status: 'pending' | 'reviewed' | 'resolved';
  created_at: string;
}

export const getReports = async (): Promise<ReportRow[]> => {
  const { data } = await supabase.from('reports').select('id, target_type, target_id, reason, status, created_at').order('created_at', { ascending: false });
  return (data ?? []) as ReportRow[];
};

export const updateReportStatus = async (reportId: string, status: 'reviewed' | 'resolved', reviewerProfileId: string) => {
  await supabase.from('reports').update({ status, reviewed_at: new Date().toISOString(), reviewed_by_profile_id: reviewerProfileId }).eq('id', reportId);
};
