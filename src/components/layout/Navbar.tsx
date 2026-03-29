import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Separator } from '@/components/ui/separator';
import { BarChart3, BookOpen, LayoutDashboard, ListChecks, LogOut, Menu, Moon, Settings, ShieldAlert, Sun, User } from 'lucide-react';

export const Navbar = () => {
  const { user, profile, signOut } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [profileSidebarOpen, setProfileSidebarOpen] = useState(false);

  const isAdmin = profile?.role === 'admin';
  const isTeacherOrAdmin = profile?.role === 'teacher' || profile?.role === 'admin';

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const navItems = [
    { to: '/doubts', label: 'Browse Doubts', show: true },
    { to: '/leaderboard', label: 'Leaderboard', show: true },
    { to: '/doubts/new', label: 'Post Doubt', show: !!user },
    { to: '/admin', label: 'Admin Panel', show: isAdmin },
  ].filter((item) => item.show);

  return (
    <header className="sticky top-0 z-50 border-b border-border/70 bg-background/70 backdrop-blur-xl">
      <div className="container flex h-16 items-center justify-between gap-3">
        <Link to="/" className="flex min-w-0 items-center gap-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl gradient-hero shadow-soft">
            <BookOpen className="h-5 w-5 text-primary-foreground" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-bold text-foreground sm:text-xl">DoubtFlow</p>
            <p className="hidden text-[11px] text-muted-foreground sm:block">Learn Faster Together</p>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => (
            <Link key={item.to} to={item.to} className="nav-pill">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleTheme}
            className="gap-2 rounded-full"
            title="Toggle dark mode"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>

          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="rounded-full lg:hidden" aria-label="Open menu">
                <Menu className="h-4 w-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[88%] border-border/70 bg-card/95 backdrop-blur-xl">
              <SheetHeader>
                <SheetTitle className="font-display">Navigation</SheetTitle>
              </SheetHeader>
              <div className="mt-6 grid gap-2">
                {navItems.map((item) => (
                  <SheetClose asChild key={`mobile-${item.to}`}>
                    <Link to={item.to} className="rounded-xl border border-border/70 px-3 py-2 text-sm font-medium text-foreground hover:bg-muted/40">
                      {item.label}
                    </Link>
                  </SheetClose>
                ))}
              </div>

              {!user && (
                <div className="mt-6 grid grid-cols-2 gap-2">
                  <SheetClose asChild>
                    <Link to="/login">
                      <Button variant="outline" className="w-full">{t('common.login')}</Button>
                    </Link>
                  </SheetClose>
                  <SheetClose asChild>
                    <Link to="/register">
                      <Button className="w-full">{t('common.register')}</Button>
                    </Link>
                  </SheetClose>
                </div>
              )}
            </SheetContent>
          </Sheet>

          {user ? (
            <Sheet open={profileSidebarOpen} onOpenChange={setProfileSidebarOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" className="relative h-9 w-9 rounded-full border border-border/60 bg-card/60 hover:bg-primary/10" aria-label="Open profile menu">
                  <Avatar className="h-9 w-9">
                    <AvatarFallback className="bg-primary text-primary-foreground font-semibold text-sm">
                      {profile?.name?.charAt(0)?.toUpperCase() || 'U'}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-full sm:w-[380px] border-border/70 bg-card/95 backdrop-blur-xl">
                <SheetHeader>
                  <SheetTitle className="font-display">Profile & Settings</SheetTitle>
                </SheetHeader>

                {/* Profile Info */}
                <div className="mt-6 rounded-xl border border-border/70 bg-background/40 p-4">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-12 w-12">
                      <AvatarFallback className="bg-primary text-primary-foreground font-semibold">
                        {profile?.name?.charAt(0)?.toUpperCase() || 'U'}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate font-display font-semibold text-foreground">{profile?.name}</p>
                      <p className="text-xs text-muted-foreground capitalize">{profile?.role}</p>
                    </div>
                  </div>
                </div>

                {/* Main Menu */}
                <div className="mt-6 space-y-2">
                  <p className="px-2 text-xs font-semibold uppercase text-muted-foreground">General</p>
                  <SheetClose asChild>
                    <Button
                      variant="ghost"
                      className="w-full justify-start gap-3 text-foreground"
                      onClick={() => navigate('/dashboard')}
                    >
                      <LayoutDashboard className="h-4 w-4 shrink-0" />
                      <span>{t('common.dashboard')}</span>
                    </Button>
                  </SheetClose>
                  <SheetClose asChild>
                    <Button
                      variant="ghost"
                      className="w-full justify-start gap-3 text-foreground"
                      onClick={() => navigate('/analytics')}
                    >
                      <BarChart3 className="h-4 w-4 shrink-0" />
                      <span>Analytics</span>
                    </Button>
                  </SheetClose>
                  <SheetClose asChild>
                    <Button
                      variant="ghost"
                      className="w-full justify-start gap-3 text-foreground"
                      onClick={() => navigate('/profile')}
                    >
                      <User className="h-4 w-4 shrink-0" />
                      <span>{t('common.profile')}</span>
                    </Button>
                  </SheetClose>
                  <SheetClose asChild>
                    <Button
                      variant="ghost"
                      className="w-full justify-start gap-3 text-foreground"
                      onClick={() => navigate('/settings')}
                    >
                      <Settings className="h-4 w-4 shrink-0" />
                      <span>{t('common.settings')}</span>
                    </Button>
                  </SheetClose>
                </div>

                {/* Teacher / Admin Menu */}
                {isTeacherOrAdmin && (
                  <>
                    <Separator className="my-4 bg-border/40" />
                    <div className="space-y-2">
                      <p className="px-2 text-xs font-semibold uppercase text-muted-foreground">Teaching</p>
                      <SheetClose asChild>
                        <Button
                          variant="ghost"
                          className="w-full justify-start gap-3 text-foreground"
                          onClick={() => navigate('/teacher/queue')}
                        >
                          <ListChecks className="h-4 w-4 shrink-0" />
                          <span>Teacher Queue</span>
                        </Button>
                      </SheetClose>
                    </div>
                  </>
                )}

                {isAdmin && (
                  <>
                    <Separator className="my-4 bg-border/40" />
                    <div className="space-y-2">
                      <p className="px-2 text-xs font-semibold uppercase text-muted-foreground">Administration</p>
                      <SheetClose asChild>
                        <Button
                          variant="ghost"
                          className="w-full justify-start gap-3 text-foreground"
                          onClick={() => navigate('/admin')}
                        >
                          <ShieldAlert className="h-4 w-4 shrink-0" />
                          <span>Admin Panel</span>
                        </Button>
                      </SheetClose>
                      <SheetClose asChild>
                        <Button
                          variant="ghost"
                          className="w-full justify-start gap-3 text-foreground"
                          onClick={() => navigate('/admin/moderation')}
                        >
                          <ShieldAlert className="h-4 w-4 shrink-0" />
                          <span>Moderation</span>
                        </Button>
                      </SheetClose>
                    </div>
                  </>
                )}

                {/* Logout */}
                <Separator className="my-4 bg-border/40" />
                <SheetClose asChild>
                  <Button
                    variant="ghost"
                    className="w-full justify-start gap-3 text-destructive hover:text-destructive hover:bg-destructive/5"
                    onClick={handleSignOut}
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                    <span>{t('common.logout')}</span>
                  </Button>
                </SheetClose>
              </SheetContent>
            </Sheet>
          ) : (
            <div className="hidden items-center gap-2 lg:flex">
              <Link to="/login">
                <Button variant="ghost" size="sm">{t('common.login')}</Button>
              </Link>
              <Link to="/register">
                <Button size="sm">{t('common.register')}</Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
