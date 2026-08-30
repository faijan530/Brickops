export type ActionCategory =
  | 'customerDue'
  | 'vendorPayable'
  | 'labourOutstanding'
  | 'lowStock'
  | 'alert'
  | 'recentSales'
  | 'recentPurchases'
  | 'recentCollections'
  | 'recentVendorPayments'
  | string;

export interface ActionNavigationContext {
  category: ActionCategory;
  entityId?: string | null | undefined;
  plantId?: string | null | undefined;
  saleId?: string | null | undefined;
  customerId?: string | null | undefined;
  vendorId?: string | null | undefined;
  labourId?: string | null | undefined;
}

export interface ActionResolvedRoute {
  pathname: string;
  params?: Record<string, string>;
}

/**
 * Resolves the destination route for an Action Center item.
 * Always routes to the entity-specific action/payment screen if the ID exists.
 * Returns null or safe module hub if unsupported.
 */
export function resolveActionCenterDestination(
  context: ActionNavigationContext
): ActionResolvedRoute | null {
  const { category, entityId, customerId, vendorId, labourId, saleId } = context;

  switch (category) {
    case 'customerDue': {
      const cId = customerId || entityId;
      if (cId) {
        return { pathname: `/customers/${cId}/payment` };
      }
      return { pathname: '/customers' };
    }

    case 'vendorPayable': {
      const vId = vendorId || entityId;
      if (vId) {
        return { pathname: `/vendors/${vId}/payment` };
      }
      return { pathname: '/vendors' };
    }

    case 'labourOutstanding': {
      const lId = labourId || entityId;
      if (lId) {
        return { pathname: `/labour/${lId}` };
      }
      return { pathname: '/labour' };
    }

    case 'lowStock': {
      return { pathname: '/inventory/low-stock' };
    }

    case 'alert': {
      return { pathname: '/reports' };
    }

    case 'recentSales': {
      const sId = saleId || entityId;
      if (sId) {
        return { pathname: `/sales/${sId}` };
      }
      return { pathname: '/sales' };
    }

    case 'recentPurchases': {
      return { pathname: '/inventory/purchase' };
    }

    case 'recentCollections': {
      const cId = customerId || entityId;
      if (cId) {
        return { pathname: `/customers/${cId}/payment` };
      }
      return { pathname: '/customers' };
    }

    case 'recentVendorPayments': {
      const vId = vendorId || entityId;
      if (vId) {
        return { pathname: `/vendors/${vId}/payment` };
      }
      return { pathname: '/vendors' };
    }

    default: {
      if (process.env.NODE_ENV === 'development') {
        console.warn(`[ActionCentre] Unsupported action category: ${category}`);
      }
      return null;
    }
  }
}

const OFFSET_MS = 330 * 60 * 1000; // Asia/Kolkata UTC+5:30

export function getLocalDateString(d: Date): string {
  const shifted = new Date(d.getTime() + OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function classifyDateStatus(dateInput?: string | Date | null): {
  statusType: 'overdue' | 'today' | 'upcoming';
  dateStr: string;
} {
  if (!dateInput) {
    return { statusType: 'overdue', dateStr: '-' };
  }
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) {
    return { statusType: 'overdue', dateStr: '-' };
  }

  const targetDateStr = getLocalDateString(d);
  const todayStr = getLocalDateString(new Date());

  if (targetDateStr < todayStr) {
    return { statusType: 'overdue', dateStr: targetDateStr };
  }
  if (targetDateStr === todayStr) {
    return { statusType: 'today', dateStr: targetDateStr };
  }
  return { statusType: 'upcoming', dateStr: targetDateStr };
}

