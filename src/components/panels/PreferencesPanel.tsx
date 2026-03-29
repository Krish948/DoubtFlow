import React, { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Bell, Globe, Lock, RotateCcw, Save } from 'lucide-react';

export const PreferencesPanel: React.FC = () => {
  const { language, setLanguage } = useLanguage();
  const [notifications, setNotifications] = useState(() => {
    const stored = localStorage.getItem('preferences:notifications');
    return stored ? JSON.parse(stored) : {
      email: true,
      push: true,
      marketing: false,
      updates: true,
    };
  });

  const [privacy, setPrivacy] = useState(() => {
    const stored = localStorage.getItem('preferences:privacy');
    return stored ? JSON.parse(stored) : {
      profilePublic: true,
      showActivity: true,
      allowMessages: true,
    };
  });

  const handleNotificationChange = (key: string, value: boolean) => {
    const updated = { ...notifications, [key]: value };
    setNotifications(updated);
    localStorage.setItem('preferences:notifications', JSON.stringify(updated));
  };

  const handlePrivacyChange = (key: string, value: boolean) => {
    const updated = { ...privacy, [key]: value };
    setPrivacy(updated);
    localStorage.setItem('preferences:privacy', JSON.stringify(updated));
  };

  const resetPreferences = () => {
    const defaults = {
      notifications: { email: true, push: true, marketing: false, updates: true },
      privacy: { profilePublic: true, showActivity: true, allowMessages: true },
    };
    setNotifications(defaults.notifications);
    setPrivacy(defaults.privacy);
    localStorage.setItem('preferences:notifications', JSON.stringify(defaults.notifications));
    localStorage.setItem('preferences:privacy', JSON.stringify(defaults.privacy));
    setLanguage('en');
  };

  return (
    <div className="space-y-6">
      {/* Language Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5" />
            Language & Region
          </CardTitle>
          <CardDescription>Choose your preferred language</CardDescription>
        </CardHeader>
        <CardContent>
          <Select value={language} onValueChange={setLanguage}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="en">
                <div className="flex items-center gap-2">
                  <span>🇬🇧</span> English
                </div>
              </SelectItem>
              <SelectItem value="es">
                <div className="flex items-center gap-2">
                  <span>🇪🇸</span> Español
                </div>
              </SelectItem>
              <SelectItem value="fr">
                <div className="flex items-center gap-2">
                  <span>🇫🇷</span> Français
                </div>
              </SelectItem>
              <SelectItem value="de">
                <div className="flex items-center gap-2">
                  <span>🇩🇪</span> Deutsch
                </div>
              </SelectItem>
              <SelectItem value="hi">
                <div className="flex items-center gap-2">
                  <span>🇮🇳</span> हिन्दी
                </div>
              </SelectItem>
              <SelectItem value="zh">
                <div className="flex items-center gap-2">
                  <span>🇨🇳</span> 中文
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Notification Preferences */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Notifications
          </CardTitle>
          <CardDescription>Manage how you want to receive alerts</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center space-x-2">
            <Checkbox
              id="email-notif"
              checked={notifications.email}
              onCheckedChange={(checked) => handleNotificationChange('email', checked as boolean)}
            />
            <Label htmlFor="email-notif" className="cursor-pointer font-normal">
              <div>
                <div className="font-medium">Email Notifications</div>
                <div className="text-sm text-muted-foreground">Receive important updates via email</div>
              </div>
            </Label>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="push-notif"
              checked={notifications.push}
              onCheckedChange={(checked) => handleNotificationChange('push', checked as boolean)}
            />
            <Label htmlFor="push-notif" className="cursor-pointer font-normal">
              <div>
                <div className="font-medium">Push Notifications</div>
                <div className="text-sm text-muted-foreground">Get instant browser notifications</div>
              </div>
            </Label>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="update-notif"
              checked={notifications.updates}
              onCheckedChange={(checked) => handleNotificationChange('updates', checked as boolean)}
            />
            <Label htmlFor="update-notif" className="cursor-pointer font-normal">
              <div>
                <div className="font-medium">Product Updates</div>
                <div className="text-sm text-muted-foreground">News about new features and improvements</div>
              </div>
            </Label>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="marketing-notif"
              checked={notifications.marketing}
              onCheckedChange={(checked) => handleNotificationChange('marketing', checked as boolean)}
            />
            <Label htmlFor="marketing-notif" className="cursor-pointer font-normal">
              <div>
                <div className="font-medium">Marketing Communications</div>
                <div className="text-sm text-muted-foreground">Promotions and special offers</div>
              </div>
            </Label>
          </div>
        </CardContent>
      </Card>

      {/* Privacy Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5" />
            Privacy Settings
          </CardTitle>
          <CardDescription>Control what others can see about you</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center space-x-2">
            <Checkbox
              id="public-profile"
              checked={privacy.profilePublic}
              onCheckedChange={(checked) => handlePrivacyChange('profilePublic', checked as boolean)}
            />
            <Label htmlFor="public-profile" className="cursor-pointer font-normal">
              <div>
                <div className="font-medium">Public Profile</div>
                <div className="text-sm text-muted-foreground">Allow others to view your profile</div>
              </div>
            </Label>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="show-activity"
              checked={privacy.showActivity}
              onCheckedChange={(checked) => handlePrivacyChange('showActivity', checked as boolean)}
            />
            <Label htmlFor="show-activity" className="cursor-pointer font-normal">
              <div>
                <div className="font-medium">Show Activity</div>
                <div className="text-sm text-muted-foreground">Display your recent activity</div>
              </div>
            </Label>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="allow-messages"
              checked={privacy.allowMessages}
              onCheckedChange={(checked) => handlePrivacyChange('allowMessages', checked as boolean)}
            />
            <Label htmlFor="allow-messages" className="cursor-pointer font-normal">
              <div>
                <div className="font-medium">Allow Direct Messages</div>
                <div className="text-sm text-muted-foreground">Anyone can message you directly</div>
              </div>
            </Label>
          </div>
        </CardContent>
      </Card>

      {/* Data Management */}
      <Card className="border-destructive/20 bg-destructive/5">
        <CardHeader>
          <CardTitle className="text-base">Data Management</CardTitle>
          <CardDescription>Download or delete your account data</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Button variant="outline" className="w-full">
            <Save className="mr-2 h-4 w-4" />
            Download My Data
          </Button>
          <Button variant="destructive" className="w-full">
            Delete My Account
          </Button>
        </CardContent>
      </Card>

      {/* Reset Button */}
      <Button
        variant="outline"
        className="w-full"
        onClick={resetPreferences}
      >
        <RotateCcw className="mr-2 h-4 w-4" />
        Reset All Preferences
      </Button>
    </div>
  );
};
