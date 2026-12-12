import { Link } from 'react-router-dom';
import { Building2, MapPin, Truck, Warehouse } from 'lucide-react';
import { Badge, Card, CardBody, CardHeader, Kpi, PageHeader, Progress } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { LOCATIONS, STOCK_ITEMS, WAREHOUSES, occupancy, stockValue, unitsIn } from '@/data/stock';
import { stockApi } from '@/lib/stock-api';
import { fcfa, num, pct } from '@/lib/format';
import { cn } from '@/lib/cn';
import { useEffect, useState } from 'react';

const KIND_LABEL: Record<string, string> = { central: 'Entrepôt central', agence: 'Dépôt d\u2019agence', vehicule: 'Véhicule mobile' };
const KIND_ICON: Record<string, any> = { central: Warehouse, agence: Building2, vehicule: Truck };

// Variable d'environnement pour activer l'API (false par défaut pour ne pas casser l'UI existante)
const USE_STOCK_API = import.meta.env.VITE_USE_STOCK_API === 'true';

/** Écran 82 — Entrepôts & emplacements (module M, assistant 5). */
export default function StockWarehousesPage() {
  const { scope } = useApp();
  const [apiWarehouses, setApiWarehouses] = useState<any[] | null>(null);

  // Charger les données depuis l'API si activé
  useEffect(() => {
    if (!USE_STOCK_API) return;

    stockApi
      .warehouses({ scope })
      .then((res) => {
        setApiWarehouses(res);
      })
      .catch((err) => {
        console.error('Error loading warehouses:', err);
      });
  }, [scope]);

  // Utiliser les données de l'API ou les données mockées
  const whs = USE_STOCK_API
    ? (apiWarehouses || [])
    : WAREHOUSES.filter((w) => scope === 'ALL' || w.country === scope);

  const totalUnits = whs.reduce((a, w) => a + (w.units || unitsIn(w.id)), 0);

  return (
    <>
      <PageHeader title="Entrepôts & emplacements" subtitle="Structure de stockage par pays — central, dépôts d'agence, véhicules" />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Entrepôts" value={whs.filter((w) => w.kind === 'central').length} hint="Un par pays" icon={<Warehouse size={16} />} />
        <Kpi label="Dépôts d'agence" value={whs.filter((w) => w.kind === 'agence').length} />
        <Kpi label="Véhicules" value={whs.filter((w) => w.kind === 'vehicule').length} hint="Emplacements mobiles" icon={<Truck size={16} />} />
        <Kpi label="Unités stockées" value={num(totalUnits)} />
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {whs.map((w) => {
          const Icon = KIND_ICON[w.kind];
          const units = unitsIn(w.id);
          const occ = occupancy(w);
          const itemsHere = STOCK_ITEMS.filter((i) => (i.levels[w.id]?.physical ?? 0) > 0);
          const locs = LOCATIONS.filter((l) => l.warehouseId === w.id);
          return (
            <Card key={w.id} className={cn(w.isMobile && 'border-dashed')}>
              <CardHeader
                title={<span className="flex items-center gap-2"><Icon size={15} className="text-action" />{w.name}</span>}
                subtitle={w.address}
                action={<Badge tone={w.kind === 'central' ? 'info' : w.kind === 'agence' ? 'neutral' : 'warning'}>{KIND_LABEL[w.kind]}</Badge>}
              />
              <CardBody>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-ink-muted">Occupation</span>
                  <span className="num text-ink-subtle">{num(units)} / {num(w.capacity ?? 0)} u. · {pct(occ)}</span>
                </div>
                <Progress value={occ} tone={occ > 90 ? 'danger' : occ > 70 ? 'warning' : 'action'} size="sm" className="mb-4" />

                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-lg bg-surface-muted px-3 py-2">
                    <p className="text-xs text-ink-subtle">Articles</p>
                    <p className="num font-semibold">{itemsHere.length}</p>
                  </div>
                  <div className="rounded-lg bg-surface-muted px-3 py-2">
                    <p className="text-xs text-ink-subtle">Valeur (coût)</p>
                    <p className="num font-semibold">{fcfa(stockValue(w.country, w.id))}</p>
                  </div>
                </div>

                {locs.length > 0 && (
                  <div className="mt-4">
                    <p className="mb-1.5 flex items-center gap-1 text-xs font-medium text-ink-subtle"><MapPin size={12} /> Emplacements</p>
                    <div className="space-y-1.5">
                      {Object.entries(
                        locs.reduce<Record<string, typeof locs>>((acc, l) => {
                          const aisle = l.code.split('-')[0];
                          (acc[aisle] ??= []).push(l);
                          return acc;
                        }, {}),
                      ).map(([aisle, aisleLocs]) => (
                        <div key={aisle} className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="w-14 shrink-0 font-semibold text-ink-subtle">Allée {aisle}</span>
                          {Object.entries(
                            aisleLocs.reduce<Record<string, typeof aisleLocs>>((acc, l) => {
                              const shelf = l.code.split('-').slice(0, 2).join('-');
                              (acc[shelf] ??= []).push(l);
                              return acc;
                            }, {}),
                          ).map(([shelf, shelfLocs]) => (
                            <span key={shelf} className="inline-flex items-center gap-1 rounded-md border border-line bg-white px-2 py-1">
                              <span className="text-ink-subtle">R{shelf.split('-')[1]}</span>
                              {shelfLocs.map((l) => (
                                <Link key={l.id} to={`/stock/articles?wh=${w.id}`}
                                  title={`${l.code} — ${l.label}`}
                                  className="num font-medium text-ink-muted hover:text-action">
                                  C{l.code.split('-')[2]}
                                </Link>
                              ))}
                            </span>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {w.isMobile && <p className="mt-3 text-xs text-warning-ink">Position itinérante — le stock embarqué bouge avec la tournée.</p>}
              </CardBody>
            </Card>
          );
        })}
      </div>
    </>
  );
}
