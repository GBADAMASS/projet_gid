import { useNavigate } from 'react-router-dom';
import { FolderCheck } from 'lucide-react';
import { Button, Card, Field, Input, Notice, Stat } from '@/components/ui';
import { AuthLayout } from '@/components/layout/AuthLayout';

/**
 * Écran 05 — Rattachement à un dossier existant (section D).
 * Affiché quand le numéro vérifié correspond à un dossier créé par un agent sur le terrain.
 * Nouveau : absent de toutes les maquettes Stitch.
 */
export default function LinkDossierPage() {
  const nav = useNavigate();
  return (
    <AuthLayout>
      <span className="grid h-12 w-12 place-items-center rounded-card bg-success-soft text-success"><FolderCheck size={24} /></span>
      <h1 className="mt-4 text-2xl font-semibold">Nous avons trouvé votre dossier</h1>
      <p className="mt-1 text-sm text-ink-muted">Un agent GID a déjà ouvert un dossier à ce numéro. Confirmez votre identité pour y accéder.</p>
      <Card className="mt-6 grid grid-cols-2 gap-4 p-4">
        <Stat label="Dossier" value="GID-TG-0142" />
        <Stat label="Agence" value="Lomé-Bè" />
        <Stat label="Nom" value="K*** M*****" />
        <Stat label="Articles" value="2 achats en cours" />
      </Card>
      <Field label="Votre nom complet" className="mt-5" required><Input placeholder="Tel qu'indiqué à l'agent" /></Field>
      <Field label="N° d'un de vos reçus papier" className="mt-4" hint="Inscrit en haut à droite du reçu remis par l'agent." required>
        <Input placeholder="Ex. 004419" inputMode="numeric" />
      </Field>
      <Notice tone="info" className="mt-5">Après 3 tentatives incorrectes, le rattachement se fera en agence sur présentation d'une pièce d'identité.</Notice>
      <Button size="lg" block className="mt-6" onClick={() => nav('/mot-de-passe')}>Rattacher mon dossier</Button>
      <button className="mt-3 w-full text-center text-sm font-medium text-ink-muted hover:text-ink" onClick={() => nav('/mot-de-passe')}>Ce n'est pas moi — créer un nouveau compte</button>
    </AuthLayout>
  );
}
