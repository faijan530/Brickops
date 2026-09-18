import { useEffect } from 'react';
import { useAuthAccessStore } from '@/core/auth/access-state';
import {
  configureForegroundNotificationHandling,
  handleLastNotificationResponse,
  installNotificationResponseListener,
  installPushTokenRefreshListener,
  registerExpoPushDevice,
} from './push';

export function PushNotificationsGate() {
  const mode = useAuthAccessStore((state) => state.mode);

  useEffect(() => {
    configureForegroundNotificationHandling();
  }, []);

  useEffect(() => {
    if (mode !== 'OPERATIONAL') return undefined;

    const responseSubscription = installNotificationResponseListener();
    const tokenSubscription = installPushTokenRefreshListener();
    void registerExpoPushDevice();
    void handleLastNotificationResponse();

    return () => {
      responseSubscription.remove();
      tokenSubscription.remove();
    };
  }, [mode]);

  return null;
}
