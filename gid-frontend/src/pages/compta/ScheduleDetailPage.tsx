import { useCallback, useState, type FormEvent } from 'react';
import { ArrowLeft, CalendarClock, RefreshCw } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ModuleLPageState } from '@/components/ModuleLPageState';
import { Badge, Button, Card, CardBody, CardHeader, DataTable, Kpi, PageHeader } from '@/components/ui';
import { useApiResource } from '@/hooks/useApiResource';
import { moduleLApi } from '@/lib/api';
import { date, dateTime, fcfa as formatFcfa } from '@/lib/format';
import type { InstallmentFrequency } from '@/types/moduleL';

const statusLabel = { actif: 'Actif', solde: 'Soldé', archive: 'Archivé' } as const;
const statusTone = { actif: 'info', solde: 'success', archive: 'offline' } as const;

export default function ScheduleDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const load = useCallback(async () => {
    const { data: contract } = await moduleLApi.installmentContract(id);
    const { data: score } = await moduleLApi.clientScore(contract.clientId);
    return { contract, score };
  }, [id]);
  const { data, loading, error: loadError, retry } = useApiResource(load);
  const contract = data?.contract;
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ reason: '', installmentCount: '', frequency: '' as InstallmentFrequency | '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submitReschedule = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!contract) return;
    const reason = form.reason.trim();
    const installmentCount = Number(form.installmentCount);
    if (!reason) {
      setError('Le motif du rééchelonnement est obligatoire.');
      return;
    }
    if (!Number.isInteger(installmentCount) || installmentCount < 2 || installmentCount > 24 || contract.balance <= 0 || !form.frequency) {
      setError('Indiquez de 2 à 24 échéances et vérifiez le solde restant.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const { data: next } = await moduleLApi.rescheduleInstallmentContract(contract.id, {
        reason,
        installmentCount,
        frequency: form.frequency,
      });
      navigate(`/compta/echeanciers/${next.id}`, { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Le rééchelonnement a échoué.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        title={contract ? `Échéancier · ${contract.dossier ?? contract.id}` : 'Détail de l’échéancier'}
        subtitle={contract ? `${contract.clientName ?? 'Client'} · ${contract.productName ?? 'Article'}` : undefined}
        breadcrumb={['Comptabilité', 'Encours et échéances']}
        actions={<Link to="/compta/encours-echeances" className="inline-flex h-10 items-center gap-2 rounded-lg border border-line-strong bg-white px-4 text-sm font-medium hover:bg-surface-muted"><ArrowLeft size={15} /> Retour aux encours</Link>}
      />
      <ModuleLPageState loading={loading} error={loadError} onRetry={retry}>
        {contract && data && (
          <>
            {contract.status === 'archive' && <div className="mb-5 rounded-card border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning-ink">Cet échéancier est archivé{contract.supersededById ? <> · nouveau plan : <Link className="font-semibold underline" to={`/compta/echeanciers/${contract.supersededById}`}>{contract.supersededById}</Link></> : ''}{contract.rescheduleReason ? <> · Motif : {contract.rescheduleReason}</> : ''}</div>}
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <Kpi label="Montant initial" value={formatFcfa(contract.totalAmount)} />
              <Kpi label="Montant encaissé" value={formatFcfa(contract.paidAmount)} tone="success" />
              <Kpi label="Solde restant" value={formatFcfa(contract.balance)} tone="warning" />
              <Kpi label="Régularité" value={data.score ? `${data.score.score} / 100` : 'Non calculée'} hint={data.score ? 'Score renvoyé par le serveur' : 'Aucun score enregistré'} />
            </div>

            <Card className="mt-6">
              <CardHeader
                title="Échéances du plan"
                subtitle={`${contract.installmentCount} versements · ${contract.frequency} · Créé le ${contract.createdAt ? date(contract.createdAt) : '—'}`}
                action={<Badge tone={statusTone[contract.status]}>{statusLabel[contract.status]}</Badge>}
              />
              <DataTable rows={contract.installments} rowKey={(row) => String(row.id)} empty="Aucune échéance enregistrée." columns={[
                { key: 'index', header: 'N°', render: (row) => `Échéance ${row.number}` },
                { key: 'date', header: 'Date prévue', render: (row) => date(row.dueDate) },
                { key: 'amount', header: 'Montant attendu', align: 'right', render: (row) => <span className="num">{formatFcfa(row.amount)}</span> },
                { key: 'paid', header: 'Montant payé', align: 'right', render: (row) => <span className="text-success num">{formatFcfa(row.paidAmount)}</span> },
                { key: 'remaining', header: 'Reste dû', align: 'right', render: (row) => <span className="font-medium num">{formatFcfa(row.balance)}</span> },
                { key: 'state', header: 'Statut', render: (row) => {
                  const tone = row.status === 'payee' ? 'success' : row.status === 'partiellement_payee' ? 'info' : row.status === 'en_retard' ? 'warning' : 'neutral';
                  const label = row.status === 'payee' ? 'Payée' : row.status === 'partiellement_payee' ? 'Partielle' : row.status === 'en_retard' ? 'En retard' : 'À venir';
                  return <Badge tone={tone}>{label}</Badge>;
                } },
              ]} />
            </Card>

            <Card className="mt-6">
              <CardHeader title="Historique des paiements" subtitle="Versements enregistrés par la comptabilité, du plus récent au plus ancien." />
              <DataTable rows={contract.payments ?? []} rowKey={(row) => String(row.id)} empty="Aucun paiement n’a encore été enregistré." columns={[
                { key: 'paidAt', header: 'Date et heure', render: (row) => <span className="num">{dateTime(row.paidAt)}</span> },
                { key: 'amount', header: 'Montant', align: 'right', render: (row) => <span className="font-semibold num">{formatFcfa(row.amount)}</span> },
                { key: 'author', header: 'Enregistré par', render: (row) => row.createdByName ?? `Utilisateur #${row.createdById}` },
              ]} />
            </Card>

            {contract.rescheduledFromId && <p className="mt-3 text-xs text-ink-subtle">Rééchelonné depuis {contract.rescheduledFromId} · Motif : {contract.rescheduleReason}</p>}

            <Card className="mt-6">
              <CardHeader title="Gestion du plan" subtitle="Le rééchelonnement archive l’échéancier actuel et crée un nouveau plan pour le solde restant." />
              <CardBody className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3"><CalendarClock size={20} className="text-action" /><p className="text-sm text-ink-muted">Le serveur conserve le motif et l’historique de l’ancien échéancier.</p></div>
                <Button icon={<RefreshCw size={15} />} disabled={contract.status !== 'actif' || contract.balance <= 0} onClick={() => {
                  setForm({ reason: '', installmentCount: String(contract.installmentCount), frequency: contract.frequency });
                  setError('');
                  setDialogOpen(true);
                }}>Rééchelonner</Button>
              </CardBody>
            </Card>
          </>
        )}
      </ModuleLPageState>

      {dialogOpen && contract && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-brand/40 p-4">
          <Card className="my-auto w-full max-w-lg" role="dialog" aria-modal="true" aria-labelledby="reschedule-title">
            <CardHeader title={<span id="reschedule-title">Rééchelonner le solde</span>} subtitle={`Nouveau solde à répartir : ${formatFcfa(contract.balance)}`} />
            <CardBody>
              <form className="space-y-4" onSubmit={submitReschedule}>
                <label><span className="label">Motif du rééchelonnement <span className="text-danger">*</span></span><textarea className="input min-h-24 py-2" required value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} placeholder="Décrivez la raison et la décision convenue…" /></label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label><span className="label">Nombre d’échéances</span><input className="input" type="number" min="2" max="24" required value={form.installmentCount} onChange={(event) => setForm({ ...form, installmentCount: event.target.value })} /></label>
                  <label><span className="label">Fréquence</span><select className="input" required value={form.frequency} onChange={(event) => setForm({ ...form, frequency: event.target.value as InstallmentFrequency })}><option value="hebdomadaire">Hebdomadaire</option><option value="bimensuelle">Toutes les 2 semaines</option><option value="mensuelle">Mensuelle</option></select></label>
                </div>
                {error && <p role="alert" className="text-sm text-danger">{error}</p>}
                <p className="rounded-lg bg-surface-muted p-3 text-xs text-ink-muted">Après validation, l’ancien échéancier sera archivé avec ce motif.</p>
                <div className="flex justify-end gap-2"><Button type="button" variant="secondary" disabled={saving} onClick={() => setDialogOpen(false)}>Annuler</Button><Button type="submit" disabled={saving}>{saving ? 'Enregistrement…' : 'Archiver et créer le nouvel échéancier'}</Button></div>
              </form>
            </CardBody>
          </Card>
        </div>
      )}
    </>
  );
}
