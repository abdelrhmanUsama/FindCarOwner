import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { request } from '@/api';
import { useSession } from '@/session';
import { Button, ErrorText, Field, Heading, Note, Screen } from '@/ui';

export default function SignIn() {
  const { setToken } = useSession();
  // The home page's "Sign in" button opens /app/sign-in?mode=existing.
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const [isNew, setIsNew] = useState(mode !== 'existing');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const { token } = await request<{ token: string }>(
        null,
        'POST',
        isNew ? '/register' : '/login',
        isNew ? { name, phone, address, email, password } : { email, password },
      );
      await setToken(token);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Heading>{isNew ? 'Create your account' : 'Sign in'}</Heading>
      {isNew && <Note>People who scan your QR code never see your name, phone number, address or email.</Note>}
      {isNew && (
        <>
          <Field label="Name" value={name} onChangeText={setName} autoComplete="name" />
          <Field label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
          <Field label="Address" value={address} onChangeText={setAddress} autoComplete="street-address" maxLength={200} />
        </>
      )}
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete={isNew ? 'new-password' : 'current-password'}
        placeholder={isNew ? 'At least 8 characters' : undefined}
        onSubmitEditing={submit}
      />
      <ErrorText>{error}</ErrorText>
      <Button title={isNew ? 'Create account' : 'Sign in'} onPress={submit} busy={busy} />
      <Button
        kind="secondary"
        title={isNew ? 'I already have an account' : 'Create a new account'}
        onPress={() => {
          setIsNew(!isNew);
          setError('');
        }}
      />
    </Screen>
  );
}
