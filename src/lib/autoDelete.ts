import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';

export type AutoDeleteJob = Tables<'auto_delete_jobs'>;
export type SoftDeleteLog = Tables<'soft_delete_log'>;

/**
 * Configuration for auto-delete policies
 */
export const AUTO_DELETE_CONFIG = {
  OLD_DOUBTS_MONTHS: 1, // Delete doubts older than 1 month
  OLD_ANSWERS_MONTHS: 1, // Delete answers older than 1 month
  OLD_CHATS_MONTHS: 1, // Delete chat messages older than 1 month
  NOTIFICATION_DAYS_BEFORE: 7, // Notify users 7 days before deletion
} as const;

export type AutoDeleteCountdown = {
  expiresAt: Date;
  remainingMs: number;
  remainingDays: number;
  remainingHours: number;
  isExpired: boolean;
  isReminderWindow: boolean;
};

const addMonths = (date: Date, months: number) => {
  const copy = new Date(date);
  copy.setMonth(copy.getMonth() + months);
  return copy;
};

export const getAutoDeleteExpiry = (createdAtIso: string, months = AUTO_DELETE_CONFIG.OLD_DOUBTS_MONTHS) => {
  const createdAt = new Date(createdAtIso);
  return addMonths(createdAt, months);
};

export const getAutoDeleteCountdown = (
  createdAtIso: string,
  now = new Date(),
  months = AUTO_DELETE_CONFIG.OLD_DOUBTS_MONTHS,
): AutoDeleteCountdown => {
  const expiresAt = getAutoDeleteExpiry(createdAtIso, months);
  const remainingMs = expiresAt.getTime() - now.getTime();
  const isExpired = remainingMs <= 0;
  const safeRemaining = Math.max(0, remainingMs);

  const remainingDays = Math.floor(safeRemaining / (24 * 60 * 60 * 1000));
  const remainingHours = Math.floor((safeRemaining % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
  const reminderWindowMs = AUTO_DELETE_CONFIG.NOTIFICATION_DAYS_BEFORE * 24 * 60 * 60 * 1000;

  return {
    expiresAt,
    remainingMs,
    remainingDays,
    remainingHours,
    isExpired,
    isReminderWindow: !isExpired && safeRemaining <= reminderWindowMs,
  };
};

export const formatAutoDeleteRemaining = (countdown: AutoDeleteCountdown) => {
  if (countdown.isExpired) {
    return 'Scheduled for auto-delete';
  }

  if (countdown.remainingDays > 0) {
    return `${countdown.remainingDays}d ${countdown.remainingHours}h left`;
  }

  return `${countdown.remainingHours}h left`;
};

// ============================================================================
// AUTO DELETE JOB MANAGEMENT
// ============================================================================

/**
 * Create or update auto-delete job schedule
 */
export const scheduleAutoDeleteJob = async (
  jobType: 'monthly_cleanup' | 'notification_cleanup'
) => {
  const now = new Date();
  const nextRun = jobType === 'monthly_cleanup'
    ? new Date(now.getFullYear(), now.getMonth() + 1, 1)
    : new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days

  const { data, error } = await supabase
    .from('auto_delete_jobs')
    .upsert({
      job_type: jobType,
      next_run_at: nextRun.toISOString(),
      status: 'pending',
    }, {
      onConflict: 'job_type',
    })
    .select()
    .single();

  if (error) throw error;
  return data;
};

/**
 * Get pending auto-delete jobs
 */
export const getPendingAutoDeleteJobs = async () => {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('auto_delete_jobs')
    .select('*')
    .eq('status', 'pending')
    .lt('next_run_at', now);

  if (error) throw error;
  return data as AutoDeleteJob[];
};

/**
 * Mark auto-delete job as running
 */
export const markJobRunning = async (jobId: string) => {
  const { error } = await supabase
    .from('auto_delete_jobs')
    .update({ status: 'running' })
    .eq('id', jobId);

  if (error) throw error;
};

/**
 * Mark auto-delete job as completed
 */
export const markJobCompleted = async (jobId: string) => {
  const { data, error } = await supabase
    .from('auto_delete_jobs')
    .update({
      status: 'completed',
      last_run_at: new Date().toISOString(),
      next_run_at: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString(),
    })
    .eq('id', jobId)
    .select()
    .single();

  if (error) throw error;
  return data;
};

// ============================================================================
// AUTO DELETE LOGIC
// ============================================================================

/**
 * Find old doubts eligible for deletion (older than X months, no recent activity)
 */
export const findOldDoubtsForDeletion = async (monthsOld: number = AUTO_DELETE_CONFIG.OLD_DOUBTS_MONTHS) => {
  const cutoffDate = new Date();
  cutoffDate.setMonth(cutoffDate.getMonth() - monthsOld);

  const { data, error } = await supabase
    .from('doubts')
    .select('id, posted_by, created_at')
    .lt('created_at', cutoffDate.toISOString())
    .eq('status', 'resolved'); // Only delete resolved doubts

  if (error) throw error;
  return data || [];
};

/**
 * Find old answers eligible for deletion
 */
export const findOldAnswersForDeletion = async (monthsOld: number = AUTO_DELETE_CONFIG.OLD_ANSWERS_MONTHS) => {
  const cutoffDate = new Date();
  cutoffDate.setMonth(cutoffDate.getMonth() - monthsOld);

  const { data, error } = await supabase
    .from('answers')
    .select('id, answered_by, created_at')
    .lt('created_at', cutoffDate.toISOString());

  if (error) throw error;
  return data || [];
};

/**
 * Find old chat messages eligible for deletion
 */
export const findOldChatMessagesForDeletion = async (monthsOld: number = AUTO_DELETE_CONFIG.OLD_CHATS_MONTHS) => {
  const cutoffDate = new Date();
  cutoffDate.setMonth(cutoffDate.getMonth() - monthsOld);

  const { data, error } = await supabase
    .from('chat_messages')
    .select('id, conversation_id, created_at')
    .lt('created_at', cutoffDate.toISOString())
    .eq('is_deleted', false); // Only soft-delete undeleteed messages

  if (error) throw error;
  return data || [];
};

/**
 * Soft delete a doubt (archive)
 */
export const softDeleteDoubt = async (doubtId: string) => {
  // In this system, we soft-delete by marking or archiving
  // Implementation depends on your archival strategy
  const { error: logError } = await supabase
    .from('soft_delete_log')
    .insert({
      table_name: 'doubts',
      record_id: doubtId,
      deleted_reason: 'auto_delete_old_data',
    });

  if (logError) throw logError;

  // You might want to move to archive table or mark as archived
  return { success: true };
};

/**
 * Soft delete answers
 */
export const softDeleteAnswers = async (answerIds: string[]) => {
  if (answerIds.length === 0) return { success: true };

  const { error: logError } = await supabase
    .from('soft_delete_log')
    .insert(
      answerIds.map(id => ({
        table_name: 'answers',
        record_id: id,
        deleted_reason: 'auto_delete_old_data',
      }))
    );

  if (logError) throw logError;

  // Hard delete old answers for monthly cleanup.
  const { error: deleteError } = await supabase
    .from('answers')
    .delete()
    .in('id', answerIds);

  if (deleteError) throw deleteError;
  return { success: true };
};

/**
 * Soft delete chat messages
 */
export const softDeleteChatMessages = async (messageIds: string[]) => {
  if (messageIds.length === 0) return { success: true };

  const { error: logError } = await supabase
    .from('soft_delete_log')
    .insert(
      messageIds.map(id => ({
        table_name: 'chat_messages',
        record_id: id,
        deleted_reason: 'auto_delete_old_data',
      }))
    );

  if (logError) throw logError;

  const { error: deleteError } = await supabase
    .from('chat_messages')
    .update({ is_deleted: true, deleted_at: new Date().toISOString() })
    .in('id', messageIds);

  if (deleteError) throw deleteError;
  return { success: true };
};

// ============================================================================
// NOTIFICATIONS
// ============================================================================

/**
 * Get users affected by upcoming auto-delete
 */
export const getUsersForDeletionNotification = async () => {
  const cutoffDate = new Date();
  cutoffDate.setMonth(cutoffDate.getMonth() - AUTO_DELETE_CONFIG.OLD_DOUBTS_MONTHS);

  // Users with old doubts about to be deleted
  const { data, error } = await supabase
    .from('doubts')
    .select('posted_by(id, user_id, email)')
    .lt('created_at', new Date(cutoffDate.getTime() + AUTO_DELETE_CONFIG.NOTIFICATION_DAYS_BEFORE * 24 * 60 * 60 * 1000).toISOString())
    .gt('created_at', cutoffDate.toISOString());

  if (error) throw error;
  return data || [];
};

/**
 * Log deletion notification sent to user
 */
export const logDeletionNotification = async (
  userId: string,
  notificationType: string,
  dataType: string
) => {
  const { error } = await supabase
    .from('notification_logs')
    .insert({
      user_id: userId,
      notification_type: `auto_delete_${notificationType}_${dataType}`,
      email_sent_at: new Date().toISOString(),
      delivered: true,
    });

  if (error) throw error;
};
