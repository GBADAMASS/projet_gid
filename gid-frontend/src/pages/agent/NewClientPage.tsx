import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Lock, XCircle } from 'lucide-react';
import { Button, Card, CardBody, CardHeader, Field, Input, Notice, PageHeader, PhoneInput, Select, Stat } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { CLIENTS, countryOf } from '@/data/store';
import { agencyById } from '@/data/selectors';
import { ApiError, api } from '@/lib/api';
import { date as fmtDate, time as fmtTime } from '@/lib/format';
import type { Client } from '@/types/domain';

/**
 * Écran 20 — Nouveau client + détection de doublon (sections C, D).
 * Source : AZO agent_02_nouveauclient_doublon (logique) + Onboarding agent_02 (mise en page). Doublons ALY 4 / mobile_2 écartés.
 */
export default function NewClientPage() {
  const { user, country, online, refresh } = useApp();
  const c = countryOf(country);
  const [phone, setPhone] = useState('');
  const [f, setF] = useState({ lastName: '', firstName: '', phone2: '', district: '', idType: 'cni', idNumber: '' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => new Date().toISOString());
  const nav = useNavigate();
  const norm = (s: string) => s.replace(/\D/g, '').slice(-8);
  const duplicate = useMemo(() => (norm(phone).length === 8 ? CLIENTS.find((x) => x.country === country && norm(x.phone) === norm(phone)) : undefined), [phone, country]);

  const submit = async () => {
    setError(undefined);
    if (!f.lastName || !f.firstName || norm(phone).length !== 8 || !f.district) return setError('Renseignez le nom, le prénom, un téléphone à 8 chiffres et le quartier.');
    setBusy(true);
    try {
      const created = await api<{ data: Client }>('/clients', { body: {
        fullName: `${f.firstName} ${f.lastName}`.trim(), phone: `${c.dialCode}${norm(phone)}`,
        phone2: f.phone2 ? `${c.dialCode}${norm(f.phone2)}` : null, district: f.district, idType: f.idType, idNumber: f.idNumber || null,
      } });
      await refresh();
      nav(`/agent/vente/article?client=${created.data.id}`);
    } catch (e) {
      setError(e instanceof ApiError ? (e.field('phone') ?? e.message) : 'Erreur inattendue');
    } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Nouveau client" subtitle="Le dossier est créé sur le serveur ; les doublons sont détectés par pays." breadcrumb={['Mes clients', 'Nouveau']} />
      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <Card>
          <CardBody className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom" required><Input placeholder="Mensah" value={f.lastName} onChange={set('lastName')} /></Field>
            <Field label="Prénom(s)" required><Input placeholder="Kofi" value={f.firstName} onChange={set('firstName')} /></Field>
            <Field label="Téléphone principal" required className="sm:col-span-2" hint="Les numéros déjà enregistrés sont détectés automatiquement.">
              <PhoneInput dialCode={c.dialCode} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="90 12 34 56" />
            </Field>
            {duplicate && (
              <Notice tone="warning" icon={<AlertTriangle size={18} />} className="sm:col-span-2"
                title={`Ce numéro existe déjà : ${duplicate.fullName} (${duplicate.dossier})`}>
                <p>Pour un nouvel article, ajoutez un achat au dossier existant plutôt que de créer un doublon.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link to={`/agent/vente/article?client=${duplicate.id}`}><Button size="sm">Ajouter un achat à ce client</Button></Link>
                  <Link to={`/agent/clients/${duplicate.id}`}><Button size="sm" variant="secondary">Ouvrir le dossier</Button></Link>
                </div>
              </Notice>
            )}
            <Field label="Téléphone secondaire"><PhoneInput dialCode={c.dialCode} placeholder="Facultatif" value={f.phone2} onChange={set('phone2')} /></Field>
            <Field label="Quartier / repère" required><Input placeholder="Bè-Kpota, près du marché" value={f.district} onChange={set('district')} /></Field>
            <Field label="Type de pièce d'identité"><Select value={f.idType} onChange={set('idType')}><option value="cni">Carte d'identité</option><option value="passeport">Passeport</option><option value="electeur">Carte d'électeur</option></Select></Field>
            <Field label="N° de pièce"><Input placeholder="Facultatif" value={f.idNumber} onChange={set('idNumber')} /></Field>
          </CardBody>
        </Card>
        <div className="space-y-4">
          <Card>
            <CardHeader title={<span className="flex items-center gap-2"><Lock size={14} className="text-ink-subtle" />Enregistré automatiquement</span>} />
            <CardBody className="grid grid-cols-2 gap-4">
              <Stat label="Date" value={fmtDate(now)} /><Stat label="Heure" value={fmtTime(now)} />
              <Stat label="Pays" value={c.name} /><Stat label="Agence" value={agencyById(user.agencyId ?? '')?.name ?? '—'} />
              <Stat label="Agent" value={user.fullName} className="col-span-2" />
            </CardBody>
          </Card>
          {error && <Notice tone="danger" icon={<XCircle size={16} />}>{error}</Notice>}
          {!online && <Notice tone="warning">Hors ligne : la création d'un dossier nécessite le réseau (le contrôle des doublons se fait sur le serveur).</Notice>}
          <Button size="lg" block disabled={!!duplicate || busy || !online} onClick={submit}>{busy ? 'Création…' : "Créer le dossier et choisir l'article"}</Button>
        </div>
      </div>
    </>
  );
}
