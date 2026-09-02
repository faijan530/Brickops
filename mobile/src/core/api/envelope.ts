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
  if (!isRecord(payload)) {
    if (typeof payload === 'string' && payload.trim().length > 0) {
      const str = payload.trim();
      if (str.includes('<html') || str.includes('<!DOCTYPE') || str.includes('<pre>')) {
        const preMatch = str.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i);
        if (preMatch && preMatch[1]) {
          const preText = preMatch[1].replace(/<[^>]+>/g, '').trim();
          if (preText.startsWith('Cannot POST') || preText.startsWith('Cannot GET')) {
            return {
              message: 'This server feature is currently updating or endpoint is not available.',
              code: 'ENDPOINT_NOT_FOUND',
            };
          }
          return { message: preText };
        }
        const titleMatch = str.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        if (titleMatch && titleMatch[1]) {
          return { message: titleMatch[1].replace(/<[^>]+>/g, '').trim() };
        }
        return { message: 'Server endpoint returned an HTML response instead of JSON.' };
      }
      return { message: str };
    }
    return { message: 'BrickOps request failed.' };
  }

  const nestedError = isRecord(payload.error) ? payload.error : null;
  const errorString = typeof payload.error === 'string' && payload.error.trim().length > 0 ? payload.error.trim() : null;

  const arrayMessage = Array.isArray(payload.errors) && payload.errors.length > 0
    ? (typeof payload.errors[0] === 'string' ? payload.errors[0] : isRecord(payload.errors[0]) && typeof payload.errors[0].message === 'string' ? payload.errors[0].message : null)
    : null;

  const messageCandidates = [
    payload.message,
    nestedError?.userMessage,
    nestedError?.message,
    errorString,
    arrayMessage,
    payload.detail,
    payload.msg,
    payload.userMessage,
  ];

  const message = messageCandidates.find(
    (value): value is string => typeof value === 'string' && value.trim().length > 0
  );

  const codeCandidates = [
    payload.errorCode,
    nestedError?.code,
    payload.code,
    isRecord(payload.error) && typeof payload.error.code === 'string' ? payload.error.code : undefined,
  ];

  const code = codeCandidates.find(
    (value): value is string => typeof value === 'string' && value.trim().length > 0
  );

  return code
    ? { message: message ?? 'BrickOps request failed.', code }
    : { message: message ?? 'BrickOps request failed.' };
}
