import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, DataTable, Field, Flag, Input, Notice, PageHeader, Select, Textarea } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { ApiError, askReason } from '@/lib/api';
import { catalogApi, type ArticleOut, type ArticleTypeOut, type FamilyOut } from '@/lib/catalog-api';
import { countryOf } from '@/data/store';
import { fcfa } from '@/lib/format';

/**
 * Écran 41 — Catalogue & prix par pays (module CAT) : création, modification, champs dynamiques par type, retrait audité.
 */
export default function CatalogPage() {
  const { user, scope, refresh, dataVersion } = useApp();
  const activeCountry = scope === 'ALL' ? user.country : scope;
  const [articles, setArticles] = useState<ArticleOut[]>([]);
  const [families, setFamilies] = useState<FamilyOut[]>([]);
  const [types, setTypes] = useState<ArticleTypeOut[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [typeCode, setTypeCode] = useState<string>('bien_durable');
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string }>();
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [arts, fams, tps] = await Promise.all([
        catalogApi.articles(),
        catalogApi.families(),
        catalogApi.articleTypes(),
      ]);
      setArticles(arts.items);
      setFamilies(fams);
      setTypes(tps);
    } catch {
      // Silencieux si mode démo sans API
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  const current = articles.find((x) => x.id === editing);
  const selectedType = types.find((t) => t.code === (current?.articleTypeCode ?? typeCode));
  const eligibleFamilies = families.filter((f) => f.articleTypeCode === (current?.articleTypeCode ?? typeCode));

  const save = async (form: HTMLFormElement) => {
    const f = new FormData(form);
    const fields: Record<string, unknown> = {};
    for (const fld of selectedType?.fields ?? []) {
      const raw = String(f.get(`field_${fld.key}`) ?? '').trim();
      if (raw !== '') {
        fields[fld.key] = fld.fieldType === 'number' || fld.fieldType === 'amount' ? Number(raw) : raw;
      }
    }
    const price = Number(String(f.get('salePrice') ?? '').replace(/\D/g, '')) || 0;
    setBusy(true);
    setMsg(undefined);
    try {
      if (current) {
        const reason = price !== current.salePrice ? askReason('Modification du prix de vente') : undefined;
        if (price !== current.salePrice && !reason) { setBusy(false); return; }
        const updated = await catalogApi.updateArticle(current.id, {
          name: String(f.get('name') ?? ''),
          description: String(f.get('description') ?? '') || null,
          familyId: String(f.get('familyId') ?? '') || null,
          salePrice: price,
          tracking: String(f.get('tracking') ?? 'aucun'),
          fields,
          reason,
        });
        setEditing(updated.id);
        setMsg({ tone: 'success', text: 'Article enregistré.' });
      } else {
        const created = await catalogApi.createArticle({
          code: String(f.get('code') ?? '').trim(),
          name: String(f.get('name') ?? '').trim(),
          description: String(f.get('description') ?? '') || null,
          articleTypeCode: typeCode,
          familyId: String(f.get('familyId') ?? '') || null,
          salePrice: price,
          tracking: String(f.get('tracking') ?? 'aucun') as 'aucun' | 'lot' | 'serie',
          fields,
        });
        setEditing(created.id);
        setMsg({ tone: 'success', text: 'Article ajouté au catalogue.' });
      }
      await load();
      await refresh();
    } catch (e) {
      setMsg({ tone: 'danger', text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : 'Erreur inattendue' });
    } finally {
      setBusy(false);
    }
  };

  const toggle = async () => {
    if (!current) return;
    const reason = current.active ? askReason(`Retirer « ${current.name} » du catalogue`) : 'Réactivation';
    if (!reason) return;
    setBusy(true);
    setMsg(undefined);
    try {
      await catalogApi.updateArticle(current.id, { active: !current.active, reason });
      await load();
      await refresh();
      setMsg({ tone: 'success', text: current.active ? 'Article retiré du catalogue.' : 'Article réactivé.' });
    } catch (e) {
      setMsg({ tone: 'danger', text: e instanceof ApiError ? e.message : 'Erreur inattendue' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title={<span className="flex items-center gap-2">Catalogue &amp; prix <Flag code={activeCountry} /></span>}
        subtitle={`Articles du catalogue multi-types — ${countryOf(activeCountry).name}`}
        actions={<Button icon={<Plus size={16} />} onClick={() => { setEditing('new'); setMsg(undefined); }}>Ajouter un article</Button>}
      />
      <div className="grid gap-5 xl:grid-cols-[1fr_400px]">
        <Card>
          <DataTable
            rows={articles}
            rowKey={(x) => x.id}
            onRowClick={(x) => { setEditing(x.id); setTypeCode(x.articleTypeCode); setMsg(undefined); }}
            selectedKey={editing ?? undefined}
            columns={[
              {
                key: 'n',
                header: 'Article',
                render: (x) => (
                  <div>
                    <p className="font-medium">{x.name}</p>
                    <p className="text-xs text-ink-subtle">{x.code} · {families.find((f) => f.id === x.familyId)?.name ?? x.articleTypeCode}</p>
                  </div>
                ),
              },
              { key: 'p', header: 'Prix de vente', align: 'right', render: (x) => <span className="num font-medium">{fcfa(x.salePrice)}</span> },
              { key: 't', header: 'Suivi', render: (x) => <span className="text-xs text-ink-muted">{x.tracking}</span> },
              {
                key: 's',
                header: 'Statut',
                render: (x) => x.active ? <Badge tone="success">{x.status}</Badge> : <Badge>Retiré</Badge>,
              },
            ]}
          />
        </Card>
        <Card className="h-fit xl:sticky xl:top-24">
          <CardHeader title={editing === 'new' ? 'Nouvel article' : current ? 'Modifier l’article' : 'Sélectionnez un article'} />
          {editing && (
            <CardBody>
              <form className="space-y-4" key={`${editing}-${current?.updatedAt ?? typeCode}`} onSubmit={(e) => { e.preventDefault(); void save(e.currentTarget); }}>
                {!current && (
                  <>
                    <Field label="Code article" required><Input name="code" placeholder="ART-001" required /></Field>
                    <Field label="Type d'article" required>
                      <Select value={typeCode} onChange={(e) => setTypeCode(e.target.value)}>
                        {types.map((t) => <option key={t.code} value={t.code}>{t.label}</option>)}
                      </Select>
                    </Field>
                  </>
                )}
                <Field label="Nom" required><Input name="name" defaultValue={current?.name} required /></Field>
                <Field label="Famille">
                  <Select name="familyId" defaultValue={current?.familyId ?? ''}>
                    <option value="">Aucune famille</option>
                    {eligibleFamilies.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </Select>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Prix (FCFA)" required><Input name="salePrice" defaultValue={current?.salePrice ?? ''} inputMode="numeric" className="num" required /></Field>
                  <Field label="Suivi">
                    <Select name="tracking" defaultValue={current?.tracking ?? 'aucun'}>
                      <option value="aucun">Aucun</option>
                      <option value="lot">Lot</option>
                      <option value="serie">Série / IMEI</option>
                    </Select>
                  </Field>
                </div>
                {(selectedType?.fields ?? []).map((fld) => (
                  <Field key={fld.key} label={fld.label} required={fld.required}>
                    {fld.fieldType === 'select' && fld.options ? (
                      <Select name={`field_${fld.key}`} defaultValue={String(current?.fields?.[fld.key] ?? '')} required={fld.required}>
                        <option value="">Choisir…</option>
                        {fld.options.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                      </Select>
                    ) : (
                      <Input
                        name={`field_${fld.key}`}
                        type={fld.fieldType === 'date' ? 'date' : fld.fieldType === 'number' || fld.fieldType === 'amount' ? 'number' : 'text'}
                        defaultValue={String(current?.fields?.[fld.key] ?? '')}
                        required={fld.required}
                      />
                    )}
                  </Field>
                ))}
                <Field label="Description"><Textarea name="description" defaultValue={current?.description ?? ''} /></Field>
                {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
                <div className="grid grid-cols-2 gap-2">
                  {current && (
                    <Button type="button" variant="secondary" className="text-danger" disabled={busy} onClick={toggle}>
                      {current.active ? 'Retirer' : 'Réactiver'}
                    </Button>
                  )}
                  <Button type="submit" disabled={busy} className={current ? '' : 'col-span-2'}>
                    {busy ? 'Enregistrement…' : 'Enregistrer'}
                  </Button>
                </div>
              </form>
            </CardBody>
          )}
        </Card>
      </div>
    </>
  );
}
