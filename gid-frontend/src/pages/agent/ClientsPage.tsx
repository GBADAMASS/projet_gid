import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Plus, Search } from 'lucide-react';
import { Avatar, Badge, Button, PageHeader, Segmented } from '@/components/ui';
import { productById } from '@/data/store';
import { remaining } from '@/data/selectors';
import { fcfa } from '@/lib/format';
import type { Client } from '@/types/domain';
import { useAgentData } from './_agent';

export const VISIT_BADGE: Record<Client['visitStatus'], { tone: 'warning' | 'success' | 'danger'; label: string }> = {
  a_visiter: { tone: 'warning', label: 'À visiter' }, visite: { tone: 'success', label: 'Visité' }, non_visite: { tone: 'danger', label: 'Non visité' },
};

/** Écran 18 — Mes clients (affectés à l'agent). Source : Onboarding agent_01 + AZO agent_01 (fusionnés). */
export default function ClientsPage() {
  const { clients } = useAgentData();
  const [q, setQ] = useState('');
  const [f, setF] = useState<'all' | Client['visitStatus']>('all');
  const rows = clients.filter((c) => (f === 'all' || c.visitStatus === f) && (c.fullName + c.phone).toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <PageHeader title="Mes clients" subtitle={`${clients.length} clients affectés`}
        actions={<Link to="/agent/clients/nouveau"><Button icon={<Plus size={16} />}>Nouveau client</Button></Link>} />
      <div className="relative mb-3">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" />
        <input className="input pl-9" placeholder="Nom ou téléphone" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Segmented className="mb-4" value={f} onChange={setF} options={[
        { value: 'all', label: 'Tous', count: clients.length }, { value: 'a_visiter', label: 'À visiter' },
        { value: 'visite', label: 'Visités' }, { value: 'non_visite', label: 'Non visités' }]} />
      <div className="space-y-2">
        {rows.map((c) => (
          <Link key={c.id} to={`/agent/clients/${c.id}`} className="flex items-center gap-3 rounded-card border border-line bg-white p-4 hover:border-line-strong">
            <Avatar name={c.fullName} />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{c.fullName}</p>
              <p className="text-xs text-ink-subtle num">{c.phone} · {c.dossier}</p>
              <p className="mt-0.5 truncate text-xs text-ink-muted">{c.purchases.map((p) => productById(p.productId).name).join(', ')}</p>
            </div>
            <div className="hidden text-right sm:block">
              <p className="text-xs text-ink-subtle">Solde</p>
              <p className="text-sm font-semibold num">{fcfa(c.purchases.reduce((s, p) => s + remaining(p), 0))}</p>
            </div>
            <Badge tone={VISIT_BADGE[c.visitStatus].tone}>{VISIT_BADGE[c.visitStatus].label}</Badge>
            <ChevronRight size={16} className="text-ink-subtle" />
          </Link>
        ))}
      </div>
    </>
  );
}
