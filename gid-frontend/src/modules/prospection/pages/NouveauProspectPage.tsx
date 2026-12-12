import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Camera, CheckCircle2, ChevronLeft, ChevronRight, ShieldCheck, WifiOff } from 'lucide-react';
import { Button, Card, CardBody, Field, Input, Notice, PageHeader, PhoneInput, Select, Stepper } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { api } from '@/lib/api';
import { countryOf } from '@/data/store';
import { cn } from '@/lib/cn';
import { fcfa } from '@/lib/format';
import { GpsCard } from '../GpsCard';
import { NEED_CATEGORIES, SCORES, SOURCES } from '../labels';
import { EXISTING_CLIENT } from '../mocks';
import { addProspect, useProspection } from '../store';
import type { DuplicateCheck, GeoPoint, PaymentMode, Score, Source } from '../types';

const last8 = (s: string) => s.replace(/\D/g, '').slice(-8);

/** Écran 52 — Nouveau prospect : formulaire en 3 étapes (identité, besoin, confirmation). */
export default function NouveauProspectPage() {
  const { country } = useApp();
  const c = countryOf(country);
  const { prospects } = useProspection();
  const nav = useNavigate();

  const [step, setStep] = useState(1);
  const [error, setError] = useState<string>();
  const [position, setPosition] = useState<GeoPoint | null>(null);
  const [gpsReal, setGpsReal] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [f, setF] = useState({
    lastName: '', firstName: '', phone: '', district: '',
    category: '', productInterest: '', budget: '', payment: 'comptant' as PaymentMode,
    source: '' as Source | '', score: 'tiede' as Score, consent: false,
  });
  const [photo, setPhoto] = useState<string>();
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const fullPhone = `${c.dialCode}${last8(f.phone)}`;
  const [serverDup, setServerDup] = useState<DuplicateCheck | null>(null);
  const [checkOffline, setCheckOffline] = useState(false);

  // Détection serveur du doublon (GET /prospection/prospects/check) ; repli local hors ligne.
  const phone8 = last8(f.phone);
  useEffect(() => {
    setServerDup(null); setCheckOffline(false);
    if (phone8.length !== 8) return;
    let cancelled = false;
    const t = setTimeout(() => {
      api<{ data: DuplicateCheck | null }>(`/prospection/prospects/check?phone=${phone8}`)
        .then((r) => { if (!cancelled) setServerDup(r.data); })
        .catch(() => { if (!cancelled) setCheckOffline(true); });
    }, 400);
    return () => { cancelled = true; clearTimeout(t); };
  }, [phone8]);

  const duplicate = useMemo(() => {
    if (serverDup) {
      return { id: serverDup.id, dossier: serverDup.dossier ?? serverDup.id, fullName: serverDup.fullName, phone: serverDup.phone || fullPhone, district: serverDup.district ?? '', agency: '—', agent: '—', purchases: 0, type: serverDup.type };
    }
    if (checkOffline) {
      const n = phone8;
      if (last8(EXISTING_CLIENT.phone) === n && EXISTING_CLIENT.country === country) return { ...EXISTING_CLIENT, id: '', type: 'client' as const };
      const p = prospects.find((x) => x.country === country && last8(x.phone) === n);
      return p ? { id: p.id, dossier: p.id, fullName: p.fullName, phone: fullPhone, district: p.district, agency: '—', agent: '—', purchases: 0, type: 'prospect' as const } : null;
    }
    const n = phone8;
    if (n.length !== 8) return null;
    if (last8(EXISTING_CLIENT.phone) === n && EXISTING_CLIENT.country === country) return { ...EXISTING_CLIENT, id: '', type: 'client' as const };
    const p = prospects.find((x) => x.country === country && last8(x.phone) === n);
    return p ? { id: p.id, dossier: p.id, fullName: p.fullName, phone: fullPhone, district: p.district, agency: '—', agent: '—', purchases: 0, type: 'prospect' as const } : null;
  }, [serverDup, checkOffline, phone8, country, prospects, fullPhone]);

  const stepOk = [
    !!f.lastName.trim() && !!f.firstName.trim() && last8(f.phone).length === 8 && !!f.district.trim(),
    !!f.category && !!f.source,
    !!position && f.consent,
  ];

  const next = () => {
    setError(undefined);
    if (step === 1 && !stepOk[0]) return setError('Renseignez le nom, le prénom, un téléphone à 8 chiffres et le quartier.');
    if (step === 2 && !stepOk[1]) return setError('Choisissez une catégorie et la source du contact.');
    if (step === 3 && !stepOk[2]) return setError('Position GPS et consentement sont obligatoires.');
    setStep(step + 1);
  };

  const pickPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setPhoto(URL.createObjectURL(file));
  };

  const submit = () => {
    if (!position) return setError('La position GPS est obligatoire.');
    if (!f.consent) return setError('Le consentement est obligatoire.');
    if (duplicate) return nav(`/prospection/doublon?tel=${encodeURIComponent(fullPhone)}&name=${encodeURIComponent(duplicate.fullName)}&type=${duplicate.type}&id=${encodeURIComponent(duplicate.id)}&dossier=${encodeURIComponent(duplicate.dossier ?? '')}`);
    const prospect = addProspect({
      fullName: `${f.firstName} ${f.lastName}`.trim(), phone: last8(f.phone), country,
      district: f.district.trim(), etape: 'nouveau', score: f.score, source: f.source as Source,
      category: f.category || undefined, productInterest: f.productInterest || undefined,
      budget: f.budget ? Number(f.budget) : undefined, payment: f.payment,
      sync: 'local', position, photo, consentAt: new Date().toISOString(),
    });
    nav(`/prospection/prospects/${prospect.id}`);
  };

  return (
    <>
      <PageHeader title="Nouveau prospect" subtitle={`Étape ${step} sur 3`} breadcrumb={['Prospects', 'Nouveau']} />
      <div className="mb-5"><Stepper step={step} total={3} /></div>
      <div className="mb-4 flex gap-2 text-xs">
        {['Identité', 'Besoin', 'Confirmation'].map((l, i) => (
          <span key={l} className={cn('rounded-full px-2.5 py-1 font-medium', i + 1 === step ? 'bg-action text-white' : i + 1 < step ? 'bg-action-soft text-action' : 'bg-surface-muted text-ink-subtle')}>{l}</span>
        ))}
      </div>

      {step === 1 && (
        <Card><CardBody className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom" required><Input placeholder="Amegbor" value={f.lastName} onChange={set('lastName')} /></Field>
          <Field label="Prénom(s)" required><Input placeholder="Kossi" value={f.firstName} onChange={set('firstName')} /></Field>
          <Field label="Téléphone" required className="sm:col-span-2" hint="Les numéros déjà enregistrés sont détectés automatiquement.">
            <PhoneInput dialCode={c.dialCode} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="90 12 34 56" />
          </Field>
          {checkOffline && phone8.length === 8 && (
            <Notice tone="warning" icon={<WifiOff size={16} />} className="sm:col-span-2">
              Vérification hors ligne, le doublon sera revérifié à la synchronisation.
            </Notice>
          )}
          {duplicate && (
            <Notice tone="warning" icon={<AlertTriangle size={18} />} className="sm:col-span-2"
              title={`Ce numéro existe déjà : ${duplicate.fullName}`}>
              <p>Le dossier sera ouvert à la place de la création du prospect.</p>
              <Link to={`/prospection/doublon?tel=${encodeURIComponent(fullPhone)}&name=${encodeURIComponent(duplicate.fullName)}&type=${duplicate.type}&id=${encodeURIComponent(duplicate.id)}&dossier=${encodeURIComponent(duplicate.dossier ?? '')}`} className="mt-2 inline-block"><Button size="sm" className="h-11">Voir l'alerte doublon</Button></Link>
            </Notice>
          )}
          <Field label="Quartier / repère" required className="sm:col-span-2"><Input placeholder="Bè, près du marché" value={f.district} onChange={set('district')} /></Field>
          <Field label="Photo du point de vente (optionnel)" className="sm:col-span-2">
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickPhoto} />
            <div className="flex items-center gap-3">
              {photo ? <img src={photo} alt="Point de vente" className="h-16 w-16 rounded-card border border-line object-cover" /> : (
                <span className="grid h-16 w-16 place-items-center rounded-card border border-dashed border-line-strong text-ink-subtle"><Camera size={22} /></span>
              )}
              <Button variant="secondary" size="sm" className="h-11" icon={<Camera size={15} />} onClick={() => fileRef.current?.click()}>{photo ? 'Changer' : 'Ajouter une photo'}</Button>
            </div>
          </Field>
        </CardBody></Card>
      )}

      {step === 2 && (
        <Card><CardBody className="grid gap-4 sm:grid-cols-2">
          <Field label="Catégorie de besoin" required>
            <Select value={f.category} onChange={set('category')}>
              <option value="" disabled>Choisir une catégorie</option>
              {NEED_CATEGORIES.map((k) => <option key={k} value={k}>{k}</option>)}
            </Select>
          </Field>
          <Field label="Article d'intérêt"><Input placeholder="Ex. Réfrigérateur 300 L" value={f.productInterest} onChange={set('productInterest')} /></Field>
          <Field label="Budget envisagé (FCFA)"><Input type="number" inputMode="numeric" min={0} placeholder="450 000" value={f.budget} onChange={set('budget')} /></Field>
          <Field label="Mode de paiement">
            <div className="grid grid-cols-2 gap-2">
              {(['comptant', 'echelonne'] as PaymentMode[]).map((m) => (
                <button key={m} type="button" onClick={() => setF({ ...f, payment: m })}
                  className={cn('h-11 rounded-lg border text-sm font-medium', f.payment === m ? 'border-action bg-action-soft text-action' : 'border-line text-ink-muted')}>
                  {m === 'comptant' ? 'Comptant' : 'Échelonné'}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Source du contact" required className="sm:col-span-2">
            <Select value={f.source} onChange={set('source')}>
              <option value="" disabled>Comment avez-vous rencontré ce prospect ?</option>
              {SOURCES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </Select>
          </Field>
        </CardBody></Card>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <GpsCard onPoint={(p, real) => { setPosition(p); setGpsReal(real); }} />
          {!gpsReal && position && <Notice tone="warning" icon={<AlertTriangle size={16} />}>Position fictive utilisée — pensez à autoriser le GPS pour une visite fiable.</Notice>}
          <Card><CardBody className="space-y-4">
            <label className={cn('flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm', f.consent ? 'border-success bg-success-soft' : 'border-line')}>
              <input type="checkbox" className="mt-0.5 accent-[#0F8442]" checked={f.consent}
                onChange={(e) => setF({ ...f, consent: e.target.checked })} />
              <span>
                <span className="font-medium">Le prospect accepte d'être recontacté</span>
                <span className="mt-0.5 block text-xs text-ink-subtle">Consentement obligatoire, horodaté au {new Date().toLocaleString('fr-FR')}. Sans ce consentement, le prospect ne peut pas être enregistré.</span>
              </span>
            </label>
            <Field label="Score du prospect" hint="Votre évaluation à la fin du premier contact — ajustable plus tard.">
              <div className="grid grid-cols-3 gap-2">
                {SCORES.map((s) => (
                  <button key={s.value} type="button" onClick={() => setF({ ...f, score: s.value })}
                    className={cn('rounded-lg border px-2 py-3 text-center', f.score === s.value ? 'border-action bg-action-soft' : 'border-line hover:border-line-strong')}>
                    <span className={cn('block text-sm font-semibold', f.score === s.value ? 'text-action' : 'text-ink')}>{s.label}</span>
                    <span className="mt-0.5 block text-[10px] leading-tight text-ink-subtle">{s.hint}</span>
                  </button>
                ))}
              </div>
            </Field>
            <Notice tone="info" icon={<ShieldCheck size={16} />}>
              Récapitulatif : <span className="font-medium">{f.firstName} {f.lastName}</span> · {c.dialCode} {last8(f.phone)} · {f.district}
              {f.budget ? <> · budget <span className="num">{fcfa(Number(f.budget))}</span></> : null}
            </Notice>
          </CardBody></Card>
        </div>
      )}

      {error && <Notice tone="danger" className="mt-4">{error}</Notice>}

      <div className="mt-5 flex gap-2">
        {step > 1 && <Button variant="secondary" size="lg" icon={<ChevronLeft size={17} />} onClick={() => setStep(step - 1)}>Retour</Button>}
        {step < 3 ? (
          <Button size="lg" block icon={<ChevronRight size={17} />} onClick={next}>Continuer</Button>
        ) : (
          <Button size="lg" block icon={<CheckCircle2 size={17} />} disabled={!position || !f.consent} onClick={submit}>
            {duplicate ? 'Voir le doublon' : 'Enregistrer le prospect'}
          </Button>
        )}
      </div>
      {duplicate && step === 3 && <p className="mt-2 text-center text-xs text-warning-ink">Ce numéro existe déjà — vous serez redirigé vers l'alerte doublon.</p>}
    </>
  );
}
