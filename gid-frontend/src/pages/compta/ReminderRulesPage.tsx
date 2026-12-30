/** Écran Règles de relance (REC) */
import { Card, Button } from '@/components/ui';

export default function ReminderRulesPage() {
  return (
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-bold">Règles de relance</h1>
      <Card>
        <div className="mb-4">
          <Button>Nouvelle règle</Button>
        </div>
        <p className="text-gray-500">Aucune règle configurée</p>
      </Card>
    </div>
  );
}
