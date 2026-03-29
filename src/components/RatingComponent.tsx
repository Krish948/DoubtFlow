import { useState, useEffect } from 'react';
import { Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { submitRating, getUserRating, getRatingsSummary, type RatingsSummary } from '@/lib/ratings';
import { cn } from '@/lib/utils';

interface RatingComponentProps {
  answerId: string;
  reviewerProfileId: string;
  onRatingSubmitted?: () => void;
}

export const RatingComponent = ({ answerId, reviewerProfileId, onRatingSubmitted }: RatingComponentProps) => {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [review, setReview] = useState('');
  const [loading, setLoading] = useState(false);
  const [userRating, setUserRating] = useState<{ rating: number; review_text: string | null } | null>(null);
  const [summary, setSummary] = useState<RatingsSummary | null>(null);

  useEffect(() => {
    const loadRating = async () => {
      try {
        const [existing, stats] = await Promise.all([
          getUserRating(answerId, reviewerProfileId),
          getRatingsSummary(answerId),
        ]);
        setUserRating(existing || null);
        setSummary(stats);
        if (existing) {
          setRating(existing.rating);
          setReview(existing.review_text || '');
        }
      } catch (error) {
        console.error('Failed to load rating:', error);
      }
    };

    loadRating();
  }, [answerId, reviewerProfileId]);

  const handleSubmit = async () => {
    if (!rating) {
      toast.error('Please select a rating');
      return;
    }

    setLoading(true);
    try {
      await submitRating(answerId, reviewerProfileId, rating, review);
      toast.success(userRating ? 'Rating updated' : 'Rating submitted');
      onRatingSubmitted?.();
    } catch (error) {
      toast.error('Failed to submit rating');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle className="text-lg">Rate this Answer</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Rating Statistics */}
        {summary && summary.total_ratings > 0 && (
          <div className="p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <div className="flex items-center">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    size={16}
                    className={cn(
                      'transition-colors',
                      i < Math.floor(summary.average_rating)
                        ? 'fill-yellow-400 text-yellow-400'
                        : 'text-gray-300'
                    )}
                  />
                ))}
              </div>
              <span className="font-semibold">{summary.average_rating.toFixed(1)}</span>
              <span className="text-sm text-gray-600">({summary.total_ratings} ratings)</span>
            </div>
          </div>
        )}

        {/* Rating Input */}
        <div className="space-y-3">
          <label className="text-sm font-medium">Your Rating</label>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                onClick={() => setRating(star)}
                onMouseEnter={() => setHoverRating(star)}
                onMouseLeave={() => setHoverRating(0)}
                className="transition-transform hover:scale-110"
              >
                <Star
                  size={32}
                  className={cn(
                    'transition-colors cursor-pointer',
                    (hoverRating || rating) >= star
                      ? 'fill-yellow-400 text-yellow-400'
                      : 'text-gray-300'
                  )}
                />
              </button>
            ))}
          </div>
        </div>

        {/* Review Text */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Review (Optional)</label>
          <Textarea
            placeholder="Share what you think about this answer..."
            value={review}
            onChange={(e) => setReview(e.target.value)}
            className="min-h-24"
            maxLength={500}
          />
          <p className="text-xs text-gray-500">{review.length}/500 characters</p>
        </div>

        <Button
          onClick={handleSubmit}
          disabled={loading || !rating}
          className="w-full"
        >
          {loading ? 'Submitting...' : userRating ? 'Update Rating' : 'Submit Rating'}
        </Button>
      </CardContent>
    </Card>
  );
};

export default RatingComponent;
