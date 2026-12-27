import Constants, { ExecutionEnvironment } from 'expo-constants';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useSession } from '@/session';

// Expo Go on Android has no push support, so push works only in a real build.
// In Expo Go and on web, alerts still show up in the app while it is open.
const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const projectId: string | undefined =
  Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

export const pushAvailable = Platform.OS !== 'web' && !inExpoGo && Boolean(projectId);

async function getPushToken() {
  // Loaded only here because importing it in Expo Go on Android reports an error.
  const Notifications = await import('expo-notifications');
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('alerts', {
      name: 'Car alerts',
      importance: Notifications.AndroidImportance.MAX,
    });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== 'granted') return null;
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}

/** Registers this phone for push alerts and opens the right car when one is tapped. */
export function usePushAlerts() {
  const { call } = useSession();

  useEffect(() => {
    if (!pushAvailable) return;
    let cancelled = false;
    let remove = () => {};

    getPushToken()
      .then(async (pushToken) => {
        if (pushToken) await call('PUT', '/push-token', { pushToken });
      })
      .catch((error) => console.warn('Push alerts are off:', error));

    import('expo-notifications').then((Notifications) => {
      if (cancelled) return;
      const open = (data?: Record<string, unknown>) => {
        if (data?.carId) router.navigate({ pathname: '/car/[id]', params: { id: String(data.carId) } });
      };
      // The tap that started the app, when it was closed.
      const last = Notifications.getLastNotificationResponse();
      if (last) {
        Notifications.clearLastNotificationResponse();
        open(last.notification.request.content.data);
      }
      const subscription = Notifications.addNotificationResponseReceivedListener((response) =>
        open(response.notification.request.content.data),
      );
      remove = () => subscription.remove();
    });

    return () => {
      cancelled = true;
      remove();
    };
  }, [call]);
}
