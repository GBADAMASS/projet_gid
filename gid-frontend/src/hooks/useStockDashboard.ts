/** Hook pour charger les données du dashboard stock depuis l'API. */

import { useEffect, useState } from 'react';
import { stockApi } from '@/lib/stock-api';
import type { CountryCode } from '@/types/domain';
import type {
  StockMovement,
  StockTransfer,
  InventoryCount,
  Reservation,
  Warehouse,
} from '@/types/stock';

export interface StockDashboardData {
  warehouses: Warehouse[];
  kpi: {
    stock_value: number;
    ruptures: number;
    sous_seuil: number;
    transfers_in_transit: number;
    reservations_pending: number;
  };
  to_treat: {
    expired_reservations: Reservation[];
    expiring_reservations: Reservation[];
    transfers: StockTransfer[];
    inventories: InventoryCount[];
  };
  movements: StockMovement[];
}

export function useStockDashboard(scope: CountryCode | 'ALL', warehouseId?: string) {
  const [data, setData] = useState<StockDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);

    stockApi
      .dashboard({ scope, warehouse_id: warehouseId })
      .then((res) => {
        setData(res);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Error loading stock dashboard:', err);
        setError('Impossible de charger les données du tableau de bord');
        setLoading(false);
      });
  }, [scope, warehouseId]);

  return { data, loading, error };
}
