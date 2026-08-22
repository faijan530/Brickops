type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

export function unwrapApiPayload<T>(payload: unknown): T {
  if (isRecord(payload) && payload.success === true && 'data' in payload) {
    return payload.data as T;
  }
  return payload as T;
}

export function extractApiError(payload: unknown): { message: string; code?: string } {
  if (!isRecord(payload)) return { message: 'BrickOps request failed.' };

  const nestedError = isRecord(payload.error) ? payload.error : null;
  const messageCandidates = [payload.message, nestedError?.userMessage, nestedError?.message];
  const message = messageCandidates.find((value): value is string => typeof value === 'string' && value.trim().length > 0);

  const codeCandidates = [payload.errorCode, nestedError?.code, payload.code];
  const code = codeCandidates.find((value): value is string => typeof value === 'string' && value.trim().length > 0);

  return code
    ? { message: message ?? 'BrickOps request failed.', code }
    : { message: message ?? 'BrickOps request failed.' };
}
