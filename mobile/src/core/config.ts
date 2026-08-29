import { z } from 'zod';

const apiBaseUrlSchema = z
  .string()
  .url()
  .refine(
    (value) =>
      value.startsWith('https://') ||
      (typeof __DEV__ !== 'undefined' && Boolean(__DEV__)) ||
      process.env.NODE_ENV !== 'production' ||
      value.startsWith('http://localhost') ||
      value.startsWith('http://127.0.0.1') ||
      value.startsWith('http://10.0.2.2'),
    'BrickOps API URL must use HTTPS in production'
  )
  .transform((value) => value.replace(/\/+$/, ''))
  .refine((value) => value.endsWith('/api/v1'), 'BrickOps API URL must end with /api/v1');

const schema = z.object({
  apiBaseUrl: apiBaseUrlSchema
});

export type AppConfig = z.infer<typeof schema>;

let cachedConfig: AppConfig | null = null;

export function getAppConfig(): AppConfig {
  if (cachedConfig) return cachedConfig;
  cachedConfig = schema.parse({
    apiBaseUrl:
      process.env.EXPO_PUBLIC_API_BASE_URL ||
      'https://brick-ops-backend-release-phase-2.onrender.com/api/v1'
  });
  return cachedConfig;
}
