export type AppApiErrorKind =
  | 'NETWORK'
  | 'TIMEOUT'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'VALIDATION'
  | 'CONFLICT'
  | 'SERVER'
  | 'UNKNOWN';

export type AppApiError = {
  kind: AppApiErrorKind;
  status?: number;
  code?: string;
  message: string;
  fieldErrors?: Record<string, string>;
  retryable: boolean;
};

export function classifyHttpStatus(status: number): Pick<AppApiError, 'kind' | 'retryable'> {
  if (status === 401) return { kind: 'UNAUTHORIZED', retryable: false };
  if (status === 403) return { kind: 'FORBIDDEN', retryable: false };
  if (status === 409) return { kind: 'CONFLICT', retryable: false };
  if (status === 400 || status === 422) return { kind: 'VALIDATION', retryable: false };
  if (status >= 500) return { kind: 'SERVER', retryable: true };
  return { kind: 'UNKNOWN', retryable: false };
}

export function isRetryableMethod(method: string, idempotencyKey?: string): boolean {
  const normalized = method.toUpperCase();
  if (normalized === 'GET' || normalized === 'HEAD' || normalized === 'OPTIONS') return true;
  return Boolean(idempotencyKey);
}

export function friendlyApiMessage(message?: string, code?: string): string {
  const raw = (message ?? '').trim();
  const lower = raw.toLowerCase();

  if (code === 'SALE_HAS_ACTIVE_PAYMENT' || code === 'PURCHASE_HAS_ACTIVE_PAYMENT' || (lower.includes('active payment') && lower.includes('reverse'))) {
    return 'This transaction has a recorded payment. Please reverse the payment first from payments history before cancelling or deleting.';
  }
  if (code === 'SALE_HAS_ACTIVE_ADVANCE_SETTLEMENT' || code === 'PURCHASE_HAS_ACTIVE_ADVANCE_SETTLEMENT' || (lower.includes('advance') && lower.includes('reverse'))) {
    return 'This transaction has active advance usage. Please reverse the advance settlement first before cancelling.';
  }
  if (code === 'PLANT_ACCESS_FORBIDDEN' || (lower.includes('not authorized') && lower.includes('plant'))) {
    return 'You do not have access to sales/settings for this plant. Please switch plant or contact your administrator.';
  }
  if (code === 'FORBIDDEN' || lower.includes('insufficient permissions') || lower.includes('forbidden')) {
    return 'You do not have permission to view or manage these settings. Only Owner or Manager roles can access this.';
  }

  if (code === 'GSTIN_INVALID' || code === 'CUSTOMER_GSTIN_INVALID' || (lower.includes('gstin') && lower.includes('checksum'))) {
    return 'GSTIN looks incorrect. Enter the 15-character GSTIN exactly as shown on the GST certificate.';
  }
  if (code === 'GSTIN_STATE_MISMATCH' || (lower.includes('gstin') && lower.includes('state') && (lower.includes('does not match') || lower.includes('must match')))) {
    return 'This GSTIN does not match the selected state. Check the GSTIN or choose the correct state.';
  }
  if (lower.includes('state is required') && lower.includes('gstin')) {
    return 'Please select the customer state when entering a GSTIN.';
  }
  if (code === 'GST_PLACE_OF_SUPPLY_REQUIRED' || (lower.includes('place of supply') && lower.includes('required'))) {
    return "Customer state is required for GST billing. Add the customer's state and try again.";
  }
  if (code === 'GST_REGISTRATION_REQUIRED' || (lower.includes('gst registration') && (lower.includes('required') || lower.includes('not configured')))) {
    return 'GST billing is not ready for this plant. Complete GST & Tax Settings first.';
  }
  if (code === 'GST_ITEM_TAX_PROFILE_REQUIRED') {
    return 'GST details are missing for this item. Open GST & Tax Settings and add its HSN and GST rate.';
  }
  if (code === 'GST_NON_GST_ITEM_REQUIRES_NON_GST_INVOICE') {
    return 'This item is marked Non-GST, so it cannot be added to a GST bill. Use Non-GST billing or update its tax settings.';
  }
  if (code === 'GST_HSN_INVALID' || (lower.includes('hsn') && (lower.includes('invalid') || lower.includes('4 to 8')))) {
    return 'HSN looks incorrect. Enter the 4 to 8 digit HSN applicable to this item.';
  }
  if (code === 'GST_RATE_INVALID' || (lower.includes('gst rate') && lower.includes('between'))) {
    return 'GST rate looks incorrect. Check the item GST settings and try again.';
  }
  if (code === 'SALE_QUANTITY_INVALID') return 'Enter a quantity greater than zero.';
  if (code === 'SALE_RATE_INVALID') return 'Enter a valid selling rate.';
  if (code === 'SALE_STOCK_INSUFFICIENT' || lower.includes('insufficient stock')) return raw || 'Not enough stock is available for this sale.';
  if (code === 'CUSTOMER_DUPLICATE_GSTIN') return 'This GSTIN is already linked to another customer.';
  if (code === 'CUSTOMER_DUPLICATE_MOBILE') return 'This mobile number is already linked to another customer.';
  if (lower.includes('mobile') && (lower.includes('10') || lower.includes('invalid'))) return 'Please enter a valid 10-digit mobile number.';
  if (lower.includes('payment method') && lower.includes('required')) return 'Please choose how the payment was received.';
  if (lower.includes('cashier') && lower.includes('required')) return 'Please select the cashier/collector for the received amount.';

  if (raw && raw !== 'BrickOps request failed.') return raw;
  return "We couldn't complete this action. Please check the details and try again.";
}
