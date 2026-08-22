export type SyncFailureKind = 'UNAUTHORIZED' | 'FORBIDDEN' | 'VALIDATION' | 'CONFLICT' | 'NETWORK' | 'TIMEOUT' | 'SERVER' | 'UNKNOWN';
export type SyncFailureDisposition = 'AUTH_REQUIRED' | 'RETRY' | 'NEEDS_ATTENTION';

export function classifySyncFailure(input: { kind?: string; retryable?: boolean }): SyncFailureDisposition {
  switch (input.kind as SyncFailureKind | undefined) {
    case 'UNAUTHORIZED': return 'AUTH_REQUIRED';
    case 'FORBIDDEN':
    case 'VALIDATION':
    case 'CONFLICT': return 'NEEDS_ATTENTION';
    case 'NETWORK':
    case 'TIMEOUT':
    case 'SERVER': return input.retryable === false ? 'NEEDS_ATTENTION' : 'RETRY';
    default: return input.retryable ? 'RETRY' : 'NEEDS_ATTENTION';
  }
}

export function retryDelayMs(retryCountAfterFailure: number): number {
  const attempt = Math.max(1, Math.min(retryCountAfterFailure, 7));
  return Math.min(15_000 * 2 ** (attempt - 1), 15 * 60_000);
}

export function nextRetryAt(retryCountAfterFailure: number, nowMs = Date.now()): string {
  return new Date(nowMs + retryDelayMs(retryCountAfterFailure)).toISOString();
}
