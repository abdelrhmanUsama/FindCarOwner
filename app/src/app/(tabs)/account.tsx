import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import type { Owner } from '@/api';
import { useSession } from '@/session';
import {
  Button,
  ErrorText,
  Field,
  Heading,
  Note,
  Screen,
  confirmDelete,
  showError,
  styles,
} from '@/ui';
import { useServerData } from '@/useServerData';

/**
 * Two states on one screen:
 * - View: the owner's current details plus Sign out and Delete account.
 * - Edit: a form to change the name, phone and address. Email stays the same;
 *   changing it is a sensitive operation that needs a verification step we have
 *   not built yet.
 */
export default function Account() {
  const { call, setToken } = useSession();
  const { data: owner, reload, error } = useServerData<Owner>('/me');

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');

  // Keep the form in step with the loaded data, but only while the user is not editing.
  /* eslint-disable react-hooks/set-state-in-effect -- the effect's whole job is to sync form inputs to server data when it changes */
  useEffect(() => {
    if (owner && !editing) {
      setName(owner.name);
      setPhone(owner.phone);
      setAddress(owner.address);
    }
  }, [owner, editing]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const startEdit = () => {
    setFormError('');
    setEditing(true);
  };

  const cancelEdit = () => {
    if (owner) {
      setName(owner.name);
      setPhone(owner.phone);
      setAddress(owner.address);
    }
    setFormError('');
    setEditing(false);
  };

  const save = async () => {
    setSaving(true);
    setFormError('');
    try {
      await call('PUT', '/me', { name, phone, address });
      await reload();
      setEditing(false);
    } catch (e) {
      setFormError((e as Error).message);
    }
    setSaving(false);
  };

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
      <Heading>Account</Heading>
      <ErrorText>{error}</ErrorText>
      {!owner && !error && <ActivityIndicator color={styles.cardTitle.color} />}

      {owner && !editing && (
        <>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{owner.name}</Text>
            <View style={styles.detailRow}>
              <Text style={styles.detailIcon}>📞</Text>
              <Text style={styles.note}>{owner.phone}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailIcon}>✉️</Text>
              <Text style={styles.note}>{owner.email}</Text>
            </View>
            {!!owner.address && (
              <View style={styles.detailRow}>
                <Text style={styles.detailIcon}>🏠</Text>
                <Text style={styles.note}>{owner.address}</Text>
              </View>
            )}
          </View>
          <Button title="Edit my details" onPress={startEdit} />
          <Button title="Sign out" kind="secondary" onPress={signOut} />
          <Button title="Delete account" kind="danger" onPress={deleteAccount} />
        </>
      )}

      {owner && editing && (
        <>
          <Field label="Name" value={name} onChangeText={setName} autoComplete="name" maxLength={60} />
          <Field
            label="Phone number"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            autoComplete="tel"
            maxLength={30}
          />
          <Field
            label="Address"
            value={address}
            onChangeText={setAddress}
            autoComplete="street-address"
            maxLength={200}
            onSubmitEditing={save}
          />
          <Note>Email stays as {owner.email}. To change it, contact support.</Note>
          <ErrorText>{formError}</ErrorText>
          <Button title="Save changes" onPress={save} busy={saving} />
          <Button title="Cancel" kind="secondary" onPress={cancelEdit} />
        </>
      )}
    </Screen>
  );
}
