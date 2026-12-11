import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardBody, CardHeader, DataTable, PageHeader } from '@/components/ui';
import { categoryName } from '@/components/ProductVisual';
import { useApp } from '@/context/AppContext';
import { CATEGORIES, PRODUCTS } from '@/data/store';
import { fcfa } from '@/lib/format';
import { AXIS } from '@/lib/chart';

/** Écran 37 — Produits les plus demandés et intérêts clients (sections B, H). Source : AZO tableaudebord_04 + intérêts Camara CRM (ALY 10d). */
export default function ProductsPage() {
  const { scope } = useApp();
  const items = [...PRODUCTS].filter((p) => scope === 'ALL' || p.prices[scope] !== undefined).sort((a, b) => b.interestCount - a.interestCount);
  const byCat = CATEGORIES.map((c) => ({ name: c.name, v: items.filter((p) => p.categoryId === c.id).reduce((s, p) => s + p.interestCount, 0) }));
  return (
    <>
      <PageHeader title="Produits les plus demandés" subtitle="Manifestations d'intérêt depuis l'application client + ventes terrain" />
      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <Card>
          <DataTable rows={items} rowKey={(p) => p.id} columns={[
            { key: 'r', header: '#', render: (p) => <span className="text-ink-subtle num">{items.indexOf(p) + 1}</span> },
            { key: 'n', header: 'Article', render: (p) => <span className="font-medium">{p.name}</span> },
            { key: 'c', header: 'Catégorie', render: (p) => categoryName(p.categoryId) },
            { key: 'p', header: 'Prix', align: 'right', render: (p) => <span className="num">{scope === 'ALL' ? `dès ${fcfa(Math.min(...Object.values(p.prices) as number[]))}` : fcfa(p.prices[scope]!)}</span> },
            { key: 'i', header: 'Intérêts', align: 'right', render: (p) => <span className="font-semibold num">{p.interestCount}</span> },
          ]} />
        </Card>
        <Card>
          <CardHeader title="Par catégorie" />
          <CardBody className="h-80">
            <ResponsiveContainer>
              <BarChart data={byCat} layout="vertical" margin={{ left: 20 }}>
                <XAxis type="number" {...AXIS} /><YAxis type="category" dataKey="name" {...AXIS} width={110} /><Tooltip />
                <Bar dataKey="v" name="Intérêts" fill="#2563EB" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
