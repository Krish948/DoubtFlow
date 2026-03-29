import { createClient } from 'npm:@supabase/supabase-js@2';

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const workerToken = Deno.env.get('AUTO_DELETE_WORKER_TOKEN') ?? '';

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

const AUTO_DELETE_CONFIG = {
  RETENTION_MONTHS: 1,
  REMINDER_DAYS_BEFORE: 7,
  BUCKET_NAME: 'doubt-images',
  STORAGE_DELETE_BATCH_SIZE: 100,
} as const;

type JobStatus = 'pending' | 'running' | 'completed' | 'failed';

interface AutoDeleteResult {
  success: boolean;
  message: string;
  cutoffIso: string;
  reminderCutoffIso: string;
  deleted: {
    doubts: number;
    answers: number;
    chatMessages: number;
    secureChatMessages: number;
    secureChats: number;
    chatConversations: number;
    storageImages: number;
  };
  remindersSent: {
    doubts: number;
    answers: number;
  };
  errors: string[];
}

const getCutoffIso = (): string => {
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - AUTO_DELETE_CONFIG.RETENTION_MONTHS);
  return cutoff.toISOString();
};

const getReminderCutoffIso = (cutoffIso: string): string => {
  const reminderCutoff = new Date(cutoffIso);
  reminderCutoff.setDate(reminderCutoff.getDate() + AUTO_DELETE_CONFIG.REMINDER_DAYS_BEFORE);
  return reminderCutoff.toISOString();
};

const chunk = <T>(arr: T[], size: number): T[][] => {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
};

const extractStoragePathFromPublicUrl = (url: string, bucket: string): string | null => {
  try {
    const parsed = new URL(url);
    const marker = `/storage/v1/object/public/${bucket}/`;
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return null;

    const encodedPath = parsed.pathname.slice(idx + marker.length);
    const path = decodeURIComponent(encodedPath);
    return path.length > 0 ? path : null;
  } catch {
    return null;
  }
};

const ensureMonthlyJobRow = async () => {
  const nextRunAt = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString();

  const { error } = await supabase
    .from('auto_delete_jobs')
    .upsert(
      {
        job_type: 'monthly_cleanup',
        status: 'pending',
        next_run_at: nextRunAt,
      },
      { onConflict: 'job_type' }
    );

  if (error) throw error;
};

const updateJobStatus = async (status: JobStatus) => {
  const updates: Record<string, string> = {
    status,
    updated_at: new Date().toISOString(),
  };

  if (status === 'completed') {
    updates.last_run_at = new Date().toISOString();
    updates.next_run_at = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString();
  }

  const { error } = await supabase
    .from('auto_delete_jobs')
    .update(updates)
    .eq('job_type', 'monthly_cleanup');

  if (error) throw error;
};

const logDeletes = async (tableName: string, ids: string[]) => {
  if (ids.length === 0) return;

  const logs = ids.map((id) => ({
    table_name: tableName,
    record_id: id,
    deleted_reason: 'auto_delete_monthly_cleanup',
  }));

  const { error } = await supabase.from('soft_delete_log').insert(logs);
  if (error) throw error;
};

const deleteStorageImages = async (paths: string[], errors: string[]): Promise<number> => {
  if (paths.length === 0) return 0;

  let deleted = 0;
  const deduped = [...new Set(paths)];

  for (const part of chunk(deduped, AUTO_DELETE_CONFIG.STORAGE_DELETE_BATCH_SIZE)) {
    const { error } = await supabase.storage
      .from(AUTO_DELETE_CONFIG.BUCKET_NAME)
      .remove(part);

    if (error) {
      errors.push(`Storage delete batch failed: ${error.message}`);
      continue;
    }

    deleted += part.length;
  }

  return deleted;
};

const sendReminderLogs = async (cutoffIso: string, reminderCutoffIso: string) => {
  const [doubtsRes, answersRes] = await Promise.all([
    supabase
      .from('doubts')
      .select('id, posted_by, profiles!doubts_posted_by_fkey(user_id)')
      .gte('created_at', cutoffIso)
      .lt('created_at', reminderCutoffIso),
    supabase
      .from('answers')
      .select('id, answered_by, profiles!answers_answered_by_fkey(user_id)')
      .gte('created_at', cutoffIso)
      .lt('created_at', reminderCutoffIso),
  ]);

  if (doubtsRes.error) throw doubtsRes.error;
  if (answersRes.error) throw answersRes.error;

  const reminderType = 'auto_delete_reminder_week';
  const allDoubts = (doubtsRes.data ?? []) as Array<{
    id: string;
    posted_by?: string;
    profiles: { user_id: string | null } | null;
  }>;
  const allAnswers = (answersRes.data ?? []) as Array<{
    id: string;
    answered_by?: string;
    profiles: { user_id: string | null } | null;
  }>;

  const candidateProfileIds = [
    ...allDoubts.map((row) => row.posted_by).filter(Boolean),
    ...allAnswers.map((row) => row.answered_by).filter(Boolean),
  ] as string[];

  const { data: prefRows, error: prefError } = candidateProfileIds.length > 0
    ? await supabase
        .from('profile_preferences')
        .select('profile_id, auto_delete_opt_out')
        .in('profile_id', candidateProfileIds)
    : { data: [], error: null };

  if (prefError) throw prefError;

  const optedOutProfiles = new Set(
    (prefRows ?? [])
      .filter((row: { profile_id: string; auto_delete_opt_out: boolean }) => row.auto_delete_opt_out)
      .map((row: { profile_id: string }) => row.profile_id),
  );

  const doubts = allDoubts.filter((row) => !row.posted_by || !optedOutProfiles.has(row.posted_by));
  const answers = allAnswers.filter((row) => !row.answered_by || !optedOutProfiles.has(row.answered_by));

  const doubtIds = doubts.map((row) => row.id);
  const answerIds = answers.map((row) => row.id);

  const [existingDoubtRemindersRes, existingAnswerRemindersRes] = await Promise.all([
    doubtIds.length > 0
      ? supabase
          .from('notification_logs')
          .select('related_doubt_id')
          .eq('notification_type', reminderType)
          .in('related_doubt_id', doubtIds)
      : Promise.resolve({ data: [], error: null }),
    answerIds.length > 0
      ? supabase
          .from('notification_logs')
          .select('related_answer_id')
          .eq('notification_type', reminderType)
          .in('related_answer_id', answerIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (existingDoubtRemindersRes.error) throw existingDoubtRemindersRes.error;
  if (existingAnswerRemindersRes.error) throw existingAnswerRemindersRes.error;

  const existingDoubtIds = new Set((existingDoubtRemindersRes.data ?? []).map((row: { related_doubt_id: string | null }) => row.related_doubt_id));
  const existingAnswerIds = new Set((existingAnswerRemindersRes.data ?? []).map((row: { related_answer_id: string | null }) => row.related_answer_id));

  const doubtLogs = doubts
    .filter((row) => row.profiles?.user_id && !existingDoubtIds.has(row.id))
    .map((row) => ({
      user_id: row.profiles?.user_id,
      notification_type: reminderType,
      related_doubt_id: row.id,
      delivered: true,
    }));

  const answerLogs = answers
    .filter((row) => row.profiles?.user_id && !existingAnswerIds.has(row.id))
    .map((row) => ({
      user_id: row.profiles?.user_id,
      notification_type: reminderType,
      related_answer_id: row.id,
      delivered: true,
    }));

  if (doubtLogs.length > 0) {
    const { error } = await supabase.from('notification_logs').insert(doubtLogs);
    if (error) throw error;
  }

  if (answerLogs.length > 0) {
    const { error } = await supabase.from('notification_logs').insert(answerLogs);
    if (error) throw error;
  }

  return {
    doubts: doubtLogs.length,
    answers: answerLogs.length,
  };
};

const runMonthlyCleanup = async (): Promise<AutoDeleteResult> => {
  const cutoffIso = getCutoffIso();
  const reminderCutoffIso = getReminderCutoffIso(cutoffIso);
  const result: AutoDeleteResult = {
    success: true,
    message: '',
    cutoffIso,
    reminderCutoffIso,
    deleted: {
      doubts: 0,
      answers: 0,
      chatMessages: 0,
      secureChatMessages: 0,
      secureChats: 0,
      chatConversations: 0,
      storageImages: 0,
    },
    remindersSent: {
      doubts: 0,
      answers: 0,
    },
    errors: [],
  };

  try {
    await ensureMonthlyJobRow();
    await updateJobStatus('running');

    result.remindersSent = await sendReminderLogs(cutoffIso, reminderCutoffIso);

    const [
      oldDoubtsRes,
      oldAnswersRes,
      oldChatMessagesRes,
      oldSecureChatMessagesRes,
      oldSecureChatsRes,
      oldChatConversationsRes,
    ] = await Promise.all([
      supabase.from('doubts').select('id, image_url, posted_by').lt('created_at', cutoffIso),
      supabase.from('answers').select('id, image_url, answered_by').lt('created_at', cutoffIso),
      supabase.from('chat_messages').select('id, image_url').lt('created_at', cutoffIso),
      supabase.from('secure_chat_messages').select('id').lt('created_at', cutoffIso),
      supabase.from('secure_chats').select('id').lt('updated_at', cutoffIso),
      supabase.from('chat_conversations').select('id').lt('updated_at', cutoffIso),
    ]);

    const queryErrors = [
      oldDoubtsRes.error,
      oldAnswersRes.error,
      oldChatMessagesRes.error,
      oldSecureChatMessagesRes.error,
      oldSecureChatsRes.error,
      oldChatConversationsRes.error,
    ].filter(Boolean);

    if (queryErrors.length > 0) {
      throw new Error(queryErrors.map((e) => (e as Error).message).join(' | '));
    }

    const oldDoubts = oldDoubtsRes.data ?? [];
    const oldAnswers = oldAnswersRes.data ?? [];
    const oldChatMessages = oldChatMessagesRes.data ?? [];
    const oldSecureChatMessages = oldSecureChatMessagesRes.data ?? [];
    const oldSecureChats = oldSecureChatsRes.data ?? [];
    const oldChatConversations = oldChatConversationsRes.data ?? [];

    const candidateProfileIds = [
      ...oldDoubts.map((row) => row.posted_by).filter(Boolean),
      ...oldAnswers.map((row) => row.answered_by).filter(Boolean),
    ] as string[];

    const { data: prefRows, error: prefError } = candidateProfileIds.length > 0
      ? await supabase
          .from('profile_preferences')
          .select('profile_id, auto_delete_opt_out')
          .in('profile_id', candidateProfileIds)
      : { data: [], error: null };

    if (prefError) throw prefError;

    const optedOutProfiles = new Set(
      (prefRows ?? [])
        .filter((row: { profile_id: string; auto_delete_opt_out: boolean }) => row.auto_delete_opt_out)
        .map((row: { profile_id: string }) => row.profile_id),
    );

    const deletableDoubts = oldDoubts.filter((row) => !row.posted_by || !optedOutProfiles.has(row.posted_by));
    const deletableAnswers = oldAnswers.filter((row) => !row.answered_by || !optedOutProfiles.has(row.answered_by));

    const storagePaths = [
      ...deletableDoubts.map((row) => row.image_url).filter(Boolean),
      ...deletableAnswers.map((row) => row.image_url).filter(Boolean),
      ...oldChatMessages.map((row) => row.image_url).filter(Boolean),
    ]
      .map((url) => extractStoragePathFromPublicUrl(url as string, AUTO_DELETE_CONFIG.BUCKET_NAME))
      .filter((path): path is string => Boolean(path));

    result.deleted.storageImages = await deleteStorageImages(storagePaths, result.errors);

    await Promise.all([
      logDeletes('doubts', deletableDoubts.map((row) => row.id)),
      logDeletes('answers', deletableAnswers.map((row) => row.id)),
      logDeletes('chat_messages', oldChatMessages.map((row) => row.id)),
      logDeletes('secure_chat_messages', oldSecureChatMessages.map((row) => row.id)),
      logDeletes('secure_chats', oldSecureChats.map((row) => row.id)),
      logDeletes('chat_conversations', oldChatConversations.map((row) => row.id)),
    ]);

    if (oldSecureChatMessages.length > 0) {
      const { error } = await supabase
        .from('secure_chat_messages')
        .delete()
        .in('id', oldSecureChatMessages.map((row) => row.id));
      if (error) throw error;
      result.deleted.secureChatMessages = oldSecureChatMessages.length;
    }

    if (oldSecureChats.length > 0) {
      const { error } = await supabase
        .from('secure_chats')
        .delete()
        .in('id', oldSecureChats.map((row) => row.id));
      if (error) throw error;
      result.deleted.secureChats = oldSecureChats.length;
    }

    if (oldChatMessages.length > 0) {
      const { error } = await supabase
        .from('chat_messages')
        .delete()
        .in('id', oldChatMessages.map((row) => row.id));
      if (error) throw error;
      result.deleted.chatMessages = oldChatMessages.length;
    }

    if (oldChatConversations.length > 0) {
      const { error } = await supabase
        .from('chat_conversations')
        .delete()
        .in('id', oldChatConversations.map((row) => row.id));
      if (error) throw error;
      result.deleted.chatConversations = oldChatConversations.length;
    }

    if (deletableAnswers.length > 0) {
      const { error } = await supabase
        .from('answers')
        .delete()
        .in('id', deletableAnswers.map((row) => row.id));
      if (error) throw error;
      result.deleted.answers = deletableAnswers.length;
    }

    if (deletableDoubts.length > 0) {
      const { error } = await supabase
        .from('doubts')
        .delete()
        .in('id', deletableDoubts.map((row) => row.id));
      if (error) throw error;
      result.deleted.doubts = deletableDoubts.length;
    }

    await updateJobStatus('completed');

    result.message = `Monthly auto-delete completed for records older than ${AUTO_DELETE_CONFIG.RETENTION_MONTHS} month(s).`;
    return result;
  } catch (error) {
    result.success = false;
    result.errors.push((error as Error).message);
    result.message = 'Monthly auto-delete failed.';

    try {
      await updateJobStatus('failed');
    } catch (statusError) {
      result.errors.push(`Failed to update job status: ${(statusError as Error).message}`);
    }

    return result;
  }
};

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const allowedToken = workerToken || supabaseServiceRoleKey;

  if (!token || token !== allowedToken) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  const result = await runMonthlyCleanup();

  return new Response(JSON.stringify(result), {
    status: result.success ? 200 : 500,
    headers: { 'Content-Type': 'application/json' },
  });
});
