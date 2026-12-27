import { router, Stack } from 'expo-router';
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native';

import type { Home } from '@/api';
import { pushAvailable, usePushAlerts } from '@/push';
import { useSession } from '@/session';
import { AlertCard, Button, ErrorText, Heading, Note, Plate, Screen, showError, styles } from '@/ui';
import { useServerData } from '@/useServerData';

export default function HomeScreen() {
  usePushAlerts();
  const { call } = useSession();
  const { data, error, reload } = useServerData<Home>('/home');

  const markSeen = (id: number) => call('POST', `/alerts/${id}/seen`).then(reload).catch(showError);
  const carName = (id: number) => {
    const car = data?.cars.find((c) => c.id === id);
    return car && `${car.make} ${car.model}`;
  };

  return (
    <Screen onRefresh={reload}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable accessibilityRole="button" hitSlop={12} onPress={() => router.push('/account')}>
              <Text style={[styles.label, { paddingHorizontal: 12 }]}>Account</Text>
            </Pressable>
          ),
        }}
      />
      <ErrorText>{error}</ErrorText>
      {!data && !error && <ActivityIndicator />}

      {data && data.alerts.length > 0 && (
        <>
          <Heading>New alerts</Heading>
          {data.alerts.map((alert) => (
            <AlertCard key={alert.id} alert={alert} carName={carName(alert.carId)} onSeen={() => markSeen(alert.id)} />
          ))}
          <Heading>Cars</Heading>
        </>
      )}

      {data?.cars.length === 0 && <Note>Add your car to get a QR code you can print and put on the windshield.</Note>}
      {data?.cars.map((car) => (
        <Pressable
          key={car.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/car/[id]', params: { id: String(car.id) } })}
          style={({ pressed }) => [styles.card, pressed && styles.dimmed]}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{`${car.make} ${car.model}`}</Text>
              <Text style={styles.note}>{car.color}</Text>
            </View>
            <Plate>{car.plate}</Plate>
          </View>
        </Pressable>
      ))}
      {data && <Button title="Add a car" onPress={() => router.push('/add-car')} />}
      {data && data.cars.length > 0 && !pushAvailable && (
        <Note>
          {Platform.OS === 'web'
            ? 'New alerts appear here while this page is open. The website does not send phone notifications.'
            : 'Phone notifications are off in this test version. New alerts appear here while the app is open.'}
        </Note>
      )}
    </Screen>
  );
}
