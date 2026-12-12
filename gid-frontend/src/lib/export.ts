/** Export CSV côté navigateur — aucun backend requis. */

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] ?? character);
}

export function toCsv(headers: string[], rows: (string | number)[][]): string {
  const esc = (v: string | number) => {
    const s = String(v);
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers, ...rows].map((r) => r.map(esc).join(';')).join('\n');
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const blob = new Blob(['﻿' + toCsv(headers, rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Ouvre un document imprimable (reçu, rapport) — l'utilisateur choisit « Enregistrer en PDF ». */
export function printDocument(title: string, bodyHtml: string) {
  const w = window.open('', '_blank', 'width=800,height=900');
  if (!w) return;
  w.opener = null;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>
  body{font-family:Inter,system-ui,sans-serif;color:#0F172A;margin:40px;font-size:14px}
  h1{font-size:20px;margin:0 0 4px}.sub{color:#64748B;font-size:12px;margin-bottom:24px}
  table{width:100%;border-collapse:collapse}td{padding:8px 0;border-bottom:1px solid #E2E8F0}
  td:first-child{color:#64748B}.num{text-align:right;font-variant-numeric:tabular-nums}
  .amount{font-size:28px;font-weight:700;margin:16px 0}
  .foot{margin-top:32px;padding-top:16px;border-top:2px dashed #E2E8F0;font-size:12px;color:#64748B}
  @media print{button{display:none}}
</style></head><body>${bodyHtml}
<button onclick="window.print()" style="margin-top:24px;padding:10px 20px;background:#2563EB;color:#fff;border:0;border-radius:8px;cursor:pointer">Imprimer / Enregistrer en PDF</button>
<script>window.onload=()=>window.print()<\/script></body></html>`);
  w.document.close();
}

/** Partage natif si disponible, sinon copie presse-papiers. */
export async function shareText(text: string, title = 'GID') {
  if (navigator.share) { try { await navigator.share({ title, text }); return; } catch { /* annulé */ } }
  try { await navigator.clipboard.writeText(text); } catch { /* presse-papiers indisponible */ }
}

/** Télécharge un instantané JSON (sauvegarde locale). */
export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}
