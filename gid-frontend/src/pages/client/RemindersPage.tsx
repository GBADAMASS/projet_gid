import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCheck, Clock, Send } from 'lucide-react';
import { LoadState, useLoad } from '@/components/echeances/shared';
import { Badge, Button, Card, Notice, PageHeader } from '@/components/ui';
import { fetchReminders, saveChannels, type Channels } from '@/data/services/echeanceService';
import { date, fcfa } from '@/lib/format';

const STATE = {
  programme: { tone: 'neutral', label: 'Programmé', Icon: Clock },
  envoye: { tone: 'info', label: 'Envoyé', Icon: Send },
  lu: { tone: 'success', label: 'Lu', Icon: CheckCheck },
  echec: { tone: 'danger', label: "Échec d'envoi", Icon: AlertTriangle },
} as const;

/** Écran 69 — Rappels J-3, J, J+3 et canaux du client. */
export default function RemindersPage() {
  const { data, error, reload } = useLoad(fetchReminders, 'rappels');
  const [edited, setEdited] = useState<Channels>();
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  if (!data) return <LoadState error={error} retry={reload} />;
  const channels = edited ?? data.channels;

  const toggle = async (k: keyof Channels) => {
    const next = { ...channels, [k]: !channels[k] };
    setEdited(next); setStatus('saving');
    try { await saveChannels(next); setStatus('saved'); }
    catch { setEdited(channels); setStatus('error'); }
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <PageHeader title="Mes rappels" actions={<Link to="/client/echeances/payer"><Button>Payer une échéance</Button></Link>} />
      <Card className="divide-y divide-line">
        {([['sms', 'SMS'], ['whatsapp', 'WhatsApp']] as const).map(([k, label]) => (
          <label key={k} className="flex min-h-[48px] items-center justify-between px-4 font-medium">
            Rappels par {label}
            <input type="checkbox" className="h-5 w-5 accent-action" checked={channels[k]} disabled={status === 'saving'} onChange={() => toggle(k)} />
          </label>
        ))}
      </Card>
      <p role="status" className="text-xs text-ink-subtle">{{ idle: '', saving: 'Enregistrement…', saved: 'Préférences enregistrées.', error: "Échec de l'enregistrement. Réessayez." }[status]}</p>
      {!channels.sms && !channels.whatsapp && <Notice tone="warning">Aucun canal actif : vous ne recevrez plus de rappels.</Notice>}
      {data.reminders.length === 0 && <Card className="p-6 text-center text-ink-subtle">Aucun rappel.</Card>}
      {data.reminders.map((r) => {
        const s = STATE[r.state];
        return (
          <Card key={r.id} className="space-y-2 p-4">
            <div className="flex items-center justify-between"><p className="font-semibold">Rappel {r.stage}</p><Badge tone={s.tone} icon={<s.Icon size={12} />}>{s.label}</Badge></div>
            <p className="num">{fcfa(r.amount)} · échéance du {date(r.due)}</p>
            <p className="text-xs text-ink-subtle">{r.channel} · {date(r.date)}</p>
          </Card>
        );
      })}
    </div>
  );
}
