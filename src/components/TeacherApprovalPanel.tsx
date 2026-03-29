import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';
import {
  getPendingTeacherRequests,
  approveTeacher,
  rejectTeacher,
  type TeacherApprovalRequest,
} from '@/lib/teacherApproval';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

interface TeacherApprovalPanelProps {
  adminProfileId: string;
}

export const TeacherApprovalPanel = ({ adminProfileId }: TeacherApprovalPanelProps) => {
  const [requests, setRequests] = useState<TeacherApprovalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<TeacherApprovalRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    loadRequests();
    const interval = setInterval(loadRequests, 30000); // Refresh every 30 seconds
    return () => clearInterval(interval);
  }, []);

  const loadRequests = async () => {
    try {
      const data = await getPendingTeacherRequests();
      setRequests(data);
    } catch (error) {
      toast.error('Failed to load teacher requests');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (requestId: string) => {
    setProcessingId(requestId);
    try {
      await approveTeacher(requestId, adminProfileId);
      toast.success('Teacher approved');
      await loadRequests();
    } catch (error) {
      toast.error('Failed to approve teacher');
      console.error(error);
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (requestId: string) => {
    if (!rejectReason.trim()) {
      toast.error('Please provide a reason for rejection');
      return;
    }

    setProcessingId(requestId);
    try {
      await rejectTeacher(requestId, adminProfileId, rejectReason);
      toast.success('Teacher request rejected');
      setRejectReason('');
      setSelectedRequest(null);
      await loadRequests();
    } catch (error) {
      toast.error('Failed to reject request');
      console.error(error);
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="animate-spin" size={32} />
      </div>
    );
  }

  const pendingCount = requests.filter((r) => r.teacher_status === 'pending').length;

  return (
    <div className="space-y-6">
      <Tabs defaultValue="pending" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="pending">
            <Clock className="mr-2" size={18} />
            Pending ({pendingCount})
          </TabsTrigger>
          <TabsTrigger value="approved">
            <CheckCircle2 className="mr-2" size={18} />
            Approved
          </TabsTrigger>
          <TabsTrigger value="rejected">
            <XCircle className="mr-2" size={18} />
            Rejected
          </TabsTrigger>
        </TabsList>

        {/* Pending Requests */}
        <TabsContent value="pending" className="space-y-4">
          {requests.filter((r) => r.teacher_status === 'pending').length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-center text-gray-500">
                No pending teacher approval requests
              </CardContent>
            </Card>
          ) : (
            requests
              .filter((r) => r.teacher_status === 'pending')
              .map((request) => (
                <Card key={request.id}>
                  <CardHeader className="pb-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-lg">{request.name}</CardTitle>
                        <p className="text-sm text-gray-600 mt-1">{request.email}</p>
                      </div>
                      <Badge variant="outline" className="bg-yellow-50">
                        Pending
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-500 mt-2">
                      Requested {formatDistanceToNow(new Date(request.teacher_approval_requested_at!), { addSuffix: true })}
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex gap-3">
                      <Button
                        onClick={() => handleApprove(request.id)}
                        disabled={processingId === request.id}
                        className="bg-green-600 hover:bg-green-700"
                      >
                        {processingId === request.id ? (
                          <Loader2 className="animate-spin mr-2" size={18} />
                        ) : (
                          <CheckCircle2 className="mr-2" size={18} />
                        )}
                        Approve
                      </Button>

                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="outline"
                            disabled={processingId === request.id}
                            onClick={() => setSelectedRequest(request)}
                          >
                            <XCircle className="mr-2" size={18} />
                            Reject
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Reject Teacher Request</AlertDialogTitle>
                            <AlertDialogDescription>
                              Provide a reason for rejecting this teacher application.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <div className="space-y-4">
                            <Textarea
                              placeholder="Reason for rejection..."
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              className="min-h-24"
                            />
                            <div className="flex justify-end gap-3">
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleReject(request.id)}
                                className="bg-red-600 hover:bg-red-700"
                              >
                                {processingId === request.id ? 'Rejecting...' : 'Reject'}
                              </AlertDialogAction>
                            </div>
                          </div>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </CardContent>
                </Card>
              ))
          )}
        </TabsContent>

        {/* Approved Requests */}
        <TabsContent value="approved" className="space-y-4">
          {requests.filter((r) => r.teacher_status === 'approved').length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-center text-gray-500">
                No approved teachers yet
              </CardContent>
            </Card>
          ) : (
            requests
              .filter((r) => r.teacher_status === 'approved')
              .map((request) => (
                <Card key={request.id}>
                  <CardHeader className="pb-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-lg">{request.name}</CardTitle>
                        <p className="text-sm text-gray-600 mt-1">{request.email}</p>
                      </div>
                      <Badge className="bg-green-100 text-green-800">Approved</Badge>
                    </div>
                    <p className="text-xs text-gray-500 mt-2">
                      Approved {formatDistanceToNow(new Date(request.teacher_approval_reviewed_at!), { addSuffix: true })}
                    </p>
                  </CardHeader>
                </Card>
              ))
          )}
        </TabsContent>

        {/* Rejected Requests */}
        <TabsContent value="rejected" className="space-y-4">
          {requests.filter((r) => r.teacher_status === 'rejected').length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-center text-gray-500">
                No rejected requests
              </CardContent>
            </Card>
          ) : (
            requests
              .filter((r) => r.teacher_status === 'rejected')
              .map((request) => (
                <Card key={request.id}>
                  <CardHeader className="pb-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-lg">{request.name}</CardTitle>
                        <p className="text-sm text-gray-600 mt-1">{request.email}</p>
                        {request.teacher_approval_reason && (
                          <p className="text-sm text-gray-500 mt-2 italic">
                            Reason: {request.teacher_approval_reason}
                          </p>
                        )}
                      </div>
                      <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
                        Rejected
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-500 mt-2">
                      Rejected {formatDistanceToNow(new Date(request.teacher_approval_reviewed_at!), { addSuffix: true })}
                    </p>
                  </CardHeader>
                </Card>
              ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default TeacherApprovalPanel;
