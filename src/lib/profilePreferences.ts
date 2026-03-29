import { supabase } from '@/integrations/supabase/client';

type ProfilePreferences = {
  profile_id: string;
  teacher_specializations: string[];
  teacher_queue_notifications: boolean;
  teacher_auto_verify: boolean;
  auto_delete_opt_out: boolean;
  student_learning_goal: string | null;
  student_interests: string[];
  student_weekly_target: number;
  student_anonymous_preference: boolean;
  updated_at: string;
};

type DynamicDb = {
  from: (_table: string) => {
    select: (_query?: string) => {
      eq: (_column: string, _value: string | number | boolean) => {
        single: () => Promise<{ data: ProfilePreferences | null; error: { code?: string } | null }>;
        maybeSingle: () => Promise<{ data: ProfilePreferences | null; error: { code?: string } | null }>;
      };
      in: (_column: string, _values: string[]) => Promise<{ data: Array<{ preferred_solver_profile_id: string | null }> | null }>;
      order: (_column: string, _opts: { ascending: boolean }) => {
        limit: (_count: number) => Promise<{ data: Array<{ profile_id: string; teacher_specializations: string[] }> | null }>;
      };
    };
    upsert: (_payload: Record<string, unknown>) => Promise<{ error: Error | null }>;
    update: (_payload: Record<string, unknown>) => {
      eq: (_column: string, _value: string) => Promise<{ error: Error | null }>;
    };
  };
};

const db = supabase as unknown as DynamicDb;

export const defaultProfilePreferences = {
  teacher_specializations: [] as string[],
  teacher_queue_notifications: true,
  teacher_auto_verify: false,
  auto_delete_opt_out: false,
  student_learning_goal: '',
  student_interests: [] as string[],
  student_weekly_target: 5,
  student_anonymous_preference: false,
};

export const getProfilePreferences = async (profileId: string) => {
  const { data, error } = await db.from('profile_preferences').select('*').eq('profile_id', profileId).maybeSingle();
  if (error || !data) return { ...defaultProfilePreferences };

  return {
    teacher_specializations: Array.isArray(data.teacher_specializations) ? data.teacher_specializations : [],
    teacher_queue_notifications: Boolean(data.teacher_queue_notifications),
    teacher_auto_verify: Boolean(data.teacher_auto_verify),
    auto_delete_opt_out: Boolean(data.auto_delete_opt_out),
    student_learning_goal: data.student_learning_goal ?? '',
    student_interests: Array.isArray(data.student_interests) ? data.student_interests : [],
    student_weekly_target: Number(data.student_weekly_target ?? 5),
    student_anonymous_preference: Boolean(data.student_anonymous_preference),
  };
};

export const saveAutoDeletePreference = async (profileId: string, autoDeleteOptOut: boolean) => {
  const { error } = await db.from('profile_preferences').upsert({
    profile_id: profileId,
    auto_delete_opt_out: autoDeleteOptOut,
    updated_at: new Date().toISOString(),
  });

  if (error) throw error;
};

export const saveTeacherPreferences = async (
  profileId: string,
  payload: {
    teacher_specializations: string[];
    teacher_queue_notifications: boolean;
    teacher_auto_verify: boolean;
  },
) => {
  const { error } = await db.from('profile_preferences').upsert({
    profile_id: profileId,
    ...payload,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
};

export const saveStudentPreferences = async (
  profileId: string,
  payload: {
    student_learning_goal: string;
    student_interests: string[];
    student_weekly_target: number;
    student_anonymous_preference: boolean;
  },
) => {
  const { error } = await db.from('profile_preferences').upsert({
    profile_id: profileId,
    ...payload,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
};

export const listTeacherPrioritySubjects = async (profileId: string) => {
  const prefs = await getProfilePreferences(profileId);
  return prefs.teacher_specializations;
};

export const suggestTeacherForSubject = async (subject: string) => {
  const { data: teacherPrefs } = await db
    .from('profile_preferences')
    .select('profile_id, teacher_specializations')
    .order('updated_at', { ascending: false })
    .limit(200);

  const candidates = (teacherPrefs ?? []).filter((row) => Array.isArray(row.teacher_specializations) && row.teacher_specializations.includes(subject));
  if (candidates.length === 0) return null;

  const candidateIds = candidates.map((row) => row.profile_id);
  const { data: openAssigned } = await db.from('doubts').select('preferred_solver_profile_id').in('preferred_solver_profile_id', candidateIds);

  const loadByTeacher = new Map<string, number>();
  candidateIds.forEach((id) => loadByTeacher.set(id, 0));
  (openAssigned ?? []).forEach((row) => {
    if (!row.preferred_solver_profile_id) return;
    loadByTeacher.set(row.preferred_solver_profile_id, (loadByTeacher.get(row.preferred_solver_profile_id) ?? 0) + 1);
  });

  return [...candidateIds].sort((a, b) => (loadByTeacher.get(a) ?? 0) - (loadByTeacher.get(b) ?? 0))[0] ?? null;
};

export const autoAssignDoubtToTeacher = async (doubtId: string, subject: string) => {
  const teacherId = await suggestTeacherForSubject(subject);
  if (!teacherId) return null;

  const { error } = await db.from('doubts').update({
    solver_preference: 'specific_teacher',
    preferred_solver_profile_id: teacherId,
  }).eq('id', doubtId);

  if (error) throw error;
  return teacherId;
};
