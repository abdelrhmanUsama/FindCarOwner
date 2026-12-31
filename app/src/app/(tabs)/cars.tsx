import { router } from 'expo-router';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import type { Home } from '@/api';
import { Button, ErrorText, Heading, Note, Plate, Screen, styles } from '@/ui';
import { useServerData } from '@/useServerData';

/** The list of the owner's cars, with a shortcut to add another. */
export default function MyCars() {
  const { data: home, error, reload } = useServerData<Home>('/home');

  return (
    <Screen onRefresh={reload}>
      <Heading>My cars</Heading>

      <ErrorText>{error}</ErrorText>
      {!home && !error && <ActivityIndicator color={styles.cardTitle.color} />}

      {home?.cars.length === 0 && (
        <View style={styles.card}>
          <Heading>No cars yet</Heading>
          <Note>Add your first car to get a printable QR code you can put on the windshield.</Note>
        </View>
      )}

      {home?.cars.map((car) => (
        <Pressable
          key={car.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/car/[id]', params: { id: String(car.id) } })}
          style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{`${car.make} ${car.model}`}</Text>
              <Text style={styles.note}>{car.color}</Text>
            </View>
            <Plate>{car.plate}</Plate>
          </View>
        </Pressable>
      ))}

      {home && <Button title="Add a car" onPress={() => router.push('/add-car')} />}
    </Screen>
  );
}
