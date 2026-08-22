import { apiRequest } from '@/core/api/client';
import type { AuthSessionResult, LoginInput, PublicPlan, RegisterInput } from './types';

export const authApi = {
  login: (input: LoginInput) => apiRequest<AuthSessionResult>('/auth/login', {
    method: 'POST', auth: false, body: JSON.stringify(input)
  }),
  register: (input: RegisterInput) => apiRequest<AuthSessionResult>('/auth/register', {
    method: 'POST', auth: false, body: JSON.stringify(input)
  }),
  logout: (sessionId: string) => apiRequest<Record<string, never>>('/auth/logout', {
    method: 'POST', body: JSON.stringify({ sessionId })
  }),
  publicPlans: () => apiRequest<PublicPlan[]>('/subscription/plans/public', { auth: false })
};
