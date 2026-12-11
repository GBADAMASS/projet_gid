import { Button, Card, CardBody, CardHeader, Field, Flag, Input, PageHeader, Select } from '@/components/ui';
import { COUNTRIES } from '@/data/store';

function Toggle({ label, hint, defaultChecked }: { label: string; hint?: string; defaultChecked?: boolean }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-3">
      <span><span className="block text-sm font-medium">{label}</span>{hint && <span className="text-xs text-ink-subtle">{hint}</span>}</span>
      <input type="checkbox" defaultChecked={defaultChecked} className="peer sr-only" />
      <span className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-line-strong transition after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition peer-checked:bg-action peer-checked:after:translate-x-5" />
    </label>
  );
}

/** Écran 46 — Paramètres opérationnels (section I). Source : AZO admin_05, enrichi. */
export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Paramètres opérationnels" actions={<Button>Enregistrer</Button>} />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader title="Pays actifs" />
          <CardBody className="divide-y divide-line py-0">
            {COUNTRIES.map((c) => <div key={c.code} className="flex items-center gap-3"><Flag code={c.code} /><div className="flex-1"><Toggle label={c.name} hint={`${c.dialCode} · ${c.currency}`} defaultChecked /></div></div>)}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Terrain & clôture" />
          <CardBody className="space-y-4">
            <Field label="Heure de clôture de journée"><Input type="time" defaultValue="18:00" /></Field>
            <Field label="Notifier en cas de client non visité"><Select><option>Superviseur d'agence</option><option>Superviseur + direction pays</option></Select></Field>
            <Field label="Alerte si opération non synchronisée après" hint="Au-delà, une alerte est créée."><Select defaultValue="24"><option value="12">12 heures</option><option value="24">24 heures</option><option value="48">48 heures</option></Select></Field>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Notifications clients" />
          <CardBody className="divide-y divide-line py-0">
            <Toggle label="Après validation comptable" hint="SMS + notification dans l'application" defaultChecked />
            <Toggle label="Récapitulatif mensuel" hint="Le 1er de chaque mois" defaultChecked />
            <Toggle label="Rappel d'échéance" hint="3 jours avant la date convenue" />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Sécurité" />
          <CardBody className="space-y-4">
            <Field label="Durée de session back-office"><Select defaultValue="30"><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="60">1 heure</option></Select></Field>
            <Field label="Blocage après échecs de connexion"><Select defaultValue="5"><option>3</option><option>5</option></Select></Field>
            <Toggle label="Double authentification obligatoire (back-office)" defaultChecked />
          </CardBody>
        </Card>
      </div>
    </>
  );
}
