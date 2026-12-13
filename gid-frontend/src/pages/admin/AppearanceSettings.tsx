import { useEffect, useState } from 'react';
import { Check, Palette, RotateCcw } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader } from '@/components/ui';
import { cn } from '@/lib/cn';
import {
  DEFAULT_THEME, THEME_PRESETS, loadTheme, onThemeChange, presetOf, resetTheme, saveTheme, type ThemeColors,
} from '@/lib/theme';

const FIELDS: { key: keyof ThemeColors; label: string; hint: string }[] = [
  { key: 'brand', label: 'Couleur institutionnelle', hint: 'Menu, titres, bandeau de connexion' },
  { key: 'action', label: 'Boutons et liens', hint: 'Actions principales, champs actifs' },
  { key: 'accent', label: 'Accent', hint: 'Filets, mots mis en valeur' },
  { key: 'signal', label: 'Signature', hint: 'Pastilles et repères de rubrique' },
];

const HEX = /^#[0-9a-f]{6}$/i;

function Swatches({ colors, className }: { colors: ThemeColors; className?: string }) {
  return (
    <span className={cn('flex overflow-hidden rounded-md ring-1 ring-line', className)}>
      {(['brand', 'action', 'accent', 'signal'] as const).map((k) => <span key={k} className="h-full flex-1" style={{ background: colors[k] }} />)}
    </span>
  );
}

/** Paramètres › Apparence : palettes prêtes à l'emploi ou couleurs libres, appliquées immédiatement. */
export function AppearanceSettings() {
  const [theme, setTheme] = useState<ThemeColors>(loadTheme);
  const [drafts, setDrafts] = useState<Partial<Record<keyof ThemeColors, string>>>({});
  useEffect(() => onThemeChange(() => setTheme(loadTheme())), []);
  const active = presetOf(theme);

  const setColor = (key: keyof ThemeColors, value: string) => {
    setDrafts((d) => ({ ...d, [key]: value }));
    if (HEX.test(value)) saveTheme({ ...theme, [key]: value });
  };

  return (
    <Card className="mb-5">
      <CardHeader title="Apparence"
        action={<Button variant="secondary" size="sm" icon={<RotateCcw size={14} />} onClick={() => { setDrafts({}); resetTheme(); }}>Couleurs GID</Button>} />
      <CardBody className="grid gap-6 xl:grid-cols-[1fr_1fr_280px]">
        <div>
          <p className="label">Thèmes prédéfinis</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {THEME_PRESETS.map((p) => {
              const selected = active?.id === p.id;
              return (
                <button key={p.id} type="button" onClick={() => { setDrafts({}); saveTheme(p.colors); }} aria-pressed={selected}
                  className={cn('flex min-h-[56px] items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors',
                    selected ? 'border-action bg-action-soft' : 'border-line hover:border-line-strong')}>
                  <Swatches colors={p.colors} className="h-8 w-14 shrink-0" />
                  <span className="flex-1 text-sm font-medium">{p.name}</span>
                  {selected && <Check size={17} className="text-action" />}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="label flex items-center gap-2">Couleurs personnalisées {!active && <Badge tone="info">Personnalisé</Badge>}</p>
          <div className="space-y-2.5">
            {FIELDS.map(({ key, label, hint }) => {
              const text = drafts[key] ?? theme[key];
              const invalid = !HEX.test(text);
              return (
                <div key={key} className="flex items-center gap-3">
                  <input type="color" value={theme[key]} onChange={(e) => setColor(key, e.target.value.toUpperCase())}
                    className="h-11 w-11 shrink-0 cursor-pointer rounded-lg border border-line-strong bg-white p-1" aria-label={label} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium leading-tight">{label}</p>
                    <p className="truncate text-xs text-ink-subtle">{hint}</p>
                  </div>
                  <input value={text} onChange={(e) => setColor(key, e.target.value.trim())} maxLength={7} spellCheck={false}
                    className={cn('input h-9 w-24 font-mono text-xs uppercase', invalid && 'border-danger')} aria-label={`${label} (code hexadécimal)`} />
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <p className="label flex items-center gap-1.5"><Palette size={13} />Aperçu</p>
          <div className="overflow-hidden rounded-xl border border-line">
            <div className="flex items-center gap-2 bg-brand px-3 py-2.5 text-sm font-semibold text-white">
              <span className="h-2 w-2 rounded-full bg-signal" />Menu actif
            </div>
            <div className="space-y-3 bg-white p-3">
              <p className="text-lg font-bold leading-tight text-ink">Vente <span className="text-brand">à crédit</span></p>
              <span className="block h-1 w-24 rounded-full bg-accent" />
              <div className="flex flex-wrap gap-2">
                <span className="rounded-lg bg-action px-3 py-1.5 text-xs font-semibold text-white">Valider</span>
                <span className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-ink">En attente</span>
                <span className="rounded-lg bg-signal-soft px-3 py-1.5 text-xs font-semibold text-signal">3 alertes</span>
              </div>
              <p className="text-xs text-action underline">Lien vers un dossier</p>
            </div>
          </div>
          <p className="mt-2 text-xs text-ink-subtle">
            Appliqué tout de suite et enregistré sur cet appareil. Thème par défaut : {THEME_PRESETS.find((p) => p.colors === DEFAULT_THEME)?.name}.
          </p>
        </div>
      </CardBody>
    </Card>
  );
}
