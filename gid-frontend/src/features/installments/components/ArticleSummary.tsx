import { CheckCircle2, PackageX, AlertTriangle } from 'lucide-react';
import { Badge, Card } from '@/components/ui';
import { ProductVisual, categoryName } from '@/components/ProductVisual';
import { fcfa } from '@/lib/format';
import type { Product } from '@/types/domain';
import type { Availability } from '../types';

export function StockBadge({ availability }: { availability: Availability }) {
  if (availability.status === 'rupture') return <Badge tone="danger" icon={<PackageX size={12} />}>Rupture de stock</Badge>;
  if (availability.status === 'limite') return <Badge tone="warning" icon={<AlertTriangle size={12} />}>Plus que {availability.quantity} en stock</Badge>;
  return <Badge tone="success" icon={<CheckCircle2 size={12} />}>En stock</Badge>;
}

export function ArticleSummary({ product, price, availability }: { product: Product; price: number; availability?: Availability }) {
  return (
    <Card className="flex gap-3 p-3">
      <ProductVisual product={product} className="h-20 w-20 shrink-0 rounded-lg" size={32} />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-ink-subtle">{categoryName(product.categoryId)}</p>
        <p className="font-semibold">{product.name}</p>
        <p className="text-base font-semibold text-brand num">{fcfa(price)}</p>
        {availability && <div className="mt-1"><StockBadge availability={availability} /></div>}
      </div>
    </Card>
  );
}
