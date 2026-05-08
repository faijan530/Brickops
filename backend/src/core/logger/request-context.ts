import { AsyncLocalStorage } from "node:async_hooks";

export interface RequestContextValue {
  requestId: string;
  traceId: string;
  spanId: string;
  tenantId?: string;
  userId?: string;
}

const requestContextStorage = new AsyncLocalStorage<RequestContextValue>();

export const runWithRequestContext = (context: RequestContextValue, callback: () => void): void => {
  requestContextStorage.run(context, callback);
};

export const getRequestContext = (): RequestContextValue | undefined => requestContextStorage.getStore();

export const updateRequestContext = (patch: Partial<RequestContextValue>): void => {
  const current = requestContextStorage.getStore();
  if (!current) return;

  Object.assign(current, patch);
};