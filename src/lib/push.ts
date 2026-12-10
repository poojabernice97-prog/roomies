import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { AndroidImportance } from 'expo-notifications';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { PushRegistration } from '@/lib/types';

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
} catch {
  // Expo Go and web can load before the notifications runtime is ready.
}

export async function obtainPushToken(): Promise<PushRegistration> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Roomies',
        importance: AndroidImportance.DEFAULT,
      });
    }

    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    if (status !== 'granted') {
      status = (await Notifications.requestPermissionsAsync()).status;
    }
    if (status !== 'granted') {
      return {
        token: null,
        message: 'Notifications stay off until you allow them in system settings.',
      };
    }

    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) {
      return {
        token: null,
        message: Device.isDevice
          ? 'Permission is on. Add an EAS project id before this device can receive Expo push tokens.'
          : 'Permission is on. A physical device or simulator with an EAS project id is required for a push token.',
      };
    }

    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    return {
      token,
      message:
        'This device is registered. Sending messages still needs a server job, which is on the roadmap.',
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Push registration failed.';
    return { token: null, message };
  }
}
