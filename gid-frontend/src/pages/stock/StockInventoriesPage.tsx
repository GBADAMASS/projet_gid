import { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Lock, Plus } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, DataTable, Field, Kpi, Notice, PageHeader, Progress, Select, Textarea } from '@/components/ui';
import { WarehouseFilter } from '@/components/stock';
import { useApp } from '@/context/AppContext';
import { INVENTORIES, STOCK_ITEMS, WAREHOUSES, itemById, qtyOf, warehouseById, type InventoryCount } from '@/data/stock';
import { dateTime, fcfa, num } from '@/lib/format';

/** Écran 86 — Inventaires (module M, assistant 5). */
export default function StockInventoriesPage() {
  const { scope, user } = useApp();
  const [whId, setWhId] = useState('');
  const [creating, setCreating] = useState(false);
  const [newWh, setNewWh] = useState('');
  const [newType, setNewType] = useState<'tournant' | 'complet'>('tournant');
  const [created, setCreated] = useState<InventoryCount[]>([]);
  const [validatedId, setValidatedId] = useState<string | null>(null);
  const [validMotive, setValidMotive] = useState('');
  const [validationDone, setValidationDone] = useState(false);

  const whs = WAREHOUSES.filter((w) => scope === 'ALL' || w.country === scope);
  const campaigns = useMemo(() => [...created, ...INVENTORIES]
    .filter((c) => scope === 'ALL' || c.country === scope)
    .filter((c) => !whId || c.warehouseId === whId), [scope, whId, created]);

  // Nombre d'articles attendus dans l'entrepôt (physique > 0) — base de la progression
  const expectedCount = (warehouseId: string) =>
    STOCK_ITEMS.filter((i) => (i.levels[warehouseId]?.physical ?? 0) > 0).length;

  const closed = campaigns.find((c) => c.status === 'clos');
  const closedValidated = closed && (validatedId === closed.id || validationDone);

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

  const canValidate = ['comptable', 'direction', 'admin'].includes(user.role);

  return (
    <>
      <PageHeader
        title="Inventaires"
        subtitle="Comptage tournant par emplacement ou complet par entrepôt — comptage à l'aveugle, stock gelé pendant le comptage"
        actions={<Button icon={<Plus size={16} />} onClick={() => setCreating((v) => !v)}>Nouvelle campagne</Button>}
      />

      {campaigns.some((c) => c.status === 'en_cours') && (
        <div className="mb-4 flex items-center gap-2 rounded-card border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning-ink">
          <Lock size={16} />
          <span>Un inventaire est en cours : le stock de l'emplacement est <b>gelé</b> jusqu'à la clôture.</span>
        </div>
      )}

      {creating && (
        <Card className="mb-4">
          <CardHeader title="Nouvelle campagne d'inventaire" subtitle="Le comptage se fait à l'aveugle : la quantité attendue n'est jamais affichée au compteur" />
          <CardBody>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Entrepôt" required>
                <Select value={newWh} onChange={(e) => setNewWh(e.target.value)}>
                  <option value="">Choisir…</option>
                  {whs.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </Select>
              </Field>
              <Field label="Type" required>
                <Select value={newType} onChange={(e) => setNewType(e.target.value as 'tournant' | 'complet')}>
                  <option value="tournant">Tournant (par emplacement)</option>
                  <option value="complet">Complet (tout l'entrepôt)</option>
                </Select>
              </Field>
              <Field label="Compté par" required>
                <Select defaultValue={user.fullName} disabled>
                  <option>{user.fullName}</option>
                </Select>
              </Field>
            </div>
            <div className="mt-4 flex gap-2">
              <Button
                disabled={!newWh}
                onClick={() => {
                  const wh = warehouseById(newWh)!;
                  const items = STOCK_ITEMS.filter((i) => (i.levels[newWh]?.physical ?? 0) > 0);
                  setCreated((prev) => [{
                    id: `inv-new-${prev.length + 1}`, ref: `INV-2026-${String(50 + prev.length + 1)}`,
                    country: wh.country, warehouseId: newWh, type: newType, status: 'en_cours',
                    startedAt: new Date().toISOString(), countedBy: user.fullName,
                    lines: items.map((i) => ({ itemId: i.id, counted: i.levels[newWh]?.physical ?? 0 })),
                  }, ...prev]);
                  setCreating(false); setNewWh('');
                }}
              >Lancer la campagne</Button>
              <Button variant="ghost" onClick={() => setCreating(false)}>Annuler</Button>
            </div>
          </CardBody>
        </Card>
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
          <CardBody className="space-y-4">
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

            {closed && !closedValidated && (
              <div className="rounded-lg border border-line bg-surface-muted/50 p-4">
                <p className="mb-2 text-sm font-medium">Validation comptable des ajustements</p>
                <p className="mb-3 text-xs text-ink-subtle">
                  Chaque écart génère un mouvement « ajustement d'inventaire ». Le motif est obligatoire et entre dans le journal d'audit.
                </p>
                {canValidate ? (
                  <>
                    <Textarea
                      value={validMotive}
                      onChange={(e) => setValidMotive(e.target.value)}
                      placeholder="Motif de régularisation (obligatoire) — ex. casse en rayon A, erreur de saisie…"
                      className="mb-2"
                    />
                    <Button
                      size="sm"
                      disabled={validMotive.trim().length < 5}
                      onClick={() => { setValidatedId(closed.id); setValidationDone(true); }}
                    >Valider les ajustements ({gaps.length} ligne(s))</Button>
                  </>
                ) : (
                  <p className="text-xs text-ink-subtle">Réservé au comptable, à la direction et à l'administrateur.</p>
                )}
              </div>
            )}

            {closedValidated && (
              <Notice tone="success" icon={<CheckCircle2 size={16} />} title="Ajustements validés">
                Régularisation enregistrée avec motif — les écarts figurent au journal des mouvements et au journal d'audit.
              </Notice>
            )}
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
