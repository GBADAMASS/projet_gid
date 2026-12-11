import { Laptop, ShieldCheck, Smartphone } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, Field, Input, PageHeader } from '@/components/ui';

/** Écran 49 — Sécurité du compte : 2FA, mot de passe, sessions actives (section J). Source : Camara s_curit_du_compte_acc_s_et_audit ; AZO securite_03 écarté. */
export default function AccountSecurityPage() {
  const sessions = [
    { icon: Laptop, d: 'Chrome · Windows — Lomé', s: 'Session actuelle', current: true },
    { icon: Smartphone, d: 'Application GID · Android — Lomé', s: 'Il y a 2 h', current: false },
  ];
  return (
    <>
      <PageHeader title="Sécurité du compte" />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader title="Double authentification" action={<Badge tone="success" icon={<ShieldCheck size={12} />}>Activée</Badge>} />
          <CardBody className="space-y-2 text-sm">
            <p className="text-ink-muted">Un code à 6 chiffres est demandé à chaque connexion au portail.</p>
            <p>Méthode : <b>SMS</b> au +228 •• •• 22 · <Button size="sm" variant="ghost">Modifier</Button></p>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Changer le mot de passe" subtitle="12 caractères minimum, renouvellement tous les 90 jours" />
          <CardBody className="space-y-3">
            <Field label="Mot de passe actuel"><Input type="password" /></Field>
            <Field label="Nouveau mot de passe"><Input type="password" /></Field>
            <Button>Mettre à jour</Button>
          </CardBody>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title="Sessions actives" action={<Button size="sm" variant="secondary" className="text-danger">Tout déconnecter</Button>} />
          <ul className="divide-y divide-line">
            {sessions.map(({ icon: I, d, s, current }) => (
              <li key={d} className="flex items-center gap-3 px-5 py-3">
                <I size={18} className="text-ink-subtle" /><div className="flex-1"><p className="text-sm font-medium">{d}</p><p className="text-xs text-ink-subtle">{s}</p></div>
                {current ? <Badge tone="info">Cet appareil</Badge> : <Button size="sm" variant="ghost" className="text-danger">Déconnecter</Button>}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
