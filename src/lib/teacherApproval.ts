import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';

export type TeacherApprovalRequest = Tables<'profiles'> & {
  approval_reviewer?: Pick<Tables<'profiles'>, 'id' | 'name'> | null;
};

/**
 * Request to become a teacher
 */
export const requestTeacherApproval = async (profileId: string) => {
  const { data, error } = await supabase
    .from('profiles')
    .update({
      teacher_status: 'pending',
      teacher_approval_requested_at: new Date().toISOString(),
    })
    .eq('id', profileId)
    .select()
    .single();

  if (error) throw error;
  return data;
};

/**
 * Admin: Get all pending teacher approval requests
 */
export const getPendingTeacherRequests = async () => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('teacher_status', 'pending')
    .order('teacher_approval_requested_at', { ascending: true });

  if (error) throw error;
  return data as TeacherApprovalRequest[];
};

/**
 * Admin: Approve teacher
 */
export const approveTeacher = async (
  profileId: string,
  adminProfileId: string,
  reason?: string
) => {
  const { data, error } = await supabase
    .from('profiles')
    .update({
      teacher_status: 'approved',
      role: 'teacher',
      teacher_approval_reviewed_at: new Date().toISOString(),
      teacher_approval_reviewed_by: adminProfileId,
      teacher_approval_reason: reason || null,
    })
    .eq('id', profileId)
    .select()
    .single();

  if (error) throw error;
  return data;
};

/**
 * Admin: Reject teacher approval
 */
export const rejectTeacher = async (
  profileId: string,
  adminProfileId: string,
  reason: string
) => {
  const { data, error } = await supabase
    .from('profiles')
    .update({
      teacher_status: 'rejected',
      teacher_approval_reviewed_at: new Date().toISOString(),
      teacher_approval_reviewed_by: adminProfileId,
      teacher_approval_reason: reason,
    })
    .eq('id', profileId)
    .select()
    .single();

  if (error) throw error;
  return data;
};

/**
 * Check if user can answer doubts based on teacher approval status
 */
export const canAnswerDoubts = async (profileId: string) => {
  const { data, error } = await supabase
    .from('profiles')
    .select('role, teacher_status')
    .eq('id', profileId)
    .single();

  if (error) throw error;
  if (!data) return false;

  // Admins can always answer
  if (data.role === 'admin') return true;

  // Teachers can only answer if approved
  if (data.role === 'teacher') {
    return data.teacher_status === 'approved';
  }

  // Students cannot answer (in basic mode)
  return false;
};

/**
 * Get teacher approval status
 */
export const getTeacherApprovalStatus = async (profileId: string) => {
  const { data, error } = await supabase
    .from('profiles')
    .select('teacher_status, teacher_approval_reason, teacher_approval_reviewed_at')
    .eq('id', profileId)
    .single();

  if (error) throw error;
  return data;
};

/**
 * Reset teacher approval (for reapplication)
 */
export const resetTeacherApproval = async (profileId: string) => {
  const { data, error } = await supabase
    .from('profiles')
    .update({
      teacher_status: 'not_requested',
      teacher_approval_requested_at: null,
      teacher_approval_reviewed_at: null,
      teacher_approval_reviewed_by: null,
      teacher_approval_reason: null,
    })
    .eq('id', profileId)
    .select()
    .single();

  if (error) throw error;
  return data;
};
