import {
  clearSessionCredentials,
  readSessionCredentials,
  updateAccessToken
} from '@/core/auth/secure-session';
import { getAppConfig } from '@/core/config';
import { clearActivePlantPreference, writeActivePlantPreference } from '@/core/plant/plant-preference';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { extractApiError, unwrapApiPayload } from './envelope';
import { type AppApiError, classifyHttpStatus, friendlyApiMessage, isRetryableMethod } from './errors';

export type ApiRequestOptions = RequestInit & {
  timeoutMs?: number;
  idempotencyKey?: string;
  auth?: boolean;
};

type FetchResult = {
  response: Response;
  payload: unknown;
};

type RefreshEnvelope = {
  accessToken: string;
  activePlantId?: string | null;
  plantReselectionRequired?: boolean;
};

let refreshPromise: Promise<string | null> | null = null;

export class ApiRequestError extends Error {
  readonly userMessage: string;
  readonly code: string | undefined;
  readonly status: number | undefined;

  constructor(public readonly detail: AppApiError) {
    super(detail.message);
    this.name = 'ApiRequestError';
    this.userMessage = detail.message;
    this.code = detail.code;
    this.status = detail.status;
  }
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { apiBaseUrl } = getAppConfig();
  const { timeoutMs = 15_000, idempotencyKey, auth = true, ...requestInit } = options;
  const method = (requestInit.method ?? 'GET').toUpperCase();

  const makeAttempt = async (accessToken?: string): Promise<FetchResult> => {
    const headers = new Headers(requestInit.headers);
    headers.set('Accept', 'application/json');
    if (requestInit.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    if (idempotencyKey) headers.set('Idempotency-Key', idempotencyKey);
    if (auth && accessToken) headers.set('Authorization', `Bearer ${accessToken}`);

    return fetchJsonWithTimeout(`${apiBaseUrl}${normalizePath(path)}`, { ...requestInit, headers }, timeoutMs);
  };

  try {
    const credentials = auth ? await readSessionCredentials() : null;
    let result = await makeAttempt(credentials?.accessToken);

    if (auth && result.response.status === 401 && credentials?.refreshToken) {
      const refreshedAccessToken = await refreshAccessToken();
      if (refreshedAccessToken) {
        result = await makeAttempt(refreshedAccessToken);
      }
    }

    if (!result.response.ok) {
      const extracted = extractApiError(result.payload);
      if (result.response.status === 409 && extracted.code === 'ACTIVE_PLANT_RESELECTION_REQUIRED') {
        await clearActivePlantPreference();
        useAppStore.getState().setActivePlantId(null);
        useAuthAccessStore.getState().setPlantReselectionRequired(true);
      }
      throw toApiRequestError(result.response.status, result.payload);
    }

    return unwrapApiPayload<T>(result.payload);
  } catch (error) {
    if (error instanceof ApiRequestError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiRequestError({
        kind: 'TIMEOUT',
        message: 'This is taking longer than expected. Please try again.',
        retryable: isRetryableMethod(method, idempotencyKey)
      });
    }
    throw new ApiRequestError({
      kind: 'NETWORK',
      message: 'Unable to reach BrickOps. Check your internet connection and try again.',
      retryable: isRetryableMethod(method, idempotencyKey)
    });
  }
}

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const credentials = await readSessionCredentials();
    if (!credentials) return null;

    const { apiBaseUrl } = getAppConfig();
    const result = await fetchJsonWithTimeout(
      `${apiBaseUrl}/auth/refresh`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ refreshToken: credentials.refreshToken })
      },
      15_000
    );

    if (!result.response.ok) {
      if (result.response.status === 401) {
        await clearSessionCredentials();
        return null;
      }
      throw toApiRequestError(result.response.status, result.payload);
    }

    const refreshed = unwrapApiPayload<RefreshEnvelope>(result.payload);
    if (!refreshed?.accessToken) {
      await clearSessionCredentials();
      return null;
    }

    const persisted = await updateAccessToken(refreshed.accessToken);
    if (!persisted) return null;

    if (refreshed.activePlantId) {
      await writeActivePlantPreference(refreshed.activePlantId);
      useAppStore.getState().setActivePlantId(refreshed.activePlantId);
    } else {
      await clearActivePlantPreference();
      useAppStore.getState().setActivePlantId(null);
    }
    useAuthAccessStore.getState().setPlantReselectionRequired(
      Boolean(refreshed.plantReselectionRequired)
    );

    return refreshed.accessToken;
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

async function fetchJsonWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<FetchResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const text = await response.text();
    return { response, payload: text ? safeJsonParse(text) : null };
  } finally {
    clearTimeout(timeout);
  }
}

function toApiRequestError(status: number, payload: unknown): ApiRequestError {
  const classification = classifyHttpStatus(status);
  const extracted = extractApiError(payload);
  const friendly = friendlyApiMessage(extracted.message, extracted.code);
  const detail: AppApiError = {
    ...classification,
    status,
    message: friendly
  };
  if (extracted.code) detail.code = extracted.code;
  return new ApiRequestError(detail);
}

function normalizePath(path: string): string {
  return path.startsWith('/') ? path : `/${path}`;
}

function safeJsonParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}
