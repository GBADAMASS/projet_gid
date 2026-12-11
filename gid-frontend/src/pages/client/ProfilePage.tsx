import { Link } from 'react-router-dom';
import { ChevronRight, Globe2, KeyRound, LogOut, Phone, ShieldCheck } from 'lucide-react';
import { Avatar, Card, Flag, PageHeader } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { useCurrentClient } from '@/data/hooks';
import { countryOf } from '@/data/store';
import { agencyById, agentById } from '@/data/selectors';

/** Écran 16 — Profil client (pays, sécurité, agent référent). Nouveau, complète le parcours mobile. */
export default function ProfilePage() {
  const { country, logout } = useApp();
  const { client } = useCurrentClient();
  const items = [
    { icon: Phone, label: 'Téléphone', value: client.phone },
    { icon: Globe2, label: 'Pays', value: <span className="flex items-center gap-1.5"><Flag code={country} className="h-3 w-[18px]" />{countryOf(country).name}</span>, to: '/pays' },
    { icon: ShieldCheck, label: 'Agent référent', value: `${agentById(client.agentId)?.fullName} · ${agencyById(client.agencyId)?.name}` },
    { icon: KeyRound, label: 'Changer mon mot de passe', value: '', to: '/mot-de-passe-oublie' },
  ];
  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title="Mon profil" />
      <Card className="flex items-center gap-4 p-5"><Avatar name={client.fullName} size="lg" />
        <div><p className="font-semibold">{client.fullName}</p><p className="text-sm text-ink-subtle">Dossier {client.dossier}</p></div></Card>
      <Card className="mt-4 divide-y divide-line">
        {items.map(({ icon: I, label, value, to }) => {
          const inner = <><I size={18} className="text-ink-subtle" /><span className="flex-1 text-sm">{label}</span><span className="text-sm text-ink-muted num">{value}</span>{to && <ChevronRight size={16} className="text-ink-subtle" />}</>;
          return to ? <Link key={label} to={to} className="flex items-center gap-3 px-5 py-4 hover:bg-surface">{inner}</Link>
            : <div key={label} className="flex items-center gap-3 px-5 py-4">{inner}</div>;
        })}
      </Card>
      <Link to="/connexion" onClick={() => logout()} className="mt-4 flex items-center justify-center gap-2 rounded-card border border-line bg-white py-3 text-sm font-medium text-danger"><LogOut size={16} />Se déconnecter</Link>
    </div>
  );
}
