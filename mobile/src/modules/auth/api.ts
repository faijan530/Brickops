import { apiRequest } from '@/core/api/client';
import type { AuthSessionResult, LoginInput, PublicPlan, RegisterInput } from './types';

export type OwnSession = {
  id: string;
  status: string;
  currentSession: boolean;
  deviceSummary: string;
  activePlant: { id: string; name: string; status: string } | null;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  revokedAt: string | null;
};

export const authApi = {
  login: (input: LoginInput) => apiRequest<AuthSessionResult>('/auth/login', {
    method: 'POST', auth: false, body: JSON.stringify(input)
  }),
  register: (input: RegisterInput) => apiRequest<AuthSessionResult>('/auth/register', {
    method: 'POST', auth: false, body: JSON.stringify(input)
  }),
  forgotPassword: (mobile: string) => apiRequest<Record<string, never>>('/auth/forgot-password', {
    method: 'POST', auth: false, body: JSON.stringify({ mobile })
  }),
  resetPassword: (input: { mobile: string; code: string; newPassword: string }) => apiRequest<Record<string, never>>('/auth/reset-password', {
    method: 'POST', auth: false, body: JSON.stringify(input)
  }),
  logout: (sessionId: string) => apiRequest<Record<string, never>>('/auth/logout', {
    method: 'POST', body: JSON.stringify({ sessionId })
  }),
  getActivePlant: () => apiRequest<{
    activePlantId: string | null;
    plant: { id: string; name: string; isDefault: boolean; timezone?: string | null } | null;
    plantReselectionRequired: boolean;
  }>('/auth/session/active-plant'),
  listSessions: () => apiRequest<OwnSession[]>('/auth/sessions'),
  revokeSession: (sessionId: string) => apiRequest<{
    id: string;
    revoked: true;
    alreadyInactive: boolean;
    currentSession: boolean;
  }>(`/auth/sessions/${sessionId}/revoke`, { method: 'POST', body: JSON.stringify({}) }),
  revokeOtherSessions: () => apiRequest<{ revokedCount: number; currentSessionId: string }>(
    '/auth/sessions/revoke-others',
    { method: 'POST', body: JSON.stringify({}) }
  ),
  setActivePlant: (activePlantId: string) => apiRequest<{
    activePlantId: string;
    plant: { id: string; name: string; isDefault: boolean; timezone?: string | null };
    plantReselectionRequired: false;
  }>('/auth/session/active-plant', {
    method: 'PUT',
    body: JSON.stringify({ activePlantId })
  }),
  publicPlans: () => apiRequest<PublicPlan[]>('/subscription/plans/public', { auth: false })
};
