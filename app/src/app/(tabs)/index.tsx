import { router } from 'expo-router';
import { ActivityIndicator, Platform, View } from 'react-native';

import type { Home, Owner } from '@/api';
import { pushAvailable, usePushAlerts } from '@/push';
import { useSession } from '@/session';
import { AlertCard, Button, ErrorText, Heading, Note, Screen, StatCard, showError, styles } from '@/ui';
import { useServerData } from '@/useServerData';

/**
 * Home dashboard: a quick view of the owner's alerts and cars, with a call to action.
 * The My Cars tab shows the full car list; this screen keeps only the most urgent 3 alerts.
 */
export default function HomeDashboard() {
  usePushAlerts();
  const { call } = useSession();
  const { data: home, error, reload } = useServerData<Home>('/home');
  const { data: owner } = useServerData<Owner>('/me');

  const markSeen = (id: number) => call('POST', `/alerts/${id}/seen`).then(reload).catch(showError);
  const carName = (id: number) => {
    const car = home?.cars.find((c) => c.id === id);
    return car && `${car.make} ${car.model}`;
  };
  const firstName = owner?.name.split(' ')[0] ?? '';
  const topAlerts = home?.alerts.slice(0, 3) ?? [];
  const extraAlerts = (home?.alerts.length ?? 0) - topAlerts.length;

  return (
    <Screen onRefresh={reload}>
      <Heading>{firstName ? `Hello, ${firstName} 👋` : 'Hello 👋'}</Heading>
      <Note>Here’s what’s happening with your cars.</Note>

      <ErrorText>{error}</ErrorText>
      {!home && !error && <ActivityIndicator color={styles.cardTitle.color} />}

      {home && (
        <>
          <View style={styles.statsRow}>
            <StatCard number={home.cars.length} label="Cars" tone="primary" />
            <StatCard number={home.alerts.length} label="New alerts" tone={home.alerts.length > 0 ? 'danger' : 'accent'} />
          </View>

          {topAlerts.length > 0 ? (
            <>
              <Heading>Needs your attention</Heading>
              {topAlerts.map((alert) => (
                <AlertCard key={alert.id} alert={alert} carName={carName(alert.carId)} onSeen={() => markSeen(alert.id)} />
              ))}
              {extraAlerts > 0 && <Note>And {extraAlerts} more — open My Cars to see them all.</Note>}
            </>
          ) : (
            home.cars.length > 0 && (
              <View style={styles.card}>
                <Heading>All clear 🎉</Heading>
                <Note>No one has reported anything new about your cars.</Note>
              </View>
            )
          )}

          {home.cars.length === 0 && (
            <>
              <View style={styles.card}>
                <Heading>No cars yet</Heading>
                <Note>Add your first car to get a printable QR code.</Note>
              </View>
              <Button title="Add your first car" onPress={() => router.push('/add-car')} />
            </>
          )}

          {Platform.OS === 'web' && home.cars.length > 0 && !pushAvailable && (
            <Note>New alerts appear here while this page is open. The website does not send phone notifications.</Note>
          )}
        </>
      )}
    </Screen>
  );
}
