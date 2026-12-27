import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import type { CarDetails } from '@/api';
import { printQr, saveQrImage } from '@/exportQr';
import { useSession } from '@/session';
import { AlertCard, Button, confirmDelete, ErrorText, Heading, Note, Plate, Screen, showError, styles } from '@/ui';
import { useServerData } from '@/useServerData';

export default function CarScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { call } = useSession();
  const { data: car, error, reload } = useServerData<CarDetails>(`/cars/${id}`);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  if (!car) return <Screen>{error ? <ErrorText>{error}</ErrorText> : <ActivityIndicator />}</Screen>;

  const save = async () => {
    setSaving(true);
    setSaved(false);
    try {
      const { png } = await call<{ png: string }>('GET', `/cars/${car.id}/qr`);
      await saveQrImage(car, png);
      setSaved(true);
    } catch (e) {
      showError(e);
    }
    setSaving(false);
  };
  const markSeen = (alertId: number) => call('POST', `/alerts/${alertId}/seen`).then(reload).catch(showError);
  const remove = () =>
    confirmDelete('Delete this car?', 'Its printed QR code will stop working and its alerts will be deleted.', () => {
      call('DELETE', `/cars/${car.id}`)
        .then(() => router.dismissTo('/'))
        .catch(showError);
    });

  return (
    <Screen onRefresh={reload}>
      <Stack.Screen options={{ title: `${car.make} ${car.model}` }} />
      <ErrorText>{error}</ErrorText>
      <View style={[styles.card, { alignItems: 'center' }]}>
        <View accessible accessibilityRole="image" accessibilityLabel={`QR code for ${car.plate}`}>
          <SvgXml xml={car.qrSvg} width={240} height={240} />
        </View>
        <Plate>{car.plate}</Plate>
      </View>
      <Button title="Save QR code as image" onPress={save} busy={saving} />
      {saved && <Note>{Platform.OS === 'web' ? 'Saved. Look for it in your downloads.' : 'Saved. Look for it in your photos.'}</Note>}
      <Button title="Print or save as PDF" kind="secondary" onPress={() => printQr(car).catch(showError)} />
      <Note>Print it and place it where it can be scanned from outside the car.</Note>

      <Heading>Alerts</Heading>
      {car.alerts.length === 0 && <Note>No one has reported anything about this car.</Note>}
      {car.alerts.map((alert) => (
        <AlertCard key={alert.id} alert={alert} onSeen={() => markSeen(alert.id)} />
      ))}

      <View style={{ height: 12 }} />
      <Button title="Delete car" kind="danger" onPress={remove} />
    </Screen>
  );
}
