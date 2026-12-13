import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, Field, Flag, Input, Notice, PageHeader, Select } from '@/components/ui';
import { COUNTRIES } from '@/data/store';
import { AppearanceSettings } from './AppearanceSettings';

const LS_KEY = 'gid.settings';

type Settings = {
  countriesOff: string[];
  closingTime: string;
  notifyUnvisited: string;
  syncAlertHours: string;
  notifValidation: boolean;
  notifMonthly: boolean;
  notifReminder: boolean;
  sessionMinutes: string;
  lockAttempts: string;
  twoFactor: boolean;
};

const DEFAULTS: Settings = {
  countriesOff: [], closingTime: '18:00', notifyUnvisited: 'Superviseur d\'agence', syncAlertHours: '24',
  notifValidation: true, notifMonthly: true, notifReminder: false,
  sessionMinutes: '30', lockAttempts: '5', twoFactor: true,
};

function load(): Settings {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(LS_KEY) ?? '{}') }; } catch { return DEFAULTS; }
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-3">
      <span><span className="block text-sm font-medium">{label}</span>{hint && <span className="text-xs text-ink-subtle">{hint}</span>}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-line-strong transition after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition peer-checked:bg-action peer-checked:after:translate-x-5" />
    </label>
  );
}

/** Écran 46 — Paramètres opérationnels (section I). Source : AZO admin_05, enrichi. Persistés localement en attendant l'API admin. */
export default function SettingsPage() {
  const [s, setS] = useState<Settings>(load);
  const [saved, setSaved] = useState(false);
  useEffect(() => { localStorage.setItem(LS_KEY, JSON.stringify(s)); }, [s]);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => { setS((p) => ({ ...p, [k]: v })); setSaved(false); };
  const toggleCountry = (code: string) => set('countriesOff', s.countriesOff.includes(code) ? s.countriesOff.filter((c) => c !== code) : [...s.countriesOff, code]);

  return (
    <>
      <PageHeader title="Paramètres opérationnels"
        actions={<Button onClick={() => setSaved(true)}>Enregistrer</Button>} />
      {saved && <Notice tone="success" className="mb-4" icon={<CheckCircle2 size={16} />}>Paramètres enregistrés sur cet appareil.</Notice>}
      <AppearanceSettings />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader title="Pays actifs" />
          <CardBody className="divide-y divide-line py-0">
            {COUNTRIES.map((c) => {
              const off = s.countriesOff.includes(c.code);
              return (
                <div key={c.code} className="flex items-center gap-3">
                  <Flag code={c.code} />
                  <div className="flex-1"><Toggle label={c.name} hint={`${c.dialCode} · ${c.currency}`} checked={!off} onChange={() => toggleCountry(c.code)} /></div>
                  {off && <Badge tone="warning">Désactivé</Badge>}
                </div>
              );
            })}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Terrain & clôture" />
          <CardBody className="space-y-4">
            <Field label="Heure de clôture de journée"><Input type="time" value={s.closingTime} onChange={(e) => set('closingTime', e.target.value)} /></Field>
            <Field label="Notifier en cas de client non visité"><Select value={s.notifyUnvisited} onChange={(e) => set('notifyUnvisited', e.target.value)}><option>Superviseur d'agence</option><option>Superviseur + direction pays</option></Select></Field>
            <Field label="Alerte si opération non synchronisée après" hint="Au-delà, une alerte est créée."><Select value={s.syncAlertHours} onChange={(e) => set('syncAlertHours', e.target.value)}><option value="12">12 heures</option><option value="24">24 heures</option><option value="48">48 heures</option></Select></Field>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Notifications clients" />
          <CardBody className="divide-y divide-line py-0">
            <Toggle label="Après validation comptable" hint="SMS + notification dans l'application" checked={s.notifValidation} onChange={(v) => set('notifValidation', v)} />
            <Toggle label="Récapitulatif mensuel" hint="Le 1er de chaque mois" checked={s.notifMonthly} onChange={(v) => set('notifMonthly', v)} />
            <Toggle label="Rappel d'échéance" hint="3 jours avant la date convenue" checked={s.notifReminder} onChange={(v) => set('notifReminder', v)} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Sécurité" />
          <CardBody className="space-y-4">
            <Field label="Durée de session back-office"><Select value={s.sessionMinutes} onChange={(e) => set('sessionMinutes', e.target.value)}><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="60">1 heure</option></Select></Field>
            <Field label="Blocage après échecs de connexion"><Select value={s.lockAttempts} onChange={(e) => set('lockAttempts', e.target.value)}><option>3</option><option>5</option></Select></Field>
            <Toggle label="Double authentification obligatoire (back-office)" checked={s.twoFactor} onChange={(v) => set('twoFactor', v)} />
          </CardBody>
        </Card>
      </div>
    </>
  );
}
