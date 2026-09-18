import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { telemetry } from '@/core/telemetry/telemetry';
import { notificationsApi } from './api';

import {
  IMPORTANT_NOTIFICATION_CHANNEL,
  URGENT_NOTIFICATION_CHANNEL,
  PUSH_TOKEN_STORAGE_KEY,
  isSafeMobileNotificationPath,
  notificationChannelForPriority,
  handleTokenDisableSafe
} from './push-policy';

export {
  IMPORTANT_NOTIFICATION_CHANNEL,
  URGENT_NOTIFICATION_CHANNEL,
  PUSH_TOKEN_STORAGE_KEY,
  isSafeMobileNotificationPath,
  notificationChannelForPriority
};

let lastHandledNotificationIdentifier: string | null = null;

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
  if (Platform.OS !== 'android') return;

  await Notifications.setNotificationChannelAsync(IMPORTANT_NOTIFICATION_CHANNEL, {
    name: 'Important BrickOps alerts',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 150, 250],
    lightColor: '#07833F',
  });

  await Notifications.setNotificationChannelAsync(URGENT_NOTIFICATION_CHANNEL, {
    name: 'Urgent BrickOps alerts',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 300, 150, 300, 150, 300],
    lightColor: '#B91C1C',
    sound: 'default',
  });
}

export function configureForegroundNotificationHandling() {
  Notifications.setNotificationHandler({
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
  try {
    // Android 13+ only shows the notification permission prompt after at least one
    // notification channel exists, so channels must be created before token acquisition.
    await configureNotificationChannels();

    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    if (status !== 'granted') {
      status = (await Notifications.requestPermissionsAsync()).status;
    }
    if (status !== 'granted') return null;

    const projectId = resolveProjectId();
    if (!projectId) {
      telemetry.captureError(new Error('Expo EAS projectId is not configured'), 'notifications.push.projectId');
      return null;
    }

    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await notificationsApi.registerDevice({
      platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
      provider: 'EXPO',
      token,
    });
    await SecureStore.setItemAsync(PUSH_TOKEN_STORAGE_KEY, token);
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
  if (!token) return;

  try {
    await handleTokenDisableSafe(
      (t) => notificationsApi.disableDevice(t),
      token,
      (error) => telemetry.captureError(error, 'notifications.push.disable')
    );
  } finally {
    await SecureStore.deleteItemAsync(PUSH_TOKEN_STORAGE_KEY);
  }
}

function openNotificationResponse(response: Notifications.NotificationResponse) {
  const identifier = response.notification.request.identifier;
  if (identifier && identifier === lastHandledNotificationIdentifier) return;

  const mobilePath = response.notification.request.content.data?.mobilePath;
  if (!isSafeMobileNotificationPath(mobilePath)) return;

  lastHandledNotificationIdentifier = identifier || null;
  router.push(mobilePath as never);
}

export async function handleLastNotificationResponse() {
  try {
    const response = await Notifications.getLastNotificationResponseAsync();
    if (response) openNotificationResponse(response);
  } catch (error) {
    telemetry.captureError(error, 'notifications.push.lastResponse');
  }
}

export function installNotificationResponseListener() {
  return Notifications.addNotificationResponseReceivedListener(openNotificationResponse);
}

export function installPushTokenRefreshListener() {
  return Notifications.addPushTokenListener(() => {
    void registerExpoPushDevice();
  });
}
