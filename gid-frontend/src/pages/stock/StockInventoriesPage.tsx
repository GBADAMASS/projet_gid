import { useMemo } from 'react';
import { ClipboardCheck, Lock } from 'lucide-react';
import { Badge, Card, CardBody, CardHeader, DataTable, Kpi, PageHeader, Progress } from '@/components/ui';
import { WarehouseFilter } from '@/components/stock';
import { useApp } from '@/context/AppContext';
import { INVENTORIES, STOCK_ITEMS, itemById, qtyOf, warehouseById } from '@/data/stock';
import { dateTime, fcfa, num } from '@/lib/format';
import { useState } from 'react';

/** Écran 86 — Inventaires (module M, assistant 5). */
export default function StockInventoriesPage() {
  const { scope } = useApp();
  const [whId, setWhId] = useState('');

  const campaigns = useMemo(() => INVENTORIES
    .filter((c) => scope === 'ALL' || c.country === scope)
    .filter((c) => !whId || c.warehouseId === whId), [scope, whId]);

  // Nombre d'articles attendus dans l'entrepôt (physique > 0) — base de la progression
  const expectedCount = (warehouseId: string) =>
    STOCK_ITEMS.filter((i) => (i.levels[warehouseId]?.physical ?? 0) > 0).length;

  const closed = campaigns.find((c) => c.status === 'clos');
  const gaps = useMemo(() => {
    if (!closed) return [];
    return closed.lines.map((l) => {
      const item = itemById(l.itemId);
      const expected = item ? qtyOf(item, closed.warehouseId).physical : 0;
      const gap = l.counted - expected;
      return { item, expected, counted: l.counted, gap, value: gap * (item?.costPrice ?? 0) };
    }).filter((g) => g.gap !== 0);
  }, [closed]);

  const totalGapValue = gaps.reduce((a, g) => a + Math.abs(g.value), 0);

  return (
    <>
      <PageHeader
        title="Inventaires"
        subtitle="Comptage tournant par emplacement ou complet par entrepôt — comptage à l'aveugle, stock gelé pendant le comptage"
        actions={<button className="inline-flex h-10 items-center gap-2 rounded-lg bg-action px-4 text-sm font-medium text-white hover:bg-action-hover">Nouvelle campagne</button>}
      />

      {campaigns.some((c) => c.status === 'en_cours') && (
        <div className="mb-4 flex items-center gap-2 rounded-card border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning-ink">
          <Lock size={16} />
          <span>Un inventaire est en cours : le stock de l'emplacement est <b>gelé</b> jusqu'à la clôture.</span>
        </div>
      )}

      <Card className="mb-4 p-4">
        <WarehouseFilter scope={scope} value={whId} onChange={setWhId} />
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi label="Campagnes en cours" value={campaigns.filter((c) => c.status === 'en_cours').length} />
        <Kpi label="Campagnes clôturées" value={campaigns.filter((c) => c.status === 'clos').length} />
        {closed && <Kpi label="Écarts valorisés (dernier clos)" value={fcfa(totalGapValue)} tone={totalGapValue > 0 ? 'warning' : 'success'} hint={`${gaps.length} ligne(s) en écart`} />}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Campagnes" />
          <CardBody className="space-y-4">
            {campaigns.map((c) => {
              const expected = expectedCount(c.warehouseId);
              const pctDone = c.status === 'clos' ? 100 : Math.min(100, (c.lines.length / Math.max(expected, 1)) * 100);
              return (
                <div key={c.id} className="rounded-lg border border-line p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="num font-semibold">{c.ref}</p>
                      <p className="text-xs text-ink-subtle">{warehouseById(c.warehouseId)?.name} · {c.type === 'tournant' ? 'Tournant' : 'Complet'} · par {c.countedBy}</p>
                    </div>
                    <Badge tone={c.status === 'en_cours' ? 'warning' : 'success'} icon={c.status === 'en_cours' ? <ClipboardCheck size={11} /> : undefined}>
                      {c.status === 'en_cours' ? 'En cours' : 'Clôturé'}
                    </Badge>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <Progress value={pctDone} tone={c.status === 'clos' ? 'success' : 'action'} size="sm" className="flex-1" />
                    <span className="num text-xs text-ink-subtle">{c.lines.length}/{expected} lignes · {pctDone.toFixed(0)} %</span>
                  </div>
                  <p className="mt-1.5 text-xs text-ink-subtle">Début {dateTime(c.startedAt)}{c.closedAt && ` · Clôture ${dateTime(c.closedAt)}`}</p>
                </div>
              );
            })}
            {campaigns.length === 0 && <p className="py-8 text-center text-sm text-ink-subtle">Aucune campagne</p>}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Rapport d'écarts" subtitle={closed ? `${closed.ref} — ${warehouseById(closed.warehouseId)?.name}` : 'Aucun inventaire clôturé'} />
          <CardBody className="p-0">
            <DataTable
              rows={gaps}
              rowKey={(g) => g.item?.id ?? ''}
              empty="Aucun écart constaté"
              columns={[
                { key: 'a', header: 'Article', render: (g) => <span className="font-medium">{g.item?.name}</span> },
                { key: 'e', header: 'Attendu', align: 'right', render: (g) => <span className="num">{num(g.expected)}</span> },
                { key: 'c', header: 'Compté', align: 'right', render: (g) => <span className="num">{num(g.counted)}</span> },
                { key: 'g', header: 'Écart', align: 'right', render: (g) => <span className={`num font-semibold ${g.gap < 0 ? 'text-danger-ink' : 'text-success-ink'}`}>{g.gap > 0 ? `+${num(g.gap)}` : num(g.gap)}</span> },
                { key: 'v', header: 'Valorisation', align: 'right', render: (g) => <span className={`num ${Math.abs(g.value) > 0 ? 'font-semibold text-warning-ink' : ''}`}>{fcfa(g.value)}</span> },
              ]}
            />
          </CardBody>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Règle de clôture" />
        <CardBody className="text-sm text-ink-muted">
          <p>L'écart constaté est valorisé au coût moyen pondéré. Toute régularisation (ajustement d'inventaire) exige un <b>motif obligatoire</b> et entre dans le journal d'audit — le stock reste gelé sur l'emplacement jusqu'à validation comptable.</p>
        </CardBody>
      </Card>
    </>
  );
}
