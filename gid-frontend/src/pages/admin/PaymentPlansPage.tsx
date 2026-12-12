import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { ArrowDownUp, Pencil, Plus, Search } from 'lucide-react';
import { ModuleLPageState } from '@/components/ModuleLPageState';
import { Badge, Button, Card, CardBody, CardHeader, DataTable, Kpi, Notice, PageHeader } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { useApiResource } from '@/hooks/useApiResource';
import { moduleLApi } from '@/lib/api';
import { date } from '@/lib/format';
import type { CountryCode } from '@/types/domain';
import type { InstallmentFrequency, PaymentPlanConfig } from '@/types/moduleL';

type PlanStateFilter = 'tous' | 'actifs' | 'inactifs';
type CountryFilter = 'ALL' | CountryCode;
type SortKey = 'name' | 'contractsCount' | 'installmentCount' | 'feePercent' | 'createdAt';

interface PlanForm {
  name: string;
  countryCode: CountryCode;
  installmentCount: string;
  feePercent: string;
  frequency: InstallmentFrequency;
}

const blankForm: PlanForm = { name: '', countryCode: 'TG', installmentCount: '6', feePercent: '0', frequency: 'mensuelle' };
const frequencyLabels: Record<InstallmentFrequency, string> = {
  hebdomadaire: 'Hebdomadaire',
  bimensuelle: 'Toutes les 2 semaines',
  mensuelle: 'Mensuelle',
};

export default function PaymentPlansPage() {
  const { scope } = useApp();
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState<PlanStateFilter>('tous');
  const [country, setCountry] = useState<CountryFilter>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('createdAt');
  const [descending, setDescending] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentPlanConfig>();
  const [form, setForm] = useState<PlanForm>(blankForm);
  const [formError, setFormError] = useState('');
  const [actionError, setActionError] = useState('');
  const [savingId, setSavingId] = useState<string | number>('');
  const load = useCallback(
    () => moduleLApi.paymentPlans({ countryCode: scope === 'ALL' ? undefined : scope }).then((response) => response.data),
    [scope],
  );
  const { data = [], loading, error, retry, reload } = useApiResource(load);

  const rows = useMemo(() => data
    .filter((plan) => stateFilter === 'tous' || (stateFilter === 'actifs' ? plan.isActive : !plan.isActive))
    .filter((plan) => country === 'ALL' || plan.countryCode === country)
    .filter((plan) => !query || plan.name.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => {
      const left = a[sortKey] ?? '';
      const right = b[sortKey] ?? '';
      const comparison = typeof left === 'number' && typeof right === 'number'
        ? left - right
        : String(left).localeCompare(String(right), 'fr');
      return descending ? -comparison : comparison;
    }), [country, data, descending, query, sortKey, stateFilter]);

  const activePlans = data.filter((plan) => plan.isActive);
  const activeContracts = activePlans.reduce((sum, plan) => sum + plan.contractsCount, 0);

  const sortButton = (label: string, key: SortKey) => (
    <button className="inline-flex items-center gap-1.5 hover:text-action" onClick={() => {
      if (sortKey === key) setDescending(!descending);
      else { setSortKey(key); setDescending(false); }
    }}>{label}<ArrowDownUp size={12} aria-hidden="true" /></button>
  );

  const openCreate = () => {
    setEditing(undefined);
    setForm({ ...blankForm, countryCode: scope === 'ALL' ? country === 'ALL' ? 'TG' : country : scope });
    setFormError('');
    setActionError('');
    setDialogOpen(true);
  };

  const openEdit = (plan: PaymentPlanConfig) => {
    setEditing(plan);
    setForm({
      name: plan.name,
      countryCode: plan.countryCode,
      installmentCount: String(plan.installmentCount),
      feePercent: String(plan.feePercent),
      frequency: plan.frequency,
    });
    setFormError('');
    setActionError('');
    setDialogOpen(true);
  };

  const submitPlan = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const installmentCount = Number(form.installmentCount);
    const feePercent = Number(form.feePercent);
    if (!form.name.trim() || !Number.isInteger(installmentCount) || installmentCount < 2 || installmentCount > 24 || !Number.isFinite(feePercent) || feePercent < 0 || feePercent > 10) {
      setFormError('Indiquez un nom, de 2 à 24 échéances et des frais compris entre 0 et 10 %.');
      return;
    }

    setSavingId(editing?.id ?? 'new');
    setFormError('');
    try {
      if (editing) {
        await moduleLApi.updatePaymentPlan(editing.id, {
          name: form.name.trim(),
          installmentCount,
          feePercent,
          frequency: form.frequency,
        });
      } else {
        await moduleLApi.createPaymentPlan({
          name: form.name.trim(),
          installmentCount,
          feePercent,
          frequency: form.frequency,
          countryCode: form.countryCode,
        });
      }
      await reload();
      setDialogOpen(false);
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Le plan n’a pas pu être enregistré.');
    } finally {
      setSavingId('');
    }
  };

  const toggleActive = async (plan: PaymentPlanConfig) => {
    setSavingId(plan.id);
    setActionError('');
    try {
      await moduleLApi.updatePaymentPlan(plan.id, { isActive: !plan.isActive });
      await reload();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Le statut du plan n’a pas pu être modifié.');
    } finally {
      setSavingId('');
    }
  };

  return (
    <>
      <PageHeader
        title="Plans de paiement"
        subtitle="Configuration des conditions de paiement échelonné enregistrées sur le serveur."
        breadcrumb={['Administration', 'Crédit']}
        actions={<Button icon={<Plus size={16} />} onClick={openCreate}>Créer un plan</Button>}
      />
      <ModuleLPageState loading={loading} error={error} onRetry={retry}>
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
            <Kpi label="Plans actifs" value={activePlans.length} />
            <Kpi label="Échéanciers liés" value={activeContracts} tone="brand" />
            <Kpi label="Plans configurés" value={data.length} />
          </div>
          <Card className="mt-6">
            <CardHeader title="Plans enregistrés" subtitle="Les paramètres et le nombre d’échéanciers associés sont fournis par l’API." />
            {actionError && <Notice tone="danger" className="mx-5 mt-4">{actionError}</Notice>}
            <CardBody className="flex flex-wrap gap-3 border-b border-line">
              <label className="relative min-w-56 flex-1">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" />
                <input className="input pl-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher un plan" aria-label="Rechercher un plan" />
              </label>
              <select className="input w-auto min-w-40" value={stateFilter} onChange={(event) => setStateFilter(event.target.value as PlanStateFilter)} aria-label="Filtrer par statut">
                <option value="tous">Tous les statuts</option><option value="actifs">Actifs</option><option value="inactifs">Inactifs</option>
              </select>
              {scope === 'ALL' && <select className="input w-auto min-w-40" value={country} onChange={(event) => setCountry(event.target.value as CountryFilter)} aria-label="Filtrer par pays">
                <option value="ALL">Tous les pays</option><option value="TG">Togo</option><option value="NE">Niger</option><option value="ML">Mali</option>
              </select>}
            </CardBody>
            <DataTable rows={rows} rowKey={(row) => String(row.id)} empty="Aucun plan ne correspond à ces filtres." columns={[
              { key: 'name', header: sortButton('Plan', 'name'), render: (row) => <div><p className="font-medium">{row.name}</p><p className="text-xs text-ink-subtle">{row.countryCode}</p></div> },
              { key: 'installments', header: sortButton('Échéances / fréquence', 'installmentCount'), render: (row) => <div><p>{row.installmentCount} versements</p><p className="text-xs text-ink-subtle">{frequencyLabels[row.frequency]}</p></div> },
              { key: 'fees', header: sortButton('Frais', 'feePercent'), align: 'right', render: (row) => <span className="num">{row.feePercent.toLocaleString('fr-FR')} %</span> },
              { key: 'contracts', header: sortButton('Échéanciers associés', 'contractsCount'), align: 'right', render: (row) => <span className="num">{row.contractsCount}</span> },
              { key: 'created', header: sortButton('Créé le', 'createdAt'), render: (row) => row.createdAt ? date(row.createdAt) : '—' },
              { key: 'status', header: 'Statut', render: (row) => <Badge tone={row.isActive ? 'success' : 'offline'}>{row.isActive ? 'Actif' : 'Inactif'}</Badge> },
              { key: 'actions', header: '', align: 'right', render: (row) => <div className="flex justify-end gap-2"><Button size="sm" variant="secondary" icon={<Pencil size={13} />} disabled={!!savingId} onClick={() => openEdit(row)}>Modifier</Button><Button size="sm" variant={row.isActive ? 'danger' : 'success'} disabled={savingId === row.id} onClick={() => void toggleActive(row)}>{savingId === row.id ? '…' : row.isActive ? 'Désactiver' : 'Activer'}</Button></div> },
            ]} />
          </Card>
        </>
      </ModuleLPageState>

      {dialogOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-brand/40 p-4">
          <Card className="my-auto w-full max-w-2xl" role="dialog" aria-modal="true" aria-labelledby="create-plan-title">
            <CardHeader title={<span id="create-plan-title">{editing ? 'Modifier le plan' : 'Créer un plan de paiement'}</span>} subtitle="Les paramètres validés seront enregistrés par le backend." />
            <CardBody>
              <form className="space-y-4" onSubmit={submitPlan}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="sm:col-span-2"><span className="label">Nom du plan</span><input className="input" required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
                  {!editing && <label><span className="label">Pays</span><select className="input" value={form.countryCode} onChange={(event) => setForm({ ...form, countryCode: event.target.value as CountryCode })}><option value="TG">Togo</option><option value="NE">Niger</option><option value="ML">Mali</option></select></label>}
                  <label><span className="label">Nombre d’échéances (2–24)</span><input className="input" type="number" min="2" max="24" required value={form.installmentCount} onChange={(event) => setForm({ ...form, installmentCount: event.target.value })} /></label>
                  <label><span className="label">Frais (%)</span><input className="input" type="number" min="0" max="10" step="0.01" required value={form.feePercent} onChange={(event) => setForm({ ...form, feePercent: event.target.value })} /></label>
                  <label><span className="label">Fréquence</span><select className="input" value={form.frequency} onChange={(event) => setForm({ ...form, frequency: event.target.value as InstallmentFrequency })}><option value="hebdomadaire">Hebdomadaire</option><option value="bimensuelle">Toutes les 2 semaines</option><option value="mensuelle">Mensuelle</option></select></label>
                </div>
                {formError && <p role="alert" className="text-sm text-danger">{formError}</p>}
                <p className="rounded-lg bg-surface-muted p-3 text-xs text-ink-muted">Le montant des échéances et les frais en FCFA seront calculés par le backend à la création d’un contrat.</p>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="secondary" disabled={!!savingId} onClick={() => setDialogOpen(false)}>Annuler</Button>
                  <Button type="submit" disabled={!!savingId}>{savingId ? 'Enregistrement…' : editing ? 'Enregistrer les modifications' : 'Enregistrer le plan'}</Button>
                </div>
              </form>
            </CardBody>
          </Card>
        </div>
      )}
    </>
  );
}
