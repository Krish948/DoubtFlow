import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useDomain } from '@/contexts/DomainContext';
import { useTheme } from '@/contexts/ThemeContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Trash2, Plus, Save, Eye, EyeOff, Lock, Download, AlertTriangle, User, Palette, Shield } from 'lucide-react';
import { ThemePanel } from '@/components/ThemePanel';
import { PreferencesPanel } from '@/components/panels/PreferencesPanel';
import {
  getNotificationSettings,
  updateNotificationSettings,
  NotificationSettings,
  defaultNotificationSettings,
} from '@/lib/notifications';
import { getProfilePreferences, saveAutoDeletePreference, saveStudentPreferences, saveTeacherPreferences } from '@/lib/profilePreferences';
import { getErrorMessage } from '@/lib/errors';

const Settings = () => {
  const { user, profile, refreshProfile } = useAuth();
  const { t } = useLanguage();
  const { allowedDomains, setAllowedDomains } = useDomain();
  const { theme } = useTheme();
  const { toast } = useToast();
  
  const isAdmin = profile?.role === 'admin';
  const isTeacher = profile?.role === 'teacher';
  const isStudent = profile?.role === 'student';

  // Profile state
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState(profile?.name || '');
  const [profileBio, setProfileBio] = useState(profile?.bio || '');
  const [profilePublic, setProfilePublic] = useState(profile?.profile_public || false);
  const [loadingProfile, setLoadingProfile] = useState(false);

  // Role-specific state
  const [teacherSettings, setTeacherSettings] = useState({
    autoVerify: false,
    specializations: [] as string[],
    queueNotifications: true,
    responseTemplates: {} as Record<string, string>,
  });
  
  const [studentSettings, setStudentSettings] = useState({
    learningGoals: '',
    interests: [] as string[],
    weeklyTarget: 5,
    anonymousPreference: false,
    notifyAnswers: true,
  });
  
  const [adminSettings, setAdminSettings] = useState({
    moderationLevel: 'medium',
    systemNotifications: true,
  });
  const [autoDeleteOptOut, setAutoDeleteOptOut] = useState(false);

  // Security state
  const [changePassword, setChangePassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loadingPassword, setLoadingPassword] = useState(false);

  // Deletion state
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [loadingDelete, setLoadingDelete] = useState(false);

  // Domain state
  const [newDomain, setNewDomain] = useState('');
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(
    defaultNotificationSettings
  );

  useEffect(() => {
    if (user) {
      getNotificationSettings(user.id)
        .then(settings => setNotificationSettings(settings))
        .catch(error => console.error('Error loading notification settings:', error));
    }
    setProfileName(profile?.name || '');
    setProfileBio(profile?.bio || '');
    setProfilePublic(profile?.profile_public || false);

    if (profile?.id) {
      getProfilePreferences(profile.id)
        .then((prefs) => {
          setTeacherSettings((prev) => ({
            ...prev,
            autoVerify: prefs.teacher_auto_verify,
            queueNotifications: prefs.teacher_queue_notifications,
            specializations: prefs.teacher_specializations,
          }));
          setStudentSettings((prev) => ({
            ...prev,
            learningGoals: prefs.student_learning_goal,
            interests: prefs.student_interests,
            weeklyTarget: prefs.student_weekly_target,
            anonymousPreference: prefs.student_anonymous_preference,
          }));
          setAutoDeleteOptOut(prefs.auto_delete_opt_out);
        })
        .catch(() => {
          // Keep defaults when preferences are unavailable.
        });
    }
  }, [user, profile]);

  const handleSaveTeacherSettings = () => {
    if (!isTeacher || !profile?.id) return;
    saveTeacherPreferences(profile.id, {
      teacher_auto_verify: teacherSettings.autoVerify,
      teacher_queue_notifications: teacherSettings.queueNotifications,
      teacher_specializations: teacherSettings.specializations,
    })
      .then(() => {
        toast({
          title: t('common.success'),
          description: 'Teacher settings saved. Dashboard and queue priority updated.',
        });
      })
      .catch((error: unknown) => {
        toast({
          title: t('common.error'),
          description: getErrorMessage(error, 'Failed to save teacher settings'),
          variant: 'destructive',
        });
      });
  };

  const handleSaveStudentSettings = () => {
    if (!isStudent || !profile?.id) return;
    saveStudentPreferences(profile.id, {
      student_learning_goal: studentSettings.learningGoals,
      student_interests: studentSettings.interests,
      student_weekly_target: studentSettings.weeklyTarget,
      student_anonymous_preference: studentSettings.anonymousPreference,
    })
      .then(() => {
        toast({
          title: t('common.success'),
          description: 'Student settings saved',
        });
      })
      .catch((error: unknown) => {
        toast({
          title: t('common.error'),
          description: getErrorMessage(error, 'Failed to save student settings'),
          variant: 'destructive',
        });
      });
  };

  // Profile handlers
  const handleSaveProfile = async () => {
    if (!user) return;
    setLoadingProfile(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          name: profileName,
          bio: profileBio,
          profile_public: profilePublic,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', user.id);

      if (error) throw error;
      await refreshProfile();
      setEditingProfile(false);
      toast({
        title: t('common.success'),
        description: 'Profile updated successfully',
      });
    } catch (error: unknown) {
      toast({
        title: t('common.error'),
        description: getErrorMessage(error, 'Failed to update profile'),
        variant: 'destructive',
      });
    } finally {
      setLoadingProfile(false);
    }
  };

  // Password handler
  const handleChangePassword = async () => {
    if (newPassword !== confirmPassword) {
      toast({
        title: t('common.error'),
        description: 'Passwords do not match',
        variant: 'destructive',
      });
      return;
    }

    if (newPassword.length < 6) {
      toast({
        title: t('common.error'),
        description: 'Password must be at least 6 characters',
        variant: 'destructive',
      });
      return;
    }

    setLoadingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) throw error;

      toast({
        title: t('common.success'),
        description: 'Password updated successfully',
      });
      setChangePassword(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error: unknown) {
      toast({
        title: t('common.error'),
        description: getErrorMessage(error, 'Failed to change password'),
        variant: 'destructive',
      });
    } finally {
      setLoadingPassword(false);
    }
  };

  // Delete account handler
  const handleDeleteAccount = async () => {
    if (deleteConfirmation !== user?.email) {
      toast({
        title: t('common.error'),
        description: 'Email confirmation does not match',
        variant: 'destructive',
      });
      return;
    }

    setLoadingDelete(true);
    try {
      // Delete user data
      const { error: profileError } = await supabase
        .from('profiles')
        .delete()
        .eq('user_id', user!.id);

      if (profileError) throw profileError;

      // Delete auth user
      const { error: authError } = await supabase.auth.admin.deleteUser(user!.id);
      if (authError) throw authError;

      toast({
        title: t('common.success'),
        description: 'Account deleted successfully',
      });
      // Redirect would happen via auth state change
    } catch (error: unknown) {
      toast({
        title: t('common.error'),
        description: getErrorMessage(error, 'Failed to delete account'),
        variant: 'destructive',
      });
    } finally {
      setLoadingDelete(false);
    }
  };

  // Export data handler
  const handleExportData = async () => {
    if (!user) return;
    try {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user.id)
        .single();

      const dataToExport = {
        user: {
          id: user.id,
          email: user.email,
          createdAt: user.created_at,
        },
        profile: profileData,
      };

      const dataStr = JSON.stringify(dataToExport, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `doubtflow-data-${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      URL.revokeObjectURL(url);

      toast({
        title: t('common.success'),
        description: 'Data exported successfully',
      });
    } catch (error: unknown) {
      toast({
        title: t('common.error'),
        description: getErrorMessage(error, 'Failed to export data'),
        variant: 'destructive',
      });
    }
  };

  const handleNotificationChange = async <K extends keyof NotificationSettings>(
    key: K,
    value: NotificationSettings[K],
  ) => {
    const updated = { ...notificationSettings, [key]: value };
    setNotificationSettings(updated);

    if (!user) return;

    try {
      await updateNotificationSettings(user.id, { [key]: value } as Partial<NotificationSettings>);
      toast({
        title: t('common.success'),
        description: 'Notification settings updated',
      });
    } catch (error: unknown) {
      toast({
        title: t('common.error'),
        description: getErrorMessage(error, 'Failed to update notification settings'),
        variant: 'destructive',
      });
    }
  };

  const handleAddDomain = async () => {
    if (!newDomain.trim()) {
      toast({
        title: 'Error',
        description: 'Please enter a valid domain',
        variant: 'destructive',
      });
      return;
    }

    if (allowedDomains.includes(newDomain)) {
      toast({
        title: 'Error',
        description: 'Domain already exists',
        variant: 'destructive',
      });
      return;
    }

    setAllowedDomains([...allowedDomains, newDomain]);
    setNewDomain('');
    toast({
      title: t('common.success'),
      description: t('domain.domainAdded'),
    });
  };

  const handleRemoveDomain = (domain: string) => {
    setAllowedDomains(allowedDomains.filter(d => d !== domain));
    toast({
      title: t('common.success'),
      description: t('domain.domainRemoved'),
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-muted/20 to-background">
      <div className="container space-y-6 py-8 md:py-10">
        <Card className="overflow-hidden border-border/70">
          <CardContent className="grid gap-5 p-6 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary">
                <Lock className="h-3.5 w-3.5" /> Account Center
              </p>
              <h1 className="font-display text-3xl font-bold tracking-tight text-foreground md:text-4xl">Settings</h1>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground md:text-base">
                Manage your profile, privacy, security, and role preferences in one place.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-muted/30 px-4 py-3 text-sm">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Signed in as</p>
              <p className="mt-1 font-medium text-foreground">{user?.email || 'Unknown user'}</p>
              <Badge variant="secondary" className="mt-2">
                {(profile?.role || 'user').toUpperCase()}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Tabs defaultValue="profile" className="w-full max-w-6xl mx-auto">
          <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
            <Card className="h-fit border-border/70 bg-card/90 lg:sticky lg:top-24">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Settings Sections</CardTitle>
                <CardDescription>Choose an area to manage your account.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <TabsList className="grid h-auto gap-2 bg-transparent p-0">
                  <TabsTrigger
                    value="profile"
                    className="h-auto w-full justify-start rounded-xl border border-border/60 bg-background/40 px-3 py-3 data-[state=active]:border-primary/60 data-[state=active]:bg-primary/10"
                  >
                    <div className="flex items-start gap-3 text-left">
                      <User className="mt-0.5 h-4 w-4" />
                      <div>
                        <p className="text-sm font-semibold">Profile & Role</p>
                        <p className="text-xs text-muted-foreground">Identity and role preferences</p>
                      </div>
                    </div>
                  </TabsTrigger>
                  <TabsTrigger
                    value="theme"
                    className="h-auto w-full justify-start rounded-xl border border-border/60 bg-background/40 px-3 py-3 data-[state=active]:border-primary/60 data-[state=active]:bg-primary/10"
                  >
                    <div className="flex items-start gap-3 text-left">
                      <Palette className="mt-0.5 h-4 w-4" />
                      <div>
                        <p className="text-sm font-semibold">Theme & Preferences</p>
                        <p className="text-xs text-muted-foreground">Visual style and app behavior</p>
                      </div>
                    </div>
                  </TabsTrigger>
                  <TabsTrigger
                    value="privacy"
                    className="h-auto w-full justify-start rounded-xl border border-border/60 bg-background/40 px-3 py-3 data-[state=active]:border-primary/60 data-[state=active]:bg-primary/10"
                  >
                    <div className="flex items-start gap-3 text-left">
                      <Shield className="mt-0.5 h-4 w-4" />
                      <div>
                        <p className="text-sm font-semibold">Privacy & Security</p>
                        <p className="text-xs text-muted-foreground">Visibility, password, and data safety</p>
                      </div>
                    </div>
                  </TabsTrigger>
                </TabsList>

                <div className="rounded-lg border border-border/60 bg-muted/30 p-3">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Current Theme</p>
                  <p className="mt-1 text-sm font-medium capitalize">{theme}</p>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-4">

          {/* Profile Tab */}
          <TabsContent value="profile" className="space-y-4">
            <Card className="border-border/70 bg-card/90">
              <CardHeader>
                <CardTitle>Profile Information</CardTitle>
                <CardDescription>Manage your public profile information</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {!editingProfile ? (
                  <>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Name</label>
                      <p className="text-sm p-2 bg-muted rounded">{profileName || 'Not set'}</p>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Email</label>
                      <p className="text-sm p-2 bg-muted rounded">{user?.email}</p>
                    </div>
                    {profileBio && (
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Bio</label>
                        <p className="text-sm p-2 bg-muted rounded">{profileBio}</p>
                      </div>
                    )}
                    <Button onClick={() => setEditingProfile(true)} variant="outline">
                      Edit Profile
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Name</label>
                      <Input
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        placeholder="Your name"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Bio</label>
                      <Input
                        value={profileBio}
                        onChange={(e) => setProfileBio(e.target.value)}
                        placeholder="Add a short bio about yourself"
                        maxLength={160}
                      />
                      <p className="text-xs text-muted-foreground">{profileBio.length}/160</p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        onClick={handleSaveProfile}
                        disabled={loadingProfile}
                        className="gap-2"
                      >
                        <Save size={16} />
                        Save Changes
                      </Button>
                      <Button
                        onClick={() => {
                          setEditingProfile(false);
                          setProfileName(profile?.name || '');
                          setProfileBio(profile?.bio || '');
                        }}
                        variant="outline"
                      >
                        Cancel
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {isTeacher && (
              <Card className="border-border/70 bg-card/90">
                <CardHeader>
                  <CardTitle>Teacher Preferences</CardTitle>
                  <CardDescription>Customize your teaching experience</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="auto-verify"
                      checked={teacherSettings.autoVerify}
                      onCheckedChange={(checked) =>
                        setTeacherSettings({ ...teacherSettings, autoVerify: checked === true })
                      }
                    />
                    <label htmlFor="auto-verify" className="text-sm font-medium cursor-pointer">
                      Auto-verify helpful answers
                    </label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="queue-notifications"
                      checked={teacherSettings.queueNotifications}
                      onCheckedChange={(checked) =>
                        setTeacherSettings({ ...teacherSettings, queueNotifications: checked === true })
                      }
                    />
                    <label htmlFor="queue-notifications" className="text-sm font-medium cursor-pointer">
                      Receive queue notifications
                    </label>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Subject Specializations</label>
                    <p className="text-xs text-muted-foreground">Choose subjects you specialize in for better queue organization</p>
                    <div className="grid grid-cols-2 gap-2">
                      {['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science', 'English'].map((subject) => (
                        <div key={subject} className="flex items-center space-x-2">
                          <Checkbox
                            id={`spec-${subject}`}
                            checked={teacherSettings.specializations.includes(subject)}
                            onCheckedChange={(checked) => {
                              const newSpecs = checked === true
                                ? [...teacherSettings.specializations, subject]
                                : teacherSettings.specializations.filter(s => s !== subject);
                              setTeacherSettings({ ...teacherSettings, specializations: newSpecs });
                            }}
                          />
                          <label htmlFor={`spec-${subject}`} className="text-sm cursor-pointer">
                            {subject}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>

                  <Button onClick={handleSaveTeacherSettings}>
                    Save Teacher Settings
                  </Button>
                </CardContent>
              </Card>
            )}

            {isStudent && (
              <Card className="border-border/70 bg-card/90">
                <CardHeader>
                  <CardTitle>Student Preferences</CardTitle>
                  <CardDescription>Customize your learning experience</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Learning Goals</label>
                    <Input
                      value={studentSettings.learningGoals}
                      onChange={(e) =>
                        setStudentSettings({ ...studentSettings, learningGoals: e.target.value })
                      }
                      placeholder="E.g., Improve in Mathematics"
                      maxLength={100}
                    />
                    <p className="text-xs text-muted-foreground">{studentSettings.learningGoals.length}/100</p>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Weekly Activity Target</label>
                    <Input
                      type="number"
                      min={1}
                      max={50}
                      value={studentSettings.weeklyTarget}
                      onChange={(e) =>
                        setStudentSettings({
                          ...studentSettings,
                          weeklyTarget: Math.max(1, Math.min(50, Number(e.target.value) || 1)),
                        })
                      }
                    />
                    <p className="text-xs text-muted-foreground">Used for your weekly progress and challenge insights.</p>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Subject Interests</label>
                    <p className="text-xs text-muted-foreground">Select subjects you want to focus on</p>
                    <div className="grid grid-cols-2 gap-2">
                      {['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science', 'English'].map((subject) => (
                        <div key={subject} className="flex items-center space-x-2">
                          <Checkbox
                            id={`interest-${subject}`}
                            checked={studentSettings.interests.includes(subject)}
                            onCheckedChange={(checked) => {
                              const newInterests = checked === true
                                ? [...studentSettings.interests, subject]
                                : studentSettings.interests.filter(s => s !== subject);
                              setStudentSettings({ ...studentSettings, interests: newInterests });
                            }}
                          />
                          <label htmlFor={`interest-${subject}`} className="text-sm cursor-pointer">
                            {subject}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="anonymous-pref"
                      checked={studentSettings.anonymousPreference}
                      onCheckedChange={(checked) =>
                        setStudentSettings({ ...studentSettings, anonymousPreference: checked === true })
                      }
                    />
                    <label htmlFor="anonymous-pref" className="text-sm font-medium cursor-pointer">
                      Prefer posting anonymously by default
                    </label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="notify-answers"
                      checked={studentSettings.notifyAnswers}
                      onCheckedChange={(checked) =>
                        setStudentSettings({ ...studentSettings, notifyAnswers: checked === true })
                      }
                    />
                    <label htmlFor="notify-answers" className="text-sm font-medium cursor-pointer">
                      Notify me when I get answers
                    </label>
                  </div>

                  <Button onClick={handleSaveStudentSettings}>
                    Save Student Settings
                  </Button>
                </CardContent>
              </Card>
            )}

            {isAdmin && (
              <Card className="border-border/70 bg-card/90">
                <CardHeader>
                  <CardTitle>Admin Settings</CardTitle>
                  <CardDescription>Manage system-wide preferences</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Moderation Level</label>
                    <Select
                      value={adminSettings.moderationLevel}
                      onValueChange={(value) =>
                        setAdminSettings({ ...adminSettings, moderationLevel: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low - Manual review required</SelectItem>
                        <SelectItem value="medium">Medium - Balanced approach</SelectItem>
                        <SelectItem value="high">High - Automated flagging</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="system-notifications"
                      checked={adminSettings.systemNotifications}
                      onCheckedChange={(checked) =>
                        setAdminSettings({ ...adminSettings, systemNotifications: checked === true })
                      }
                    />
                    <label htmlFor="system-notifications" className="text-sm font-medium cursor-pointer">
                      Receive system-wide notifications
                    </label>
                  </div>

                  <div className="pt-4 border-t">
                    <h4 className="font-medium mb-3">Domain Management</h4>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">{t('domain.allowedDomains')}</label>
                      <div className="flex gap-2">
                        <Input
                          placeholder="example.com"
                          value={newDomain}
                          onChange={(e) => setNewDomain(e.target.value)}
                          onKeyPress={(e) => {
                            if (e.key === 'Enter') {
                              handleAddDomain();
                              e.preventDefault();
                            }
                          }}
                        />
                        <Button
                          onClick={handleAddDomain}
                          size="sm"
                          variant="outline"
                          className="gap-2"
                        >
                          <Plus size={16} />
                          {t('domain.addDomain')}
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-2 mt-4">
                      <label className="text-sm font-medium">Current Allowed Domains:</label>
                      <div className="space-y-2">
                        {allowedDomains.map((domain) => (
                          <div
                            key={domain}
                            className="flex items-center justify-between p-2 bg-muted rounded-md"
                          >
                            <span className="text-sm font-medium">{domain}</span>
                            <Button
                              onClick={() => handleRemoveDomain(domain)}
                              size="sm"
                              variant="ghost"
                              className="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                            >
                              <Trash2 size={16} />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <Button onClick={() => toast({ title: t('common.success'), description: 'Admin settings saved' })}>
                    Save Admin Settings
                  </Button>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Theme Tab */}
          <TabsContent value="theme" className="space-y-4">
            <ThemePanel />
            <PreferencesPanel />
          </TabsContent>

          {/* Privacy Tab */}
          <TabsContent value="privacy" className="space-y-4">
            <Card className="border-border/70 bg-card/90">
              <CardHeader>
                <CardTitle>Privacy Settings</CardTitle>
                <CardDescription>Control who can see your profile and activities</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border border-border/60 p-3">
                  <div className="flex items-center gap-3">
                    {profilePublic ? (
                      <Eye className="h-5 w-5 text-blue-500" />
                    ) : (
                      <EyeOff className="h-5 w-5 text-gray-500" />
                    )}
                    <div>
                      <p className="font-medium">Public Profile</p>
                      <p className="text-sm text-muted-foreground">
                        {profilePublic
                          ? 'Your profile is visible to other users'
                          : 'Your profile is private'}
                      </p>
                    </div>
                  </div>
                  <Checkbox
                    checked={profilePublic}
                    onCheckedChange={async (checked) => {
                      const newPublic = checked === true;
                      setProfilePublic(newPublic);
                      if (user) {
                        try {
                          await supabase
                            .from('profiles')
                            .update({ profile_public: newPublic })
                            .eq('user_id', user.id);
                          toast({
                            title: t('common.success'),
                            description: newPublic ? 'Profile is now public' : 'Profile is now private',
                          });
                        } catch (error) {
                          setProfilePublic(!newPublic);
                          toast({
                            title: t('common.error'),
                            description: 'Failed to update privacy settings',
                            variant: 'destructive',
                          });
                        }
                      }
                    }}
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg border border-border/60 p-3">
                  <div className="flex items-center gap-3">
                    <Lock className="h-5 w-5 text-orange-500" />
                    <div>
                      <p className="font-medium">Disable Auto-Delete For My Data</p>
                      <p className="text-sm text-muted-foreground">
                        Keep your doubts and answers permanently. Monthly cleanup will skip your content.
                      </p>
                    </div>
                  </div>
                  <Checkbox
                    checked={autoDeleteOptOut}
                    onCheckedChange={async (checked) => {
                      const nextValue = checked === true;
                      setAutoDeleteOptOut(nextValue);

                      if (!profile?.id) return;

                      try {
                        await saveAutoDeletePreference(profile.id, nextValue);
                        toast({
                          title: t('common.success'),
                          description: nextValue
                            ? 'Auto-delete is disabled for your data'
                            : 'Auto-delete is enabled for your data',
                        });
                      } catch (error: unknown) {
                        setAutoDeleteOptOut(!nextValue);
                        toast({
                          title: t('common.error'),
                          description: getErrorMessage(error, 'Failed to update auto-delete preference'),
                          variant: 'destructive',
                        });
                      }
                    }}
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="border-border/70 bg-card/90">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lock className="h-5 w-5" />
                  Password & Security
                </CardTitle>
                <CardDescription>Manage your account security</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {!changePassword ? (
                  <Button onClick={() => setChangePassword(true)} variant="outline">
                    Change Password
                  </Button>
                ) : (
                  <>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">New Password</label>
                      <Input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Enter new password"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Confirm Password</label>
                      <Input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm new password"
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        onClick={handleChangePassword}
                        disabled={loadingPassword || !newPassword || !confirmPassword}
                      >
                        Update Password
                      </Button>
                      <Button
                        onClick={() => {
                          setChangePassword(false);
                          setNewPassword('');
                          setConfirmPassword('');
                        }}
                        variant="outline"
                      >
                        Cancel
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="border-border/70 bg-card/90">
              <CardHeader>
                <CardTitle>Data Management</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button onClick={handleExportData} variant="outline" className="gap-2 w-full">
                  <Download className="h-4 w-4" />
                  Export My Data
                </Button>
              </CardContent>
            </Card>

            <Card className="border-destructive/50 bg-destructive/5">
              <CardHeader>
                <CardTitle className="text-destructive flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5" />
                  Danger Zone
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Button
                  onClick={() => setShowDeleteDialog(true)}
                  variant="destructive"
                  className="w-full"
                >
                  Delete Account
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

            </div>
          </div>
        </Tabs>
      </div>

      {/* Delete Account Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-destructive">Delete Account</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. Please type your email to confirm deletion.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <Input
              placeholder={user?.email}
              value={deleteConfirmation}
              onChange={(e) => setDeleteConfirmation(e.target.value)}
              className="mb-2"
            />
            <p className="text-xs text-muted-foreground">
              Type your email address: <strong>{user?.email}</strong>
            </p>
          </div>
          <div className="flex gap-2">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteAccount}
              disabled={deleteConfirmation !== user?.email || loadingDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {loadingDelete ? 'Deleting...' : 'Delete Account'}
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Settings;
