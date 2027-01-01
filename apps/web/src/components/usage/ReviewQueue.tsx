import { GITHUB_URL } from '../../config';
import { count, type Review, waitedFor } from '../../lib/usage';

const QUEUE_URL = `${GITHUB_URL}/issues?q=${encodeURIComponent('is:issue is:open label:community sort:created-asc')}`;

const counted = (value: number, one: string, many: string) => `${count(value)} ${value === 1 ? one : many}`;

export default function ReviewQueue({ review }: { review: Review }) {
  if (review.suggestions + review.reports === 0) return <p className="usage-review">Nothing is waiting for your review.</p>;

  return (
    <p className="usage-review">
      <strong>Waiting for your review:</strong> {counted(review.suggestions, 'suggested place', 'suggested places')} and{' '}
      {counted(review.reports, 'reported problem', 'reported problems')}. The oldest has waited {waitedFor(review.oldest_at)}.{' '}
      <a href={QUEUE_URL}>Review on GitHub</a>
    </p>
  );
}
