/** Formats du module 2 (utilisateurs, rôles, sécurité) de /api/v1. */

export type Page<T> = { items: T[]; total: number; page: number; size: number; pages: number };

export type RoleOut = { id: number; code: string; label: string; sensitive: boolean; system: boolean; permissions: string[] };
export type PermissionOut = { code: string; module: string; screen: string; action: string; label: string };

export type DeviceOut = {
  id: string; userId: string; userLabel: string | null; fingerprint: string; label: string; platform: string | null;
  status: 'active' | 'locked' | 'wiped'; lastSeenAt: string | null; wipeRequestedAt: string | null; createdAt: string;
};

export type AuditOut = {
  seq: number; occurredAt: string; userId: string | null; userLabel: string | null; deviceId: string | null;
  action: string; objectType: string; objectId: string | null;
  before: Record<string, unknown> | null; after: Record<string, unknown> | null; reason: string | null; hash: string;
};
export type ChainOut = { ok: boolean; checked: number; brokenAt: number | null; message: string };

export type BackupOut = {
  id: number; startedAt: string; finishedAt: string | null; status: 'running' | 'success' | 'failed' | string;
  filePath: string | null; sizeBytes: number | null; restoreTested: boolean; restoreOk: boolean | null; message: string | null;
};

export const ACTIONS = [
  { code: 'view', short: 'L', label: 'Lire' },
  { code: 'create', short: 'C', label: 'Créer' },
  { code: 'update', short: 'M', label: 'Modifier' },
  { code: 'validate', short: 'V', label: 'Valider' },
  { code: 'export', short: 'E', label: 'Exporter' },
] as const;

export const MODULE_LABEL: Record<string, string> = {
  central: 'Configuration centrale', security: 'Utilisateurs et sécurité', integrations: 'Intégrations et exploitation',
};

/** Libellés lisibles des actions du journal d'audit (préfixes « objet.verbe »). */
export const AUDIT_ACTION_LABEL: Record<string, string> = {
  'auth.login': 'Connexion', 'auth.logout': 'Déconnexion', 'auth.lockout': 'Compte bloqué (échecs)',
  'auth.refresh_reuse': 'Réutilisation de jeton détectée', 'auth.password_change': 'Mot de passe changé',
  'user.create': 'Compte créé', 'user.update': 'Compte modifié', 'user.delete': 'Compte supprimé',
  'role.create': 'Rôle créé', 'role.permissions': 'Droits du rôle modifiés',
  'device.register': 'Appareil enregistré', 'device.lock': 'Appareil verrouillé', 'device.unlock': 'Appareil déverrouillé',
  'device.wipe': 'Effacement à distance', 'device.refused': 'Appareil refusé',
  'audit.export': 'Export du journal', 'backup.request': 'Sauvegarde demandée',
  'settings.appearance': 'Couleurs modifiées', 'recycle_bin.restore': 'Restauration depuis la corbeille',
  'api_client.create': "Clé d'API créée", 'api_client.revoke': "Clé d'API révoquée",
  'webhook.create': 'Webhook créé', 'webhook.replay': 'Webhook rejoué',
};
export const auditLabel = (action: string) => AUDIT_ACTION_LABEL[action] ?? action;

export const formatBytes = (n: number | null) => {
  if (n == null) return '—';
  if (n < 1024) return `${n} o`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} Ko`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} Mo`;
  return `${(n / 1024 ** 3).toFixed(2)} Go`;
};
