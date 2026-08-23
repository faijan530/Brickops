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
