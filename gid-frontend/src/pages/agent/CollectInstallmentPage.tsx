import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { DemoReceipt, LoadState, useLoad } from '@/components/echeances/shared';
import { Button, Card, Field, Input, Notice, PageHeader } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { balance, collectCash, fetchClients, pendingOf, previewImputation, type Payment } from '@/data/services/echeanceService';
import { date, fcfa } from '@/lib/format';

/** Écran 70 — Encaissement en espèces d'une échéance par l'agent. */
export default function CollectInstallmentPage() {
  const { country, online } = useApp();
  const [params, setParams] = useSearchParams();
  const { data, error, reload } = useLoad(() => fetchClients(country), country);
  const [query, setQuery] = useState('');
  const [typed, setTyped] = useState('');
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [done, setDone] = useState<Payment>();

  const reset = () => { setDone(undefined); setTyped(''); setPreview(false); setFailure(undefined); setParams({}); };
  if (done) return (
    <DemoReceipt payment={done}>
      <div className="grid grid-cols-2 gap-3"><Link to="/agent/retards"><Button block variant="secondary">Mes retards</Button></Link><Button block onClick={reset}>Autre client</Button></div>
    </DemoReceipt>
  );
  if (!data) return <LoadState error={error} retry={reload} />;

  const client = data.find((c) => c.id === params.get('client'));
  if (!client) {
    const q = query.trim().toLowerCase();
    const found = data.filter((c) => `${c.name} ${c.phone} ${c.district}`.toLowerCase().includes(q));
    return (
      <div className="mx-auto max-w-md space-y-3">
        <PageHeader title="Encaisser une échéance" />
        <div className="relative"><Search size={16} className="absolute left-3 top-3.5 text-ink-subtle" /><Input className="pl-9" aria-label="Rechercher un client" placeholder="Nom, téléphone ou quartier" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        {found.length === 0 && <Card className="p-6 text-center text-ink-subtle">Aucun client trouvé.</Card>}
        {found.map((c) => (
          <button key={c.id} type="button" className="block w-full text-left" onClick={() => setParams({ client: c.id })}>
            <Card className="p-4"><p className="font-semibold">{c.name}</p><p className="text-xs text-ink-subtle">{c.district} · {c.article}</p><p className="mt-1 num">Dû : {fcfa(balance(c).due)}</p></Card>
          </button>
        ))}
      </div>
    );
  }

  const { due, next, total } = balance(client);
  const pending = pendingOf(client.id);
  const amount = Number(typed);
  const valid = amount > 0 && amount <= total;
  const confirm = async () => {
    setBusy(true); setFailure(undefined);
    try { setDone(await collectCash(client, amount, online)); }
    catch (e) { setFailure((e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <PageHeader title={client.name} subtitle={`${client.article} · ${client.district}`} actions={<Button variant="ghost" onClick={reset}>Changer</Button>} />
      <Card className="border-brand !bg-brand p-5 text-white">
        <p className="text-white/70">Montant dû à ce jour</p>
        <p className="text-3xl font-semibold num">{fcfa(due)}</p>
        {next && <p className="mt-1 text-xs text-white/70">{next.label} du {date(next.dueDate)} · reste du plan {fcfa(total)}</p>}
      </Card>
      {pending > 0 && <Notice tone="warning">{fcfa(pending)} déjà encaissés, en attente de validation (déduits).</Notice>}
      {failure && <Notice tone="danger">{failure}</Notice>}
      <Field label="Montant reçu en espèces (FCFA)" error={typed && !valid ? `Saisissez un montant entre 1 et ${fcfa(total)}.` : undefined}>
        <Input inputMode="numeric" className="h-14 text-lg font-semibold num" value={typed} disabled={busy}
          onChange={(e) => { setTyped(e.target.value.replace(/\D/g, '')); setPreview(false); }} />
      </Field>
      {preview && (
        <Card className="divide-y divide-line">
          <p className="px-4 py-3 font-semibold">Aperçu de l'imputation</p>
          {previewImputation(client, amount).map((l) => (
            <div key={l.id} className="flex justify-between gap-3 px-4 py-3">
              <div><p>{l.label}</p><p className="text-xs text-ink-subtle">{date(l.dueDate)}</p></div>
              <div className="text-right num"><p className="font-semibold">{fcfa(l.applied)}</p><p className="text-xs text-ink-subtle">reste {fcfa(l.rest)}</p></div>
            </div>
          ))}
        </Card>
      )}
      {preview
        ? <Button block size="lg" disabled={busy} onClick={confirm}>{busy ? 'Enregistrement…' : `Confirmer ${fcfa(amount)}`}</Button>
        : <Button block size="lg" disabled={!valid} onClick={() => setPreview(true)}>Voir l'imputation</Button>}
    </div>
  );
}
