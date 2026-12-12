import { useMemo, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { Button, Card, Field, Modal, ModalFooter, PageHeader, Select } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { num } from '@/lib/format';
import { supervisionApi } from '@/lib/supervision-api';
import { agentById, agentsInScope, prospectsIn, refreshFieldData, useFieldData, zonesInScope } from './fieldData';
import type { Zone } from '@/types/supervision';

const ZONE_HEX: Record<string, string> = {
  action: '#2563EB', primary: '#1B365D', success: '#0F8442', warning: '#9F6707', danger: '#DC2626',
};

/** Écran 63 — Zones de prospection (maquette Stitch). */
export default function ProspectionZonesPage() {
  const { scope } = useApp();
  const data = useFieldData();
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Zone | null>(null);
  const [name, setName] = useState('');
  const [agentId, setAgentId] = useState('');
  const [color, setColor] = useState('action');
  const [districts, setDistricts] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const zones = useMemo(() => zonesInScope(scope), [scope, data]);
  const prospects = useMemo(() => prospectsIn(scope), [scope, data]);
  const agents = agentsInScope(scope);

  const districtList = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);
  const prospectCount = (z: Zone) =>
    prospects.filter((p) => p.zoneId === z.id || (p.zoneId == null && z.agentId != null && p.agentId === z.agentId)).length;

  const openCreate = () => {
    setEditing(null); setName(''); setAgentId(agents[0]?.id ?? ''); setColor('action'); setDistricts(''); setError(''); setModal(true);
  };
  const openEdit = (z: Zone) => {
    setEditing(z); setName(z.name); setAgentId(z.agentId ?? ''); setColor(z.color);
    setDistricts((z.districts ?? []).join(', ')); setError(''); setModal(true);
  };

  const save = async () => {
    if (!name.trim()) { setError('Le nom de la zone est obligatoire.'); return; }
    setSaving(true); setError('');
    try {
      const body = {
        name: name.trim(), commercialId: agentId ? Number(agentId) : null,
        districts: districtList(districts),
        ...(editing ? {} : { color }),
      };
      if (editing) await supervisionApi.updateZone(editing.id, body);
      else await supervisionApi.createZone(body);
      setModal(false);
      refreshFieldData();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Erreur lors de l’enregistrement.');
    } finally { setSaving(false); }
  };

  // Répartition SVG : zones disposées en grille 2×3 dans le viewBox 700×500
  const cell = (i: number) => ({
    x: 30 + (i % 3) * 225, y: 30 + Math.floor(i / 3) * 225, w: 205, h: 195,
  });

  return (
    <>
      <PageHeader
        title="Zones de prospection"
        subtitle="Découpage des quartiers par commercial pour éviter les doublons de prospection"
        actions={<Button icon={<Plus size={16} />} onClick={openCreate}>Créer une zone</Button>}
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Carte des secteurs */}
        <Card className="overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between border-b border-line px-6 py-4">
            <h2 className="text-base font-semibold text-ink">Secteurs dessinés</h2>
            <span className="text-xs text-ink-subtle num">{zones.length} zones actives</span>
          </div>
          <div className="bg-surface-muted">
            <svg viewBox="0 0 700 500" className="block h-auto w-full" role="img" aria-label="Carte des zones de prospection">
              <rect width="700" height="500" fill="#F1F5F9" />
              <path d="M20 150 L680 140" stroke="#fff" strokeWidth="8" />
              <path d="M20 320 L680 310" stroke="#fff" strokeWidth="8" />
              <path d="M240 15 L220 485" stroke="#fff" strokeWidth="8" />
              <path d="M460 15 L475 485" stroke="#fff" strokeWidth="8" />
              {zones.slice(0, 6).map((z, i) => {
                const r = cell(i);
                const hex = ZONE_HEX[z.color] ?? '#2563EB';
                const count = prospectCount(z);
                const agent = z.agentId ? agentById(z.agentId)?.fullName : null;
                return (
                  <g key={z.id}>
                    <rect x={r.x} y={r.y} width={r.w} height={r.h} rx="10"
                      fill={hex} fillOpacity="0.16" stroke={hex} strokeWidth="2" />
                    <text x={r.x + r.w / 2} y={r.y + 55} textAnchor="middle" fill={hex} fontSize="13" fontWeight="700">{z.name}</text>
                    <text x={r.x + r.w / 2} y={r.y + 78} textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="600">
                      {agent ?? 'Non assignée'} · {num(count)} prosp.
                    </text>
                  </g>
                );
              })}
              {zones.length === 0 && (
                <text x="350" y="250" textAnchor="middle" fill="#64748B" fontSize="14">Aucune zone définie — créez la première zone.</text>
              )}
            </svg>
          </div>
        </Card>

        {/* Liste des zones */}
        <section className="flex flex-col gap-3 lg:col-span-5">
          {zones.map((z) => {
            const hex = ZONE_HEX[z.color] ?? '#2563EB';
            const agent = z.agentId ? agentById(z.agentId)?.fullName : null;
            const count = prospectCount(z);
            return (
              <Card key={z.id} className="flex flex-col gap-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: hex }} />
                    <div>
                      <h3 className="text-base font-semibold text-ink">{z.name}</h3>
                      <p className="text-sm text-ink-muted">Commercial : {agent ?? '—'}</p>
                    </div>
                  </div>
                  <button onClick={() => openEdit(z)}
                    className="flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-action hover:bg-action-soft">
                    <Pencil size={13} /> Modifier
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3 border-t border-line pt-3">
                  <div>
                    <span className="block text-xs text-ink-subtle">Prospects recensés</span>
                    <span className="text-base font-semibold text-ink num">{num(count)}</span>
                  </div>
                  <div>
                    <span className="block text-xs text-ink-subtle">Taux de couverture</span>
                    <span className={cn('text-base font-semibold num', z.coverage == null ? 'text-ink-subtle' : z.coverage >= 75 ? 'text-success' : z.coverage >= 50 ? 'text-warning' : 'text-danger')}>{z.coverage == null ? '—' : `${z.coverage} %`}</span>
                  </div>
                </div>
              </Card>
            );
          })}
          {zones.length === 0 && <p className="py-10 text-center text-sm text-ink-subtle">Aucune zone pour ce périmètre.</p>}
        </section>
      </div>

      {/* Modal création / modification */}
      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Modifier la zone' : 'Créer une zone de prospection'}>
        <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <Field label="Nom de la zone / quartiers" required>
            <input type="text" required className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. : Bè-Est & Akodésséwa" />
          </Field>
          <Field label="Commercial affecté">
            <Select value={agentId} onChange={(e) => setAgentId(e.target.value)}>
              <option value="">— Non assigné —</option>
              {agents.map((a) => <option key={a.id} value={a.id}>{a.fullName}</option>)}
            </Select>
          </Field>
          <Field label="Quartiers couverts" hint="Séparés par des virgules — sert au taux de couverture.">
            <input type="text" className="input" value={districts} onChange={(e) => setDistricts(e.target.value)} placeholder="Ex. : Bè, Akodésséwa, Bè-Hédzé" />
          </Field>
          {!editing && (
            <Field label="Couleur de la zone">
              <div className="flex gap-2">
                {Object.entries(ZONE_HEX).map(([k, hex]) => (
                  <button key={k} type="button" onClick={() => setColor(k)}
                    className={cn('h-8 w-8 rounded-full border-2', color === k ? 'border-ink' : 'border-transparent')}
                    style={{ backgroundColor: hex }} aria-label={k} />
                ))}
              </div>
            </Field>
          )}
          {error && <p className="text-sm text-danger">{error}</p>}
          <ModalFooter>
            <Button type="button" variant="secondary" onClick={() => setModal(false)}>Annuler</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer la zone'}</Button>
          </ModalFooter>
        </form>
      </Modal>
    </>
  );
}
