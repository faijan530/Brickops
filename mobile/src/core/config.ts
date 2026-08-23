import { z } from 'zod';

const apiBaseUrlSchema = z
  .string()
  .url()
  .refine((value) => value.startsWith('https://'), 'BrickOps API URL must use HTTPS')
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
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://api.example.invalid/api/v1'
  });
  return cachedConfig;
}
