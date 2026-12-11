import { Link } from 'react-router-dom';
import { Button } from '@/components/ui';

export default function NotFoundPage() {
  return (
    <div className="grid min-h-screen place-items-center bg-surface px-6 text-center">
      <div><p className="text-5xl font-semibold text-brand">404</p><p className="mt-2 text-ink-muted">Cette page n'existe pas.</p>
        <Link to="/ecrans"><Button className="mt-6">Index des écrans</Button></Link></div>
    </div>
  );
}
