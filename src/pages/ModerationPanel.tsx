import { useEffect, useMemo, useState } from 'react';
import { ShieldAlert, Loader2, Search } from 'lucide-react';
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
import { useAuth } from '@/contexts/AuthContext';
import { getReports, updateReportStatus, type ReportRow } from '@/lib/reports';
import { toast } from 'sonner';

const ModerationPanel = () => {
  const { profile } = useAuth();
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'reviewed' | 'resolved'>('all');
  const [query, setQuery] = useState('');

  const load = async () => {
    setLoading(true);
    const data = await getReports();
    setRows(data);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (id: string, status: 'reviewed' | 'resolved') => {
    if (!profile) return;
    await updateReportStatus(id, status, profile.id);
    toast.success(`Report marked as ${status}`);
    load();
  };

  const filteredRows = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return rows
      .filter((row) => (statusFilter === 'all' ? true : row.status === statusFilter))
      .filter((row) => {
        if (!normalized) return true;
        return (
          row.reason.toLowerCase().includes(normalized) ||
          row.target_type.toLowerCase().includes(normalized) ||
          row.target_id.toLowerCase().includes(normalized)
        );
      });
  }, [rows, statusFilter, query]);

  const metrics = useMemo(() => ({
    total: rows.length,
    pending: rows.filter((row) => row.status === 'pending').length,
    reviewed: rows.filter((row) => row.status === 'reviewed').length,
    resolved: rows.filter((row) => row.status === 'resolved').length,
  }), [rows]);

  if (loading) return <div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <div className="page-shell space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold flex items-center gap-2"><ShieldAlert className="h-7 w-7 text-warning" /> Moderation Queue</h1>
        <p className="text-muted-foreground mt-1">Review and resolve user reports.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total</p><p className="text-2xl font-bold">{metrics.total}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Pending</p><p className="text-2xl font-bold text-destructive">{metrics.pending}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Reviewed</p><p className="text-2xl font-bold">{metrics.reviewed}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Resolved</p><p className="text-2xl font-bold">{metrics.resolved}</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Reports ({filteredRows.length})</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="relative md:col-span-2">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search reason, type, or target id" value={query} onChange={(event) => setQuery(event.target.value)} className="pl-9" />
            </div>
            <Select value={statusFilter} onValueChange={(value: 'all' | 'pending' | 'reviewed' | 'resolved') => setStatusFilter(value)}>
              <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="reviewed">Reviewed</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {filteredRows.length === 0 ? <p className="text-sm text-muted-foreground">No reports found for this filter.</p> : filteredRows.map((row) => (
            <div key={row.id} className="rounded-lg border p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="capitalize">{row.target_type}</Badge>
                  <Badge variant={row.status === 'pending' ? 'destructive' : row.status === 'reviewed' ? 'secondary' : 'default'} className="capitalize">{row.status}</Badge>
                </div>
                <span className="text-xs text-muted-foreground">{new Date(row.created_at).toLocaleString()}</span>
              </div>
              <p className="text-sm">{row.reason}</p>
              <p className="text-xs text-muted-foreground">Target ID: {row.target_id}</p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => updateStatus(row.id, 'reviewed')}>Mark Reviewed</Button>
                <Button size="sm" onClick={() => updateStatus(row.id, 'resolved')}>Resolve</Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
};

export default ModerationPanel;
