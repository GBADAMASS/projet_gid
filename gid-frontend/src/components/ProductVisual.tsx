import { Bike, Refrigerator, Smartphone, Sofa, Sun, Tv } from 'lucide-react';
import { CATEGORIES } from '@/data/store';
import { cn } from '@/lib/cn';
import type { Product } from '@/types/domain';

const ICONS = { refrigerator: Refrigerator, tv: Tv, bike: Bike, sofa: Sofa, sun: Sun, smartphone: Smartphone };

/** Visuel produit de remplacement tant que les photos du catalogue ne sont pas fournies (champ imageUrl à prévoir). */
export function ProductVisual({ product, className, size = 40 }: { product: Product; className?: string; size?: number }) {
  const cat = CATEGORIES.find((c) => c.id === product.categoryId)!;
  const I = ICONS[cat.icon];
  return (
    <div className={cn('grid place-items-center bg-gradient-to-br from-surface-muted to-brand-50 text-brand/70', className)}>
      <I size={size} strokeWidth={1.5} />
    </div>
  );
}

export const categoryName = (id: string) => CATEGORIES.find((c) => c.id === id)?.name ?? '';
