/**
 * Écran 88 — Réception de marchandise (magasinier, mobile) : bon de commande envoyé → quantités reçues,
 * numéros de série scannés (articles sérialisés), état (sain / endommagé / rejeté) avec photo d'avarie.
 * Seule la marchandise saine entre en stock (côté serveur).
 */
import { useCallback, useRef, useState, type ChangeEvent } from 'react';
import { Camera, Check, PackageCheck, Truck } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, Notice, PageHeader } from '@/components/ui';
import { ModuleLPageState } from '@/components/ModuleLPageState';
import { useApiResource } from '@/hooks/useApiResource';
import { apiErrorMessage } from '@/lib/api';
import { cn } from '@/lib/cn';
import { photoToDataUrl } from '@/lib/media';
import { receptionApi } from '@/lib/terrain-api';
import type { PurchaseOrderLine } from '@/types/assistant6';

type Condition = 'ok' | 'endommage' | 'rejete';
const CONDITION_LABEL: Record<Condition, string> = { ok: 'Sain', endommage: 'Endommagé', rejete: 'Rejeté' };

export default function StockReceptionPage() {
  const [receptionId, setReceptionId] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const { data: orders = [], loading, error, retry } = useApiResource(useCallback(() => receptionApi.orders(), []));
  const toReceive = orders.filter((o) => o.status === 'envoye' || o.status === 'recu_partiellement');

  if (receptionId) return <ReceptionSession id={receptionId} onBack={() => { setReceptionId(undefined); retry(); }} />;

  const open = async (orderId: string) => {
    setBusy(true);
    setMessage(undefined);
    try {
      setReceptionId((await receptionApi.start(orderId)).id);
    } catch (e) {
      setMessage(apiErrorMessage(e) || 'Ouverture de la réception impossible.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Réception de marchandise" subtitle="Bons de commande attendus dans votre entrepôt" />
      {message && <Notice tone="danger" className="mb-3">{message}</Notice>}
      <ModuleLPageState loading={loading} error={error} onRetry={retry}>
        <div className="space-y-3">
          {toReceive.length === 0 && <Card><CardBody className="py-10 text-center text-sm text-ink-subtle"><Truck size={32} className="mx-auto mb-2 opacity-30" />Aucune livraison fournisseur attendue.</CardBody></Card>}
          {toReceive.map((o) => (
            <Card key={o.id}>
              <CardBody className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-ink-subtle">{o.ref}</span>
                  <Badge tone={o.status === 'recu_partiellement' ? 'warning' : 'info'}>{o.status === 'recu_partiellement' ? 'Reçu en partie' : 'Attendu'}</Badge>
                </div>
                <p className="font-medium">{o.supplierName}</p>
                <p className="text-xs text-ink-subtle">{o.lines.length} article(s) · prévu le {o.expectedDate ? new Date(o.expectedDate).toLocaleDateString('fr-FR') : '—'}</p>
                <Button block icon={<PackageCheck size={16} />} disabled={busy} onClick={() => open(o.id)}>Réceptionner</Button>
              </CardBody>
            </Card>
          ))}
        </div>
      </ModuleLPageState>
    </>
  );
}

function ReceptionSession({ id, onBack }: { id: string; onBack: () => void }) {
  const load = useCallback(() => receptionApi.show(id), [id]);
  const { data: rec, loading, error, retry } = useApiResource(load);
  const [line, setLine] = useState<PurchaseOrderLine>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'danger' | 'success'; text: string }>();

  const lines = rec?.order?.lines ?? [];
  const pending = lines.filter((l) => l.quantityReceived < l.quantityOrdered);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    setMessage(undefined);
    try {
      await fn();
      setMessage({ tone: 'success', text: ok });
      setLine(undefined);
      retry();
    } catch (e) {
      setMessage({ tone: 'danger', text: apiErrorMessage(e) || 'Enregistrement refusé.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title={rec ? `Réception ${rec.orderRef}` : 'Réception'} subtitle={rec?.order?.supplierName}
        actions={<Button variant="secondary" onClick={onBack}>Retour</Button>} />
      <ModuleLPageState loading={loading} error={error} onRetry={retry}>
        {rec ? (
          <div className="space-y-4">
            {message && <Notice tone={message.tone}>{message.text}</Notice>}
            {line && <LineForm line={line} busy={busy} onCancel={() => setLine(undefined)}
              onSave={(body) => run(() => receptionApi.recordLine(id, { purchase_order_line_id: line.id, ...body }), `${line.itemName} enregistré.`)} />}

            <div className="space-y-2">
              {lines.map((l) => {
                const done = l.quantityReceived >= l.quantityOrdered;
                return (
                  <Card key={l.id}>
                    <button type="button" className="w-full text-left" disabled={done || rec.status !== 'en_cours'} onClick={() => { setLine(l); setMessage(undefined); }}>
                      <CardBody className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{l.itemName}</p>
                          <p className="text-xs text-ink-subtle">{l.sku}{l.hasSerial ? ' · n° de série requis' : ''}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold num">{l.quantityReceived} / {l.quantityOrdered}</p>
                          {done ? <Badge tone="success">reçu</Badge> : <Badge tone="neutral">à recevoir</Badge>}
                        </div>
                      </CardBody>
                    </button>
                  </Card>
                );
              })}
            </div>

            {rec.lines.length > 0 && (
              <Card>
                <CardHeader title="Saisies de cette réception" />
                <CardBody className="space-y-1 text-sm">
                  {rec.lines.map((l) => (
                    <p key={l.id}>{l.quantityReceived} × {l.itemName} — <Badge tone={l.condition === 'ok' ? 'success' : 'warning'}>{CONDITION_LABEL[l.condition]}</Badge>
                      {l.serialNumbers && l.serialNumbers.length > 0 && <span className="text-xs text-ink-subtle"> · {l.serialNumbers.join(', ')}</span>}</p>
                  ))}
                </CardBody>
              </Card>
            )}

            {rec.status === 'en_cours' ? (
              <Button block size="lg" icon={<Check size={16} />} disabled={busy || pending.length > 0}
                onClick={() => run(() => receptionApi.complete(id), 'Réception clôturée.')}>
                {pending.length > 0 ? `${pending.length} ligne(s) restant à recevoir` : 'Clôturer la réception'}
              </Button>
            ) : <Notice tone="success">Réception {rec.status === 'valide' ? 'clôturée' : rec.status}.</Notice>}
          </div>
        ) : <></>}
      </ModuleLPageState>
    </>
  );
}

function LineForm({ line, busy, onCancel, onSave }: {
  line: PurchaseOrderLine; busy: boolean; onCancel: () => void;
  onSave: (body: { qty_received: number; condition: Condition; serial_numbers?: string[]; lot_number?: string; expiry_date?: string; damage_photo?: string; damage_note?: string }) => void;
}) {
  const remaining = line.quantityOrdered - line.quantityReceived;
  const fileRef = useRef<HTMLInputElement>(null);
  const [qty, setQty] = useState(String(remaining));
  const [condition, setCondition] = useState<Condition>('ok');
  const [serials, setSerials] = useState('');
  const [lot, setLot] = useState('');
  const [expiry, setExpiry] = useState('');
  const [photo, setPhoto] = useState<string>();
  const [note, setNote] = useState('');

  const serialList = serials.split(/[\s,;]+/).map((s) => s.trim().toUpperCase()).filter(Boolean);
  const n = Number(qty);
  const serialOk = !line.hasSerial || condition !== 'ok' || serialList.length === n;
  const valid = n >= 1 && n <= remaining && serialOk && (condition === 'ok' || note.trim().length > 0);
  const pickPhoto = async (e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; if (f) setPhoto(await photoToDataUrl(f)); };

  return (
    <Card className="border-action/40">
      <CardHeader title={line.itemName} subtitle={`Reste à recevoir : ${remaining}`} />
      <CardBody className="space-y-3">
        <input className="input text-center text-2xl font-semibold num" inputMode="numeric" value={qty}
          onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))} aria-label="Quantité reçue" />
        {n > remaining && <p className="text-xs text-danger">Supérieur au reste attendu ({remaining}).</p>}
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(CONDITION_LABEL) as Condition[]).map((c) => (
            <button key={c} type="button" onClick={() => setCondition(c)}
              className={cn('rounded-lg border px-2 py-2 text-sm', condition === c ? (c === 'ok' ? 'border-success bg-success-soft' : 'border-danger bg-danger-soft') : 'border-line')}>
              {CONDITION_LABEL[c]}
            </button>
          ))}
        </div>
        {line.hasSerial && condition === 'ok' && (
          <div>
            <textarea className="input min-h-20 font-mono" value={serials} onChange={(e) => setSerials(e.target.value)}
              placeholder="Scanner les numéros de série (un par ligne)" aria-label="Numéros de série" />
            <p className={cn('text-xs', serialOk ? 'text-ink-subtle' : 'text-danger')}>{serialList.length} / {n || 0} numéro(s) scanné(s)</p>
          </div>
        )}
        {(line.hasLots || line.trackExpiry) && condition === 'ok' && (
          <div className="grid grid-cols-2 gap-2">
            {line.hasLots && <input className="input" value={lot} onChange={(e) => setLot(e.target.value)} placeholder="N° de lot" />}
            {line.trackExpiry && <input className="input" type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} aria-label="Date de péremption" />}
          </div>
        )}
        {condition !== 'ok' && (
          <div className="space-y-2">
            <textarea className="input min-h-16" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="Décrivez l’avarie (obligatoire)" />
            <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={pickPhoto} />
            {photo ? <img src={photo} alt="Avarie" className="h-28 w-full rounded-lg object-cover" onClick={() => fileRef.current?.click()} />
              : <Button variant="secondary" block icon={<Camera size={16} />} onClick={() => fileRef.current?.click()}>Photographier l’avarie</Button>}
          </div>
        )}
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={onCancel}>Annuler</Button>
          <Button className="flex-1" disabled={busy || !valid} onClick={() => onSave({
            qty_received: n, condition,
            serial_numbers: line.hasSerial && condition === 'ok' ? serialList : undefined,
            lot_number: lot || undefined, expiry_date: expiry || undefined,
            damage_photo: photo, damage_note: note.trim() || undefined,
          })}>Enregistrer</Button>
        </div>
      </CardBody>
    </Card>
  );
}
