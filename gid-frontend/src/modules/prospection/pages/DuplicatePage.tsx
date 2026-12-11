import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Phone, User } from 'lucide-react';
import { Avatar, Button, Card, CardBody, PageHeader, Stat } from '@/components/ui';
import { EXISTING_CLIENT } from '../mocks';

/**
 * Écran 53 — Alerte doublon : le téléphone saisi existe déjà (client ou prospect).
 * Atteint depuis l'écran 52 (étape 3) ou le bandeau du layout après un 422 serveur.
 * Le bouton « Ouvrir le dossier » remplace la création du prospect.
 */
export default function DuplicatePage() {
  const [params] = useSearchParams();
  const tel = params.get('tel') ?? '';
  const name = params.get('name');
  const type = params.get('type');
  const dossier = params.get('dossier');

  const dup = name
    ? { fullName: name, phone: tel || '—', dossier: dossier || '—', district: '', agency: '—', agent: '—', purchases: 0 }
    : EXISTING_CLIENT;
  const isClient = type ? type === 'client' : true;

  return (
    <>
      <PageHeader title="Numéro déjà enregistré" breadcrumb={['Nouveau prospect', 'Doublon']} />
      <Card className="border-warning/40">
        <CardBody>
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-warning-soft text-warning"><AlertTriangle size={20} /></span>
            <div>
              <h2 className="font-semibold">{isClient ? 'Ce numéro appartient déjà à un client' : 'Ce numéro est déjà un prospect'}</h2>
              <p className="mt-1 text-sm text-ink-muted">
                {tel && <>Le numéro <span className="num font-medium">{tel}</span> est déjà enregistré. </>}
                Pour ne pas créer de doublon, ouvrez la fiche existante : vous pourrez y ajouter une visite ou une opportunité commerciale.
              </p>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-4 rounded-card border border-line bg-surface-muted/50 p-4">
            <Avatar name={dup.fullName} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{dup.fullName}</p>
              <p className="flex items-center gap-1 text-xs text-ink-subtle"><Phone size={12} />{dup.phone}</p>
              <p className="mt-1 text-xs text-ink-muted">{dup.district} · {dup.agency}</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <Stat label={isClient ? 'Dossier' : 'Prospect'} value={dup.dossier} />
            {isClient && <Stat label="Achats" value={dup.purchases} />}
            <Stat label="Agent" value={dup.agent} />
          </div>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            {!isClient && params.get('id') && (
              <Link to={`/prospection/prospects/${params.get('id')}`} className="flex-1">
                <Button size="lg" block icon={<User size={17} />}>Ouvrir la fiche prospect</Button>
              </Link>
            )}
            <Link to="/prospection/prospects" className="flex-1">
              <Button size="lg" block variant={isClient ? 'primary' : 'secondary'} icon={<ArrowLeft size={17} />}>Retour à mes prospects</Button>
            </Link>
          </div>
        </CardBody>
      </Card>
    </>
  );
}
