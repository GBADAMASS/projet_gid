import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CalendarClock } from 'lucide-react';
import { Button, Card, CardBody, CardHeader, Notice, PageHeader, Stat } from '@/components/ui';
import { countryOf } from '@/data/store';
import { cn } from '@/lib/cn';
import { fcfa } from '@/lib/format';
import { prospectById, useProspection } from '../store';

const DURATIONS = [3, 6, 12];

/**
 * Échéancier indicatif — simple lien depuis la fiche prospect (écran 55).
 * Simulation locale en attendant l'API crédit : à brancher sur le moteur
 * d'échéancement réel (taux, frais, validation).
 */
export default function EcheancierPage() {
  const { id } = useParams();
  useProspection();
  const p = prospectById(id ?? '');
  const [months, setMonths] = useState(6);

  if (!p) {
    return (
      <Card className="p-10 text-center">
        <p className="text-sm font-medium">Prospect introuvable</p>
        <Link to="/prospection/prospects" className="mt-3 inline-block"><Button size="sm" variant="secondary">Retour</Button></Link>
      </Card>
    );
  }

  const budget = p.budget ?? 0;
  const mensualite = budget ? Math.ceil(budget / months / 1000) * 1000 : 0;
  const c = countryOf(p.country);

  return (
    <>
      <PageHeader title="Simulation d'échéancier" subtitle={p.fullName} breadcrumb={['Prospects', p.fullName, 'Échéancier']} />
      <div className="space-y-4">
        <Card>
          <CardHeader title="Paramètres" subtitle="Estimation indicative, sans engagement" />
          <CardBody>
            <div className="grid grid-cols-3 gap-2">
              {DURATIONS.map((m) => (
                <button key={m} type="button" onClick={() => setMonths(m)}
                  className={cn('flex h-11 items-center justify-center rounded-lg border text-sm font-medium',
                    months === m ? 'border-action bg-action-soft text-action' : 'border-line text-ink-muted')}>
                  {m} mois
                </button>
              ))}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="grid grid-cols-2 gap-4">
            <Stat label="Budget" value={budget ? fcfa(budget) : '—'} />
            <Stat label={`Mensualité sur ${months} mois`} value={budget ? fcfa(mensualite) : '—'} />
            <Stat label="Apport éventuel" value="—" />
            <Stat label="Frais / assurance" value="À définir" />
          </CardBody>
        </Card>

        <Notice tone="info" icon={<CalendarClock size={16} />}>
          Simulation indicative uniquement — le taux, les frais et le plan de paiement définitif seront calculés par le moteur de crédit (à brancher sur l'API). Le passage à l'étape « Négociation » se fait depuis la fiche prospect.
        </Notice>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Link to={`/prospection/prospects/${p.id}/visite`} className="flex-1">
            <Button size="lg" block variant="secondary">Enregistrer une visite</Button>
          </Link>
          <Link to={`/prospection/prospects/${p.id}`} className="flex-1">
            <Button size="lg" block>Dossier du prospect</Button>
          </Link>
        </div>
        <p className="text-center text-[11px] text-ink-subtle">{c.name} · devis valable sous réserve de validation crédit.</p>
      </div>
    </>
  );
}
