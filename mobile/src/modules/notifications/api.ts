import { apiRequest } from '@/core/api/client';

export type MobileNotification = {
  id: string;
  eventType: string;
  category: string;
  title: string;
  message: string;
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  mobilePath?: string | null;
  createdAt: string;
  readAt?: string | null;
};

export type MobileNotificationList = {
  rows: MobileNotification[];
  unreadCount: number;
  page: number;
  pageSize: number;
};

export const notificationsApi = {
  list: (status: 'all' | 'unread' = 'all') => apiRequest<MobileNotificationList>(`/notifications?status=${status}&page=1&pageSize=50`),
  markRead: (id: string) => apiRequest<{ id: string; read: boolean; unreadCount: number }>(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => apiRequest<{ updated: number; unreadCount: number }>('/notifications/mark-all-read', { method: 'POST' }),
  preferences: () => apiRequest<Array<{ category: string; inAppEnabled: boolean; pushEnabled: boolean; minimumPriority: string }>>('/notifications/preferences'),
  registerDevice: (input: { platform: 'ANDROID' | 'IOS'; provider: string; token: string }) => apiRequest<{ registered: boolean }>('/notifications/devices', { method: 'POST', body: JSON.stringify(input) }),
  disableDevice: (token: string) => apiRequest<{ disabled: boolean }>('/notifications/devices', { method: 'DELETE', body: JSON.stringify({ token }) })
};
