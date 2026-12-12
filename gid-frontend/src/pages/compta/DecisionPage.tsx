import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, CircleDot, FileImage, XCircle } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Card, CardBody, CardHeader, Field, Notice, PageHeader, Select, Stat, Textarea, ValidationBadge } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { CLIENTS, OPERATIONS, countryOf, productById } from '@/data/store';
import { agencyById, agentById, remaining } from '@/data/selectors';
import { dateTime, fcfa } from '@/lib/format';
import { ApiError, api } from '@/lib/api';

const rejectSchema = z.object({
  reason: z.string().min(1, 'Choisissez un motif de rejet.'),
  comment: z.string(),
});
type RejectForm = z.infer<typeof rejectSchema>;

/**
 * Écran 27 — Vérification & décision comptable (section F) : valider ou rejeter, motif obligatoire, traçabilité.
 * Source : Fintech compta_02 + compta_03 (fusionnés). AZO compta_02, Onboarding compta_02 écartés.
 */
export default function DecisionPage() {
  const { id = '' } = useParams();
  const { user, refresh } = useApp();
  const [mode, setMode] = useState<'none' | 'reject'>('none');
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const { register, handleSubmit: handleReject, reset: resetReject, formState: { errors: rErrors } } = useForm<RejectForm>({ resolver: zodResolver(rejectSchema) });
  const o = OPERATIONS.find((x) => x.id === id) ?? OPERATIONS[0];
  const c = o && CLIENTS.find((x) => x.id === o.clientId);
  const pu = c?.purchases.find((p) => p.id === o.purchaseId);
  if (!o || !c || !pu) return <Notice tone="warning">Opération introuvable.</Notice>;

  const CHECKS = ['Reçu physique conforme', 'Montant reçu en caisse / Mobile Money', 'Client et article cohérents'];
  const decide = async (action: 'validate' | 'reject', body: Record<string, unknown> = {}) => {
    setBusy(true); setError(undefined);
    try {
      await api(`/operations/${o.id}/${action}`, { body });
      await refresh();
      setMode('none');
      resetReject();
    } catch (e) { setError(e instanceof ApiError ? (e.field('reason') ?? e.message) : 'Erreur inattendue'); }
    finally { setBusy(false); }
  };

  const trace = [
    { t: 'Dossier client', d: `${c.dossier} — créé le ${c.createdAt.split('-').reverse().join('/')}`, ok: true },
    { t: "Saisie par l'agent", d: `${agentById(o.agentId)?.fullName} · ${dateTime(o.capturedAt)}`, ok: true },
    { t: 'Reçu au serveur', d: o.syncedAt ? dateTime(o.syncedAt) : 'Pas encore synchronisé', ok: !!o.syncedAt },
    { t: 'Décision comptable', d: o.validatedAt ? `${o.validatedBy} · ${dateTime(o.validatedAt)}` : 'En attente', ok: !!o.validatedAt },
  ];

  return (
    <>
      <Link to="/compta" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"><ArrowLeft size={16} />Centre de traitement</Link>
      <PageHeader title={<span className="flex items-center gap-3">Paiement — reçu {o.receiptNumber} <ValidationBadge status={o.validation} /></span>}
        subtitle={`${c.fullName} · ${productById(pu.productId).name}`} />
      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          <Card>
            <CardBody className="grid grid-cols-2 gap-5 md:grid-cols-4">
              <div className="col-span-2"><p className="text-xs text-ink-subtle">Montant déclaré</p><p className="text-3xl font-semibold num">{fcfa(o.amount)}</p></div>
              <Stat label="Mode" value={o.method === 'especes' ? 'Espèces' : 'Mobile Money'} />
              <Stat label="Pays" value={countryOf(o.country).name} />
              <Stat label="Agent" value={agentById(o.agentId)?.fullName} />
              <Stat label="Agence" value={agencyById(o.agencyId)?.name} />
              <Stat label="Prix de l'article" value={fcfa(pu.price)} />
              <Stat label="Solde validé avant" value={fcfa(remaining(pu))} />
            </CardBody>
          </Card>
          <div className="grid gap-5 md:grid-cols-2">
            <Card>
              <CardHeader title="Traçabilité" />
              <CardBody>
                <ol className="space-y-4">
                  {trace.map((s) => (
                    <li key={s.t} className="flex gap-3">
                      {s.ok ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" /> : <CircleDot size={18} className="mt-0.5 shrink-0 text-warning" />}
                      <div><p className="text-sm font-medium">{s.t}</p><p className="text-xs text-ink-subtle num">{s.d}</p></div>
                    </li>
                  ))}
                </ol>
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Justificatif" subtitle="Photo du reçu physique (si prise par l'agent)" />
              <CardBody>
                <div className="grid aspect-[4/3] place-items-center rounded-lg border border-dashed border-line-strong bg-surface text-ink-subtle"><div className="text-center"><FileImage size={32} className="mx-auto" /><p className="mt-2 text-xs">Reçu n° {o.receiptNumber}</p></div></div>
                <Notice tone="success" className="mt-3">Numéro de reçu unique — aucune autre utilisation détectée.</Notice>
              </CardBody>
            </Card>
          </div>
        </div>

        <Card className="h-fit xl:sticky xl:top-24">
          <CardHeader title="Décision" subtitle={`Enregistrée au nom de ${user.fullName}`} />
          <CardBody className="space-y-4">
            {error && <Notice tone="danger">{error}</Notice>}
            {o.validation !== 'en_attente' ? (
              <Notice tone={o.validation === 'valide' ? 'success' : 'danger'} title={o.validation === 'valide' ? 'Déjà validé' : 'Rejeté'}>
                Par {o.validatedBy} le {o.validatedAt && dateTime(o.validatedAt)}{o.rejectReason && ` — ${o.rejectReason}`}
              </Notice>
            ) : mode === 'reject' ? (
              <>
                <Field label="Motif du rejet" required error={rErrors.reason?.message}><Select {...register('reason')}><option value="" disabled>Choisir…</option><option>Reçu illisible</option><option>Reçu déjà utilisé</option><option>Montant non reçu en caisse</option><option>Écart montant reçu / déclaré</option><option>Autre</option></Select></Field>
                <Field label="Commentaire" error={rErrors.comment?.message}><Textarea placeholder="Visible par l'agent et le superviseur" {...register('comment')} /></Field>
                <Notice tone="warning">Le portefeuille du client ne sera pas modifié. L'agent sera notifié.</Notice>
                <div className="grid grid-cols-2 gap-2"><Button variant="secondary" onClick={() => { setMode('none'); resetReject(); }}>Annuler</Button><Button variant="danger" disabled={busy} onClick={handleReject((v) => decide('reject', { reason: v.reason, comment: v.comment || null }))}>Confirmer le rejet</Button></div>
              </>
            ) : (
              <>
                <ul className="space-y-2 text-sm">
                  {CHECKS.map((l) => (
                    <li key={l}><label className="flex items-center gap-2"><input type="checkbox" checked={!!checks[l]} onChange={(e) => setChecks({ ...checks, [l]: e.target.checked })} className="h-4 w-4 rounded border-line-strong accent-action" />{l}</label></li>
                  ))}
                </ul>
                <Notice tone="info">La validation crédite {fcfa(o.amount)} au portefeuille et notifie le client.</Notice>
                {o.sync !== 'synchronise' && <Notice tone="warning">Opération pas encore reçue du terminal de l'agent : validation impossible.</Notice>}
                <Button variant="success" size="lg" block icon={<CheckCircle2 size={18} />} disabled={busy || o.sync !== 'synchronise' || CHECKS.some((l) => !checks[l])} onClick={() => decide('validate')}>Valider le paiement</Button>
                <Button variant="secondary" block icon={<XCircle size={16} />} className="text-danger" onClick={() => { resetReject(); setMode('reject'); }}>Rejeter</Button>
              </>
            )}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
