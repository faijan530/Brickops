import Constants from 'expo-constants';
import type * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { telemetry } from '@/core/telemetry/telemetry';
import { notificationsApi } from './api';

import {
  IMPORTANT_NOTIFICATION_CHANNEL,
  URGENT_NOTIFICATION_CHANNEL,
  PUSH_TOKEN_STORAGE_KEY,
  PUSH_TOKEN_REGISTERED_AT_KEY,
  isSafeMobileNotificationPath,
  isValidNotificationId,
  shouldRequestPermission,
  shouldRegisterPushToken,
  notificationChannelForPriority,
  handleTokenDisableSafe
} from './push-policy';

export {
  IMPORTANT_NOTIFICATION_CHANNEL,
  URGENT_NOTIFICATION_CHANNEL,
  PUSH_TOKEN_STORAGE_KEY,
  PUSH_TOKEN_REGISTERED_AT_KEY,
  isSafeMobileNotificationPath,
  notificationChannelForPriority
};

type NotificationsModule = typeof Notifications;

let lastHandledNotificationIdentifier: string | null = null;

function isExpoGo(): boolean {
  return (
    Constants.appOwnership === 'expo' ||
    (Constants as any).executionEnvironment === 'storeClient'
  );
}

function getNotificationsModule(): NotificationsModule | null {
  if (isExpoGo()) {
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications') as NotificationsModule;
  } catch {
    return null;
  }
}

function resolveProjectId() {
  const fromExpoConfig = Constants.expoConfig?.extra?.eas?.projectId;
  const fromEasConfig = Constants.easConfig?.projectId;
  return typeof fromExpoConfig === 'string' && fromExpoConfig.trim()
    ? fromExpoConfig.trim()
    : typeof fromEasConfig === 'string' && fromEasConfig.trim()
      ? fromEasConfig.trim()
      : null;
}

export async function configureNotificationChannels() {
  const notifications = getNotificationsModule();
  if (!notifications || Platform.OS !== 'android') return;

  await notifications.setNotificationChannelAsync(IMPORTANT_NOTIFICATION_CHANNEL, {
    name: 'Important BrickOps alerts',
    importance: notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 150, 250],
    lightColor: '#07833F',
  });

  await notifications.setNotificationChannelAsync(URGENT_NOTIFICATION_CHANNEL, {
    name: 'Urgent BrickOps alerts',
    importance: notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 300, 150, 300, 150, 300],
    lightColor: '#B91C1C',
    sound: 'default',
  });
}

export function configureForegroundNotificationHandling() {
  const notifications = getNotificationsModule();
  if (!notifications) return;

  notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const priority = notification.request.content.data?.priority;
      return {
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: String(priority ?? '').toUpperCase() === 'URGENT',
        shouldSetBadge: false,
      };
    },
  });
}

export async function registerExpoPushDevice() {
  const notifications = getNotificationsModule();
  if (!notifications) return null;

  try {
    // Android 13+ only shows the notification permission prompt after at least one
    // notification channel exists, so channels must be created before token acquisition.
    await configureNotificationChannels();

    const existing = await notifications.getPermissionsAsync();
    let status = existing.status;
    if (shouldRequestPermission(status)) {
      status = (await notifications.requestPermissionsAsync()).status;
    }
    if (status !== 'granted') return null;

    const projectId = resolveProjectId();
    if (!projectId) {
      telemetry.captureError(new Error('Expo EAS projectId is not configured'), 'notifications.push.projectId');
      return null;
    }

    const token = (await notifications.getExpoPushTokenAsync({ projectId })).data;
    const [storedToken, registeredAt] = await Promise.all([
      SecureStore.getItemAsync(PUSH_TOKEN_STORAGE_KEY),
      SecureStore.getItemAsync(PUSH_TOKEN_REGISTERED_AT_KEY),
    ]);

    if (shouldRegisterPushToken({ token, storedToken, registeredAt })) {
      await notificationsApi.registerDevice({
        platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
        provider: 'EXPO',
        token,
      });
      await Promise.all([
        SecureStore.setItemAsync(PUSH_TOKEN_STORAGE_KEY, token),
        SecureStore.setItemAsync(PUSH_TOKEN_REGISTERED_AT_KEY, String(Date.now())),
      ]);
    }
    return token;
  } catch (error) {
    // Native push registration is an assistive channel. It must never prevent the
    // authenticated BrickOps workspace from opening.
    telemetry.captureError(error, 'notifications.push.register');
    return null;
  }
}

export async function unregisterExpoPushDevice() {
  const token = await SecureStore.getItemAsync(PUSH_TOKEN_STORAGE_KEY);
  if (!token) {
    await SecureStore.deleteItemAsync(PUSH_TOKEN_REGISTERED_AT_KEY);
    return;
  }

  try {
    await handleTokenDisableSafe(
      (t) => notificationsApi.disableDevice(t),
      token,
      (error) => telemetry.captureError(error, 'notifications.push.disable')
    );
  } finally {
    await Promise.all([
      SecureStore.deleteItemAsync(PUSH_TOKEN_STORAGE_KEY),
      SecureStore.deleteItemAsync(PUSH_TOKEN_REGISTERED_AT_KEY),
    ]);
  }
}

async function openNotificationResponse(response: Notifications.NotificationResponse) {
  const identifier = response.notification.request.identifier;
  if (identifier && identifier === lastHandledNotificationIdentifier) return;

  const data = response.notification.request.content.data;
  const mobilePath = data?.mobilePath;
  const notificationId = data?.notificationId;
  if (!isSafeMobileNotificationPath(mobilePath) || !isValidNotificationId(notificationId)) return;

  // Bind a push tap to the current authenticated inbox before navigating. This
  // prevents a stale notification from a previous account on the same device
  // from deep-linking into the newly signed-in account.
  try {
    await notificationsApi.markRead(notificationId);
  } catch (error) {
    telemetry.captureError(error, 'notifications.push.tapAuthorization');
    return;
  }

  lastHandledNotificationIdentifier = identifier || null;
  router.push(mobilePath as never);
}

export async function handleLastNotificationResponse() {
  const notifications = getNotificationsModule();
  if (!notifications) return;

  try {
    const response = await notifications.getLastNotificationResponseAsync();
    if (response) await openNotificationResponse(response);
  } catch (error) {
    telemetry.captureError(error, 'notifications.push.lastResponse');
  }
}

export function installNotificationResponseListener() {
  const notifications = getNotificationsModule();
  if (!notifications) return { remove: () => {} };

  return notifications.addNotificationResponseReceivedListener((response) => {
    void openNotificationResponse(response);
  });
}

export function installPushTokenRefreshListener() {
  const notifications = getNotificationsModule();
  if (!notifications) return { remove: () => {} };

  return notifications.addPushTokenListener(() => {
    void registerExpoPushDevice();
  });
}
