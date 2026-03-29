import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { getErrorMessage } from '@/lib/errors';
import { logAdminAction } from '@/lib/security';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import {
  Loader2,
  Shield,
  Trash2,
  Ban,
  UserCheck,
  Search,
  Users,
  UserPlus,
  UserMinus,
  Download,
  Activity,
  RefreshCw,
  AlertTriangle,
  ShieldAlert,
  BarChart3,
} from 'lucide-react';
import type { Tables } from '@/integrations/supabase/types';

type Profile = Tables<'profiles'>;
type RoleFilter = 'all' | 'admin' | 'teacher' | 'student';
type StatusFilter = 'all' | 'active' | 'blocked';
type SortBy = 'newest' | 'oldest' | 'name' | 'role';

type AuditLog = {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  created_at: string;
  admin_user_id: string;
  metadata?: Record<string, unknown>;
};

type AdminLogsDb = {
  from: (_table: string) => {
    select: (_query: string) => {
      order: (_column: string, _opts: { ascending: boolean }) => {
        limit: (_count: number) => Promise<{ data: AuditLog[] | null }>;
      };
    };
    delete: () => {
      eq: (_column: string, _value: string) => Promise<unknown>;
    };
  };
};

const db = supabase as unknown as AdminLogsDb;

const AdminPanel = () => {
  const navigate = useNavigate();
  const { user: authUser } = useAuth();

  const [users, setUsers] = useState<Profile[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [pendingReports, setPendingReports] = useState(0);
  const [resolvedReports, setResolvedReports] = useState(0);
  const [reportsToday, setReportsToday] = useState(0);

  const [loading, setLoading] = useState(true);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<SortBy>('newest');
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(new Set());
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [targetDeleteUser, setTargetDeleteUser] = useState<Profile | null>(null);

  const fetchUsers = useCallback(async () => {
    const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
    setUsers(data || []);
    setSelectedUserIds(new Set());
  }, []);

  const fetchLogs = useCallback(async () => {
    const { data } = await db
      .from('admin_audit_logs')
      .select('id, action, entity_type, entity_id, created_at, admin_user_id, metadata')
      .order('created_at', { ascending: false })
      .limit(80);
    setLogs((data ?? []) as AuditLog[]);
  }, []);

  const fetchReportStats = useCallback(async () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const since = today.toISOString();

    const [pending, resolved, daily] = await Promise.all([
      supabase.from('reports').select('id', { count: 'exact' }).eq('status', 'pending'),
      supabase.from('reports').select('id', { count: 'exact' }).eq('status', 'resolved'),
      supabase.from('reports').select('id', { count: 'exact' }).gte('created_at', since),
    ]);

    setPendingReports(pending.count ?? 0);
    setResolvedReports(resolved.count ?? 0);
    setReportsToday(daily.count ?? 0);
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchUsers(), fetchLogs(), fetchReportStats()]);
    setLoading(false);
  }, [fetchUsers, fetchLogs, fetchReportStats]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const toggleBlock = async (targetUser: Profile) => {
    try {
      await supabase.from('profiles').update({ is_blocked: !targetUser.is_blocked }).eq('id', targetUser.id);
      if (authUser?.id) {
        await logAdminAction(
          authUser.id,
          targetUser.is_blocked ? 'unblock_user' : 'block_user',
          'profile',
          targetUser.id,
          { targetProfileId: targetUser.id, blocked: !targetUser.is_blocked },
        );
      }
      toast.success(targetUser.is_blocked ? 'User unblocked' : 'User blocked');
      await refreshAll();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to update user status'));
    }
  };

  const openDeleteDialog = (targetUser: Profile) => {
    setTargetDeleteUser(targetUser);
    setConfirmDeleteOpen(true);
  };

  const deleteUser = async (targetUser: Profile) => {
    if (targetUser.role === 'admin') {
      toast.error('Admin users cannot be deleted from this panel');
      return;
    }

    if (authUser?.id && targetUser.user_id === authUser.id) {
      toast.error('You cannot delete your own account');
      return;
    }

    setDeletingUserId(targetUser.id);
    try {
      const profileId = targetUser.id;

      await Promise.all([
        supabase.from('reports').delete().eq('reporter_profile_id', profileId),
        supabase.from('answer_comments').delete().eq('commenter_profile_id', profileId),
        supabase.from('answer_upvotes').delete().eq('user_id', profileId),
        supabase.from('bookmarks').delete().eq('user_id', targetUser.user_id),
      ]);

      await Promise.all([
        supabase.from('answers').delete().eq('answered_by', profileId),
        supabase.from('doubts').delete().eq('posted_by', profileId),
      ]);

      try {
        await db.from('user_reputation').delete().eq('profile_id', profileId);
      } catch {
        // Ignore optional table cleanup errors.
      }

      await supabase.from('profiles').delete().eq('id', profileId);

      if (authUser?.id) {
        await logAdminAction(authUser.id, 'delete_user_with_data', 'profile', profileId, {
          targetProfileId: profileId,
          targetUserId: targetUser.user_id,
        });
      }
      toast.success('User data and responses deleted successfully');
      await refreshAll();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to delete user data'));
    } finally {
      setDeletingUserId(null);
      setTargetDeleteUser(null);
      setConfirmDeleteOpen(false);
    }
  };

  const updateRole = async (targetUser: Profile, nextRole: Profile['role']) => {
    try {
      if (targetUser.role === 'admin') {
        toast.error('Changing admin role is disabled here');
        return;
      }
      await supabase.from('profiles').update({ role: nextRole }).eq('id', targetUser.id);
      if (authUser?.id) {
        await logAdminAction(authUser.id, 'change_user_role', 'profile', targetUser.id, {
          previousRole: targetUser.role,
          nextRole,
        });
      }
      toast.success('User role updated');
      await refreshAll();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to update role'));
    }
  };

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users
      .filter((user) => {
        const matchesSearch = !query || user.name.toLowerCase().includes(query) || user.email.toLowerCase().includes(query);
        const matchesRole = roleFilter === 'all' || user.role === roleFilter;
        const matchesStatus =
          statusFilter === 'all' ||
          (statusFilter === 'blocked' && user.is_blocked) ||
          (statusFilter === 'active' && !user.is_blocked);
        return matchesSearch && matchesRole && matchesStatus;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        if (sortBy === 'role') return a.role.localeCompare(b.role);
        if (sortBy === 'oldest') return +new Date(a.created_at) - +new Date(b.created_at);
        return +new Date(b.created_at) - +new Date(a.created_at);
      });
  }, [users, search, roleFilter, statusFilter, sortBy]);

  const stats = useMemo(() => ({
    total: users.length,
    blocked: users.filter((u) => u.is_blocked).length,
    teachers: users.filter((u) => u.role === 'teacher').length,
    students: users.filter((u) => u.role === 'student').length,
  }), [users]);

  const nonAdminFilteredUsers = filteredUsers.filter((u) => u.role !== 'admin');
  const allVisibleSelected = nonAdminFilteredUsers.length > 0 && nonAdminFilteredUsers.every((u) => selectedUserIds.has(u.id));

  const toggleSelectAllVisible = (checked: boolean) => {
    const next = new Set(selectedUserIds);
    if (checked) nonAdminFilteredUsers.forEach((user) => next.add(user.id));
    else nonAdminFilteredUsers.forEach((user) => next.delete(user.id));
    setSelectedUserIds(next);
  };

  const toggleSelectUser = (userId: string, checked: boolean) => {
    const next = new Set(selectedUserIds);
    if (checked) next.add(userId);
    else next.delete(userId);
    setSelectedUserIds(next);
  };

  const blockSelected = async (blocked: boolean) => {
    const ids = Array.from(selectedUserIds);
    if (ids.length === 0) {
      toast.error('Select at least one user');
      return;
    }
    try {
      await supabase.from('profiles').update({ is_blocked: blocked }).in('id', ids);
      if (authUser?.id) {
        await logAdminAction(authUser.id, blocked ? 'bulk_block_users' : 'bulk_unblock_users', 'profile', undefined, { count: ids.length });
      }
      toast.success(blocked ? 'Selected users blocked' : 'Selected users unblocked');
      await refreshAll();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Bulk status update failed'));
    }
  };

  const exportVisibleUsersCsv = () => {
    const header = ['name', 'email', 'role', 'is_blocked', 'created_at'];
    const lines = filteredUsers.map((user) => [
      JSON.stringify(user.name),
      JSON.stringify(user.email),
      JSON.stringify(user.role),
      JSON.stringify(String(user.is_blocked)),
      JSON.stringify(user.created_at),
    ].join(','));
    const csv = [header.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `doubtflow-users-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  const roleColor: Record<string, string> = {
    admin: 'bg-destructive text-destructive-foreground',
    teacher: 'bg-primary text-primary-foreground',
    student: 'bg-secondary text-secondary-foreground',
  };

  return (
    <div className="page-shell">
      <div className="mb-8 rounded-2xl border bg-gradient-to-r from-primary/10 via-background to-warning/10 p-6">
        <h1 className="font-display text-3xl font-bold text-foreground flex items-center gap-2">
          <Shield className="h-7 w-7" /> Admin Operations Panel
        </h1>
        <p className="text-muted-foreground mt-1">Command center for user governance, moderation readiness, and audit controls.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={refreshAll} variant="outline" className="w-full gap-2 sm:w-auto"><RefreshCw className="h-4 w-4" /> Refresh Data</Button>
          <Button variant="outline" className="w-full gap-2 sm:w-auto" onClick={() => navigate('/admin/moderation')}><ShieldAlert className="h-4 w-4" /> Moderation Queue</Button>
          <Button variant="outline" className="w-full gap-2 sm:w-auto" onClick={() => navigate('/analytics')}><BarChart3 className="h-4 w-4" /> Analytics</Button>
        </div>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total Users</p><p className="text-2xl font-bold">{stats.total}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Students</p><p className="text-2xl font-bold">{stats.students}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Teachers</p><p className="text-2xl font-bold">{stats.teachers}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Blocked</p><p className="text-2xl font-bold">{stats.blocked}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Pending Reports</p><p className="text-2xl font-bold text-destructive">{pendingReports}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Resolved Reports</p><p className="text-2xl font-bold">{resolvedReports}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Reports Today</p><p className="text-2xl font-bold">{reportsToday}</p></CardContent></Card>
      </div>

      {pendingReports > 0 && (
        <Card className="mb-6 border-destructive/30 bg-destructive/5">
          <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive mt-0.5" />
              <div>
                <p className="font-medium">Moderation Attention Needed</p>
                <p className="text-sm text-muted-foreground">{pendingReports} pending report{pendingReports > 1 ? 's' : ''} require review.</p>
              </div>
            </div>
            <Link to="/admin/moderation"><Button size="sm">Open Moderation</Button></Link>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="users" className="space-y-4">
        <TabsList className="flex w-full items-center justify-start gap-2 overflow-x-auto whitespace-nowrap">
          <TabsTrigger value="users" className="gap-2 shrink-0"><Users className="h-4 w-4" /> Users</TabsTrigger>
          <TabsTrigger value="activity" className="gap-2 shrink-0"><Activity className="h-4 w-4" /> Activity Logs</TabsTrigger>
          <TabsTrigger value="governance" className="gap-2 shrink-0"><ShieldAlert className="h-4 w-4" /> Governance</TabsTrigger>
        </TabsList>

        <TabsContent value="users">
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-lg">User Governance ({filteredUsers.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-4">
                <div className="relative md:col-span-2">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name or email" className="pl-9" />
                </div>
                <Select value={roleFilter} onValueChange={(value: RoleFilter) => setRoleFilter(value)}>
                  <SelectTrigger><SelectValue placeholder="Role" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All roles</SelectItem>
                    <SelectItem value="student">Student</SelectItem>
                    <SelectItem value="teacher">Teacher</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={statusFilter} onValueChange={(value: StatusFilter) => setStatusFilter(value)}>
                  <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All status</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="blocked">Blocked</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Select value={sortBy} onValueChange={(value: SortBy) => setSortBy(value)}>
                  <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="Sort users" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="newest">Newest first</SelectItem>
                    <SelectItem value="oldest">Oldest first</SelectItem>
                    <SelectItem value="name">Name A-Z</SelectItem>
                    <SelectItem value="role">Role</SelectItem>
                  </SelectContent>
                </Select>

                <Button variant="outline" className="gap-2" onClick={exportVisibleUsersCsv}>
                  <Download className="h-4 w-4" /> Export CSV
                </Button>

                <Button variant="outline" onClick={() => blockSelected(true)} disabled={selectedUserIds.size === 0} className="gap-2">
                  <UserMinus className="h-4 w-4" /> Block Selected
                </Button>
                <Button variant="outline" onClick={() => blockSelected(false)} disabled={selectedUserIds.size === 0} className="gap-2">
                  <UserPlus className="h-4 w-4" /> Unblock Selected
                </Button>
              </div>

              <div className="rounded-lg border">
                <div className="flex items-center gap-3 border-b px-3 py-2">
                  <Checkbox checked={allVisibleSelected} onCheckedChange={(checked) => toggleSelectAllVisible(checked === true)} />
                  <p className="text-sm text-muted-foreground">Select all visible non-admin users</p>
                </div>

                <div className="space-y-2 p-2">
                  {filteredUsers.map((u) => (
                    <div key={u.id} className="flex flex-col gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-3">
                        <Checkbox
                          checked={selectedUserIds.has(u.id)}
                          onCheckedChange={(checked) => toggleSelectUser(u.id, checked === true)}
                          disabled={u.role === 'admin'}
                        />
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary font-semibold text-sm">
                          {u.name?.charAt(0)?.toUpperCase() || '?'}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">{u.name || 'Unnamed'}</p>
                          <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                        </div>
                      </div>

                      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
                        <Badge className={roleColor[u.role] || ''} variant="default">{u.role}</Badge>
                        {u.is_blocked && <Badge variant="destructive">Blocked</Badge>}

                        {u.role !== 'admin' && (
                          <>
                            <Select value={u.role} onValueChange={(value: Profile['role']) => updateRole(u, value)}>
                              <SelectTrigger className="h-8 w-full text-xs sm:w-28"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="student">Student</SelectItem>
                                <SelectItem value="teacher">Teacher</SelectItem>
                              </SelectContent>
                            </Select>

                            <Button variant="ghost" size="sm" onClick={() => toggleBlock(u)} className="h-8 w-8 p-0">
                              {u.is_blocked ? <UserCheck className="h-4 w-4 text-green-600" /> : <Ban className="h-4 w-4 text-amber-600" />}
                            </Button>

                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openDeleteDialog(u)}
                              disabled={deletingUserId === u.id}
                              className="h-8 w-8 p-0 text-destructive"
                            >
                              {deletingUserId === u.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="activity">
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-lg">Recent Admin Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {logs.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No audit logs available.</p>
                ) : (
                  logs.map((log) => (
                    <div key={log.id} className="rounded-lg border p-3">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="text-sm font-medium capitalize">{log.action.replaceAll('_', ' ')}</p>
                          <p className="text-xs text-muted-foreground">
                            Entity: {log.entity_type} {log.entity_id ? `• ${log.entity_id}` : ''}
                          </p>
                        </div>
                        <Badge variant="outline" className="text-xs">{new Date(log.created_at).toLocaleString()}</Badge>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="governance">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-lg">System Health Signals</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Block Ratio</p>
                  <p className="text-2xl font-bold">{stats.total ? Math.round((stats.blocked / stats.total) * 100) : 0}%</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Pending Moderation Pressure</p>
                  <p className="text-sm">{pendingReports > 10 ? 'High' : pendingReports > 3 ? 'Medium' : 'Low'}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="font-display text-lg">Quick Governance Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button className="w-full justify-start" variant="outline" onClick={() => navigate('/admin/moderation')}>Review reported content</Button>
                <Button className="w-full justify-start" variant="outline" onClick={() => blockSelected(true)} disabled={selectedUserIds.size === 0}>Bulk block selected users</Button>
                <Button className="w-full justify-start" variant="outline" onClick={exportVisibleUsersCsv}>Export current governance user list</Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete User Data</DialogTitle>
            <DialogDescription>
              This will permanently remove user profile, doubts, answers, comments, bookmarks, and related records.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-md border bg-muted/40 p-3 text-sm">
            <p><span className="font-medium">User:</span> {targetDeleteUser?.name || 'Unknown'}</p>
            <p><span className="font-medium">Email:</span> {targetDeleteUser?.email}</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDeleteOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => targetDeleteUser && deleteUser(targetDeleteUser)}
              disabled={!targetDeleteUser || deletingUserId === targetDeleteUser.id}
            >
              {deletingUserId === targetDeleteUser?.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Delete User and Data
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminPanel;
