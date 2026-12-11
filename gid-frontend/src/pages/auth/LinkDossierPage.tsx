import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, FolderCheck } from 'lucide-react';
import { Button, Card, Field, Input, Notice, Stat } from '@/components/ui';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { otpFlow, type DossierSummary } from '@/data/registration';
import { ApiError, api } from '@/lib/api';

/**
 * Écran 05 — Rattachement à un dossier existant (section D).
 * Affiché quand le numéro vérifié correspond à un dossier créé par un agent sur le terrain.
 * Contrôle d'identité côté serveur : nom complet + n° d'un reçu papier ; 3 essais, puis rattachement en agence.
 */
export default function LinkDossierPage() {
  const flow = otpFlow.get();
  const [fullName, setFullName] = useState('');
  const [receipt, setReceipt] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  if (!flow?.verificationToken || !flow.dossier) return <Navigate to="/inscription" replace />;
  const d = flow.dossier;

  const link = async () => {
    setBusy(true); setError(undefined);
    try {
      const r = await api<{ dossier: DossierSummary }>('/auth/register/link', {
        body: { verificationToken: flow.verificationToken, fullName, receiptNumber: receipt || null },
      });
      otpFlow.patch({ linked: true, dossier: r.dossier });
      nav('/mot-de-passe');
    } catch (e) {
      setError(e instanceof ApiError ? (e.field('fullName') ?? e.field('verificationToken') ?? e.message) : 'Erreur inattendue');
    } finally { setBusy(false); }
  };

  /** « Ce n'est pas moi » : compte créé sans rattachement, le dossier reste à régulariser en agence. */
  const skip = () => { otpFlow.patch({ linked: false }); nav('/mot-de-passe'); };

  return (
    <AuthLayout>
      <span className="grid h-12 w-12 place-items-center rounded-card bg-success-soft text-success"><FolderCheck size={24} /></span>
      <h1 className="mt-4 text-2xl font-semibold">Nous avons trouvé votre dossier</h1>
      <p className="mt-1 text-sm text-ink-muted">Un agent GID a déjà ouvert un dossier à ce numéro. Confirmez votre identité pour y accéder.</p>
      <Card className="mt-6 grid grid-cols-2 gap-4 p-4">
        <Stat label="Dossier" value={d.dossier} />
        <Stat label="Agence" value={d.agency ?? '—'} />
        <Stat label="Nom" value={d.name} />
        <Stat label="Articles" value={`${d.purchases} achat${d.purchases > 1 ? 's' : ''} en cours`} />
      </Card>
      <form onSubmit={(e) => { e.preventDefault(); link(); }}>
        <Field label="Votre nom complet" className="mt-5" required><Input placeholder="Tel qu'indiqué à l'agent" value={fullName} onChange={(e) => setFullName(e.target.value)} required /></Field>
        {d.needsReceipt && (
          <Field label="N° d'un de vos reçus papier" className="mt-4" hint="Inscrit en haut à droite du reçu remis par l'agent." required>
            <Input placeholder="Ex. 004419" inputMode="numeric" value={receipt} onChange={(e) => setReceipt(e.target.value.trim())} required />
          </Field>
        )}
        {error
          ? <Notice tone="danger" icon={<AlertCircle size={16} />} className="mt-5">{error}</Notice>
          : <Notice tone="info" className="mt-5">Après 3 tentatives incorrectes, le rattachement se fera en agence sur présentation d'une pièce d'identité.</Notice>}
        <Button size="lg" block className="mt-6" type="submit" disabled={busy}>{busy ? 'Vérification…' : 'Rattacher mon dossier'}</Button>
      </form>
      <button type="button" className="mt-3 w-full text-center text-sm font-medium text-ink-muted hover:text-ink" onClick={skip}>Ce n'est pas moi — créer un nouveau compte</button>
    </AuthLayout>
  );
}
