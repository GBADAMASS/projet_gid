import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, DataTable, Field, Flag, Input, Notice, PageHeader, Select, Textarea } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { ApiError, api } from '@/lib/api';
import type { CountryCode } from '@/types/domain';
import { categoryName } from '@/components/ProductVisual';
import { CATEGORIES, COUNTRIES, PRODUCTS } from '@/data/store';
import { num } from '@/lib/format';

/**
 * Écran 41 — Catalogue & prix par pays (section I) : ajouter, modifier, retirer, prix par pays.
 * Source : AZO admin_01 (logique prix × pays) + Camara produits / grille tarifaire (mise en forme). Kanban Camara écarté.
 */
export default function CatalogPage() {
  const { refresh } = useApp();
  const [editing, setEditing] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string }>();
  const [busy, setBusy] = useState(false);
  const p = PRODUCTS.find((x) => x.id === editing);

  /** Lit le formulaire (champs nommés) et envoie l'article ; prix vide = article non proposé dans ce pays. */
  const save = async (form: HTMLFormElement) => {
    const f = new FormData(form);
    const prices = Object.fromEntries(COUNTRIES.map((c) => {
      const v = String(f.get(`price_${c.code}`) ?? '').replace(/\D/g, '');
      return [c.code, v ? Number(v) : null];
    })) as Record<CountryCode, number | null>;
    const body = { name: f.get('name'), categoryId: f.get('categoryId'), description: f.get('description'), prices };
    await send(p ? `/admin/products/${p.id}` : '/admin/products', p ? 'PUT' : 'POST', body, p ? 'Article enregistré.' : 'Article ajouté.');
  };
  const toggle = () => p && send(`/admin/products/${p.id}`, 'PUT', { active: !p.active }, p.active ? 'Article retiré du catalogue.' : 'Article réactivé.');
  const send = async (url: string, method: string, body: unknown, ok: string) => {
    setBusy(true); setMsg(undefined);
    try {
      const r = await api<{ data: { id: string } }>(url, { method, body });
      await refresh();
      setEditing(r.data.id);
      setMsg({ tone: 'success', text: ok });
    } catch (e) {
      setMsg({ tone: 'danger', text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : 'Erreur inattendue' });
    } finally { setBusy(false); }
  };
  return (
    <>
      <PageHeader title="Catalogue & prix" subtitle="Un article peut être proposé dans un, deux ou trois pays, avec un prix propre à chacun"
        actions={<Button icon={<Plus size={16} />} onClick={() => { setEditing('new'); setMsg(undefined); }}>Ajouter un article</Button>} />
      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <Card>
          <DataTable rows={PRODUCTS} rowKey={(x) => x.id} onRowClick={(x) => { setEditing(x.id); setMsg(undefined); }} selectedKey={editing ?? undefined} columns={[
            { key: 'n', header: 'Article', render: (x) => <div><p className="font-medium">{x.name}</p><p className="text-xs text-ink-subtle">{categoryName(x.categoryId)}</p></div> },
            ...COUNTRIES.map((c) => ({ key: c.code, header: <span className="inline-flex items-center gap-1.5"><Flag code={c.code} className="h-3 w-[18px]" />{c.code}</span>, align: 'right' as const,
              render: (x: typeof PRODUCTS[number]) => x.prices[c.code] ? <span className="num">{num(x.prices[c.code]!)}</span> : <span className="text-xs text-ink-subtle">Non proposé</span> })),
            { key: 's', header: 'Statut', render: (x) => x.active ? <Badge tone="success">Actif</Badge> : <Badge>Retiré</Badge> },
          ]} />
        </Card>
        <Card className="h-fit xl:sticky xl:top-24">
          <CardHeader title={editing === 'new' ? 'Nouvel article' : p ? 'Modifier l\'article' : 'Sélectionnez un article'} />
          {editing && (
            <CardBody>
             <form className="space-y-4" key={`${editing}-${p?.name}-${p?.active}`} onSubmit={(e) => { e.preventDefault(); save(e.currentTarget); }}>
              <Field label="Nom" required><Input name="name" defaultValue={p?.name} required /></Field>
              <Field label="Catégorie" required><Select name="categoryId" defaultValue={p?.categoryId}>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
              <Field label="Description"><Textarea name="description" defaultValue={p?.description} /></Field>
              <div>
                <p className="label">Prix par pays (FCFA) — laisser vide pour ne pas proposer</p>
                <div className="space-y-2">
                  {COUNTRIES.map((c) => (
                    <div key={c.code} className="flex items-center gap-3"><Flag code={c.code} /><span className="w-14 text-sm">{c.name}</span>
                      <Input name={`price_${c.code}`} defaultValue={p?.prices[c.code] ?? ''} inputMode="numeric" className="h-9 num" /></div>
                  ))}
                </div>
              </div>
              <p className="text-xs text-ink-subtle">Toute modification de prix est historisée dans le journal d'audit.</p>
              {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
              <div className="grid grid-cols-2 gap-2">
                {p && <Button type="button" variant="secondary" className="text-danger" disabled={busy} onClick={toggle}>{p.active ? 'Retirer' : 'Réactiver'}</Button>}
                <Button type="submit" disabled={busy} className={p ? '' : 'col-span-2'}>{busy ? 'Enregistrement…' : 'Enregistrer'}</Button>
              </div>
             </form>
            </CardBody>
          )}
        </Card>
      </div>
    </>
  );
}
