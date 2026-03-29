import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { History, Loader2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';
import { getDoubtEditHistory, getAnswerEditHistory } from '@/lib/editHistory';

interface EditHistoryProps {
  entityId: string;
  entityType: 'doubt' | 'answer';
  editCount?: number;
}

export const EditHistory = ({ entityId, entityType, editCount = 0 }: EditHistoryProps) => {
  const [edits, setEdits] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (open && edits.length === 0) {
      loadEdits();
    }
  }, [open]);

  const loadEdits = async () => {
    setLoading(true);
    try {
      const data =
        entityType === 'doubt'
          ? await getDoubtEditHistory(entityId)
          : await getAnswerEditHistory(entityId);
      setEdits(data);
    } catch (error) {
      toast.error('Failed to load edit history');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  if (editCount === 0) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-xs text-gray-600">
          <History size={14} className="mr-1" />
          {editCount} {editCount === 1 ? 'edit' : 'edits'}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[600px] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit History</DialogTitle>
          <DialogDescription>
            Showing {edits.length} edit{edits.length !== 1 ? 's' : ''} to this{' '}
            {entityType}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="animate-spin" size={24} />
          </div>
        ) : edits.length === 0 ? (
          <p className="text-center text-gray-500 py-4">No edits found</p>
        ) : (
          <div className="space-y-4">
            {edits.map((edit, index) => (
              <div key={edit.id} className="border rounded-lg p-4 space-y-2">
                <div className="flex justify-between items-start">
                  <Badge variant="outline">Edit #{edits.length - index}</Badge>
                  <span className="text-xs text-gray-600">
                    {formatDistanceToNow(new Date(edit.edited_at), { addSuffix: true })}
                  </span>
                </div>

                {entityType === 'doubt' ? (
                  <div className="space-y-2">
                    <div>
                      <p className="text-xs font-medium text-gray-600">Previous Question:</p>
                      <p className="text-sm bg-red-50 p-2 rounded mt-1 line-clamp-3">
                        {edit.original_question}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-gray-600">Previous Subject:</p>
                      <p className="text-sm bg-orange-50 p-2 rounded mt-1">
                        {edit.original_subject}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div>
                    <p className="text-xs font-medium text-gray-600">Previous Answer:</p>
                    <p className="text-sm bg-blue-50 p-2 rounded mt-1 line-clamp-4">
                      {edit.original_answer_text}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default EditHistory;
