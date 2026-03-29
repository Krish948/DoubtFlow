import { supabase } from '@/integrations/supabase/client';

export interface NotificationSettings {
  email_notifications_enabled: boolean;
  notify_on_answer: boolean;
  notify_on_comment: boolean;
  notify_on_upvote: boolean;
  notification_frequency: 'immediately' | 'daily' | 'weekly';
}

export const defaultNotificationSettings: NotificationSettings = {
  email_notifications_enabled: false,
  notify_on_answer: false,
  notify_on_comment: false,
  notify_on_upvote: false,
  notification_frequency: 'immediately',
};

export const getNotificationSettings = async (userId: string) => {
  const { data, error } = await supabase
    .from('notification_settings')
    .select('*')
    .eq('user_id', userId)
    .single();
  
  if (error) return defaultNotificationSettings;
  return data || defaultNotificationSettings;
};

export const updateNotificationSettings = async (
  userId: string,
  settings: Partial<NotificationSettings>
) => {
  const { error } = await supabase
    .from('notification_settings')
    .upsert({
      user_id: userId,
      ...settings,
      updated_at: new Date().toISOString(),
    });
  
  if (error) throw error;
};

export const sendNotificationEmail = async (
  email: string,
  subject: string,
  message: string
) => {
  const { error } = await supabase.functions.invoke('send-notification-email', {
    body: { email, subject, message },
  });
  
  if (error) throw error;
};
