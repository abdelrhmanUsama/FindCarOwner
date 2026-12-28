import { ActivityIndicator, Text, View } from 'react-native';

import type { Owner } from '@/api';
import { useSession } from '@/session';
import { Button, confirmDelete, ErrorText, Note, Screen, showError, styles } from '@/ui';
import { useServerData } from '@/useServerData';

export default function Account() {
  const { call, setToken } = useSession();
  const { data: owner, error } = useServerData<Owner>('/me');

  // Signing out on the server also stops push alerts to this phone.
  const signOut = () =>
    call('POST', '/logout')
      .then(() => setToken(null))
      .catch(showError);
  const deleteAccount = () =>
    confirmDelete(
      'Delete your account?',
      'Your details, cars and alerts will be deleted, and your printed QR codes will stop working. This cannot be undone.',
      () => {
        call('DELETE', '/me')
          .then(() => setToken(null))
          .catch(showError);
      },
    );

  return (
    <Screen>
      <ErrorText>{error}</ErrorText>
      {!owner && !error && <ActivityIndicator />}
      {owner && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{owner.name}</Text>
          <Note>{owner.phone}</Note>
          {!!owner.address && <Note>{owner.address}</Note>}
          <Note>{owner.email}</Note>
        </View>
      )}
      <Button title="Sign out" kind="secondary" onPress={signOut} />
      <Button title="Delete account" kind="danger" onPress={deleteAccount} />
    </Screen>
  );
}
