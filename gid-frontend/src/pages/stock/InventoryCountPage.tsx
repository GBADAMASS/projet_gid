/**
 * Écran 87 — Comptage d'inventaire (magasinier, mobile).
 * Comptage à l'aveugle : la quantité attendue n'est révélée (avec l'écart) qu'après l'enregistrement du comptage.
 * Une douchette code-barres (clavier) peut saisir directement dans le champ de recherche.
 */
import { useCallback, useMemo, useState } from 'react';
import { Barcode, Check, ClipboardCheck, Send } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, Notice, PageHeader, Progress } from '@/components/ui';
import { ModuleLPageState } from '@/components/ModuleLPageState';
import { useApiResource } from '@/hooks/useApiResource';
import { apiErrorMessage } from '@/lib/api';
import { inventoryApi, type InventoryLineView } from '@/lib/terrain-api';

const STATUS_LABEL: Record<string, string> = { planifie: 'Planifié', en_cours: 'En cours', en_validation: 'En validation', valide: 'Validé' };

export default function InventoryCountPage() {
  const [selected, setSelected] = useState<string>();
  const { data: list = [], loading, error, retry } = useApiResource(useCallback(() => inventoryApi.list(), []));
  const open = list.filter((i) => ['planifie', 'en_cours', 'en_validation'].includes(i.status));

  if (selected) return <InventorySession id={selected} onBack={() => { setSelected(undefined); retry(); }} />;

  return (
    <>
      <PageHeader title="Inventaires" subtitle="Campagnes de comptage de votre entrepôt" />
      <ModuleLPageState loading={loading} error={error} onRetry={retry}>
        <div className="space-y-3">
          {open.length === 0 && <Card><CardBody className="py-10 text-center text-sm text-ink-subtle">Aucun inventaire à réaliser.</CardBody></Card>}
          {open.map((inv) => (
            <Card key={inv.id}>
              <button type="button" className="w-full text-left" onClick={() => setSelected(inv.id)}>
                <CardBody className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-ink-subtle">{inv.ref}</span>
                    <Badge tone={inv.status === 'en_cours' ? 'info' : inv.status === 'en_validation' ? 'warning' : 'neutral'}>{STATUS_LABEL[inv.status] ?? inv.status}</Badge>
                  </div>
                  <p className="font-medium">{inv.warehouseName} · inventaire {inv.type}</p>
                  <p className="text-xs text-ink-subtle">{inv.startedAt ? `Prévu / démarré le ${new Date(inv.startedAt).toLocaleDateString('fr-FR')}` : ''}</p>
                </CardBody>
              </button>
            </Card>
          ))}
        </div>
      </ModuleLPageState>
    </>
  );
}

function InventorySession({ id, onBack }: { id: string; onBack: () => void }) {
  const load = useCallback(() => inventoryApi.show(id), [id]);
  const { data: inv, loading, error, retry } = useApiResource(load);
  const [query, setQuery] = useState('');
  const [current, setCurrent] = useState<InventoryLineView>();
  const [qty, setQty] = useState('');
  const [motive, setMotive] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'danger' | 'success' | 'warning'; text: string }>();

  const lines = inv?.lines ?? [];
  const filtered = useMemo(() => lines.filter((l) => !query
    || [l.itemName, l.sku, l.barcode, l.location].some((v) => v?.toLowerCase().includes(query.toLowerCase()))), [lines, query]);
  const counted = lines.filter((l) => l.countedAt).length;

  const run = async (fn: () => Promise<unknown>, done?: (r: unknown) => void) => {
    setBusy(true);
    setMessage(undefined);
    try {
      const r = await fn();
      done?.(r);
      retry();
    } catch (e) {
      setMessage({ tone: 'danger', text: apiErrorMessage(e) || 'Action refusée.' });
    } finally {
      setBusy(false);
    }
  };

  // Douchette : un code-barres exact ouvre directement la saisie de l'article
  const onSearch = (value: string) => {
    setQuery(value);
    const hit = lines.find((l) => !l.countedAt && (l.barcode === value.trim() || l.sku === value.trim()));
    if (hit) { setCurrent(hit); setQty(''); setQuery(''); }
  };

  const saveCount = () => current && run(
    () => inventoryApi.count(id, current.id, Number(qty), motive.trim() || undefined),
    (r) => {
      const line = r as InventoryLineView;
      const v = line.variance ?? 0;
      setMessage(v === 0
        ? { tone: 'success', text: `${line.itemName} : ${line.countedQty} compté(s), conforme.` }
        : { tone: 'warning', text: `${line.itemName} : écart de ${v > 0 ? '+' : ''}${v} (attendu ${line.expectedQty}).` });
      setCurrent(undefined); setQty(''); setMotive('');
    },
  );

  return (
    <>
      <PageHeader title={inv ? `Inventaire ${inv.ref}` : 'Inventaire'} subtitle={inv?.warehouseName}
        actions={<Button variant="secondary" onClick={onBack}>Retour</Button>} />
      <ModuleLPageState loading={loading} error={error} onRetry={retry}>
        {inv ? (
          <div className="space-y-4">
            {inv.status === 'planifie' && (
              <Card><CardBody className="space-y-3 text-sm">
                <p>{inv.linesCount} articles à compter. Le comptage se fait à l’aveugle : les quantités attendues restent masquées.</p>
                <Button block size="lg" icon={<ClipboardCheck size={16} />} disabled={busy} onClick={() => run(() => inventoryApi.start(id))}>Démarrer le comptage</Button>
              </CardBody></Card>
            )}

            {inv.status !== 'planifie' && (
              <Card><CardBody className="space-y-2">
                <div className="flex items-center justify-between text-sm"><span>{counted} / {lines.length} articles comptés</span><Badge tone="info">{STATUS_LABEL[inv.status]}</Badge></div>
                <Progress value={lines.length ? (100 * counted) / lines.length : 0} />
              </CardBody></Card>
            )}

            {message && <Notice tone={message.tone}>{message.text}</Notice>}

            {inv.status === 'en_cours' && current && (
              <Card className="border-action/40">
                <CardHeader title={current.itemName} subtitle={[current.sku, current.location].filter(Boolean).join(' · ')} />
                <CardBody className="space-y-3">
                  <input className="input text-center text-2xl font-semibold num" inputMode="numeric" pattern="[0-9]*" autoFocus
                    value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))} placeholder="Quantité comptée" aria-label="Quantité comptée" />
                  <input className="input" value={motive} maxLength={200} onChange={(e) => setMotive(e.target.value)} placeholder="Motif en cas d’écart (casse, vol, erreur…)" />
                  <div className="flex gap-2">
                    <Button variant="secondary" className="flex-1" onClick={() => setCurrent(undefined)}>Annuler</Button>
                    <Button className="flex-1" icon={<Check size={16} />} disabled={busy || qty === ''} onClick={saveCount}>Enregistrer</Button>
                  </div>
                </CardBody>
              </Card>
            )}

            {inv.status === 'en_cours' && (
              <label className="relative block">
                <Barcode size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" />
                <input className="input pl-9" value={query} onChange={(e) => onSearch(e.target.value)} placeholder="Scanner ou chercher un article (code, SKU, nom)" aria-label="Scanner un article" />
              </label>
            )}

            <div className="space-y-2">
              {filtered.map((l) => (
                <Card key={l.id}>
                  <button type="button" className="w-full text-left" disabled={inv.status !== 'en_cours' || !!l.countedAt}
                    onClick={() => { setCurrent(l); setQty(''); setMessage(undefined); }}>
                    <CardBody className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{l.itemName}</p>
                        <p className="text-xs text-ink-subtle">{[l.sku, l.location].filter(Boolean).join(' · ')}</p>
                      </div>
                      {l.countedAt ? (
                        <div className="text-right">
                          <p className="font-semibold num">{l.countedQty}</p>
                          {l.variance !== null && l.variance !== undefined && l.variance !== 0
                            ? <Badge tone="warning">écart {l.variance > 0 ? '+' : ''}{l.variance}</Badge>
                            : <Badge tone="success">conforme</Badge>}
                        </div>
                      ) : <Badge tone="neutral">à compter</Badge>}
                    </CardBody>
                  </button>
                </Card>
              ))}
            </div>

            {inv.status === 'en_cours' && (
              <Button block size="lg" icon={<Send size={16} />} disabled={busy || counted < lines.length}
                onClick={() => run(() => inventoryApi.submit(id))}>
                {counted < lines.length ? `Encore ${lines.length - counted} article(s) à compter` : 'Soumettre à validation'}
              </Button>
            )}
            {inv.status === 'en_validation' && <Notice tone="info">Inventaire soumis : en attente de validation par la supervision, qui appliquera les écarts au stock.</Notice>}
          </div>
        ) : <></>}
      </ModuleLPageState>
    </>
  );
}
