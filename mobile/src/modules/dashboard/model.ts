import type { DashboardOverview } from './api';

export type DashboardCardModel = {
  key: string;
  value: number;
  money: boolean;
  secondary?: string;
  changePct?: number | null;
  comparisonLabel?: string;
};

export function buildDashboardCards(overview: DashboardOverview): DashboardCardModel[] {
  const cards: DashboardCardModel[] = [];
  if (overview.operational) {
    cards.push({
      key: 'production',
      value: overview.operational.production.quantity,
      money: false,
      secondary: `${overview.operational.production.count}`,
      changePct: overview.operational.production.changePct ?? 0
    });
    cards.push({
      key: 'finishedStock',
      value: overview.operational.finishedStock.availableQuantity,
      money: false,
      secondary: `${overview.operational.finishedStock.itemCount}`,
      changePct: 0
    });
    cards.push({
      key: 'lowStock',
      value: overview.operational.rawMaterialStock.lowStockCount,
      money: false,
      changePct: 0
    });
    if (overview.operational.labour) {
      cards.push({
        key: 'labourCost',
        value: overview.operational.labour.workCost,
        money: true,
        changePct: overview.operational.labour.changePct ?? 0
      });
      cards.push({
        key: 'labourOutstanding',
        value: overview.operational.labour.outstanding,
        money: true,
        changePct: 0
      });
    }
  }
  if (overview.financial) {
    cards.push({
      key: 'sales',
      value: overview.financial.sales.amount,
      money: true,
      secondary: `${overview.financial.sales.count}`,
      changePct: overview.financial.sales.changePct ?? 0
    });
    cards.push({
      key: 'collections',
      value: overview.financial.customerCollections.amount,
      money: true,
      changePct: overview.financial.customerCollections.changePct ?? 0
    });
    cards.push({
      key: 'customerDue',
      value: overview.financial.customerDue.amount,
      money: true,
      changePct: 0
    });
    cards.push({
      key: 'vendorPayable',
      value: overview.financial.vendorPayable.amount,
      money: true,
      changePct: 0
    });
    cards.push({
      key: 'purchases',
      value: overview.financial.purchases.amount,
      money: true,
      changePct: overview.financial.purchases.changePct ?? 0
    });
    cards.push({
      key: 'expenses',
      value: overview.financial.expenses.amount,
      money: true,
      changePct: overview.financial.expenses.changePct ?? 0
    });
    if (overview.financial.cashier) {
      cards.push({
        key: 'cashier',
        value: overview.financial.cashier.accountableBalance,
        money: true,
        changePct: 0
      });
    }
  }
  return cards;
}

const rolePriority: Record<string, string[]> = {
  supervisor: ['production','finishedStock','lowStock','labourCost','labourOutstanding','sales','purchases'],
  accountant: ['collections','customerDue','vendorPayable','cashier','expenses','sales','purchases','labourOutstanding'],
  owner: ['sales','collections','customerDue','vendorPayable','production','finishedStock','expenses','purchases','labourOutstanding','cashier','lowStock','labourCost'],
  manager: ['production','sales','collections','customerDue','vendorPayable','finishedStock','expenses','purchases','lowStock','labourOutstanding','cashier','labourCost']
};

export function orderDashboardCards(cards: DashboardCardModel[], roleName?: string | null): DashboardCardModel[] {
  const priority = rolePriority[(roleName ?? 'owner').toLowerCase()] ?? rolePriority['owner'] ?? [];
  const rank = new Map(priority.map((key, index) => [key, index]));
  return [...cards].sort((left, right) => (rank.get(left.key) ?? 99) - (rank.get(right.key) ?? 99));
}

export function isValidCustomPeriod(period: string, dateFrom: string, dateTo: string): boolean {
  return period !== 'CUSTOM' || (/^\d{4}-\d{2}-\d{2}$/.test(dateFrom) && /^\d{4}-\d{2}-\d{2}$/.test(dateTo) && dateFrom <= dateTo);
}

