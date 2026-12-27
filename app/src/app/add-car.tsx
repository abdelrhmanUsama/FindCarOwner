import { router } from 'expo-router';
import { useState } from 'react';

import { useSession } from '@/session';
import { Button, ErrorText, Field, Note, Screen } from '@/ui';

export default function AddCar() {
  const { call } = useSession();
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [color, setColor] = useState('');
  const [plate, setPlate] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const { id } = await call<{ id: number }>('POST', '/cars', { make, model, color, plate });
      router.replace({ pathname: '/car/[id]', params: { id: String(id) } });
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Note>People who scan the QR code see these details, so they can check it is the right car.</Note>
      <Field label="Make" value={make} onChangeText={setMake} placeholder="Toyota" maxLength={30} />
      <Field label="Model" value={model} onChangeText={setModel} placeholder="Corolla" maxLength={30} />
      <Field label="Color" value={color} onChangeText={setColor} placeholder="White" maxLength={20} />
      <Field
        label="Plate number"
        value={plate}
        onChangeText={setPlate}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={15}
        onSubmitEditing={save}
      />
      <ErrorText>{error}</ErrorText>
      <Button title="Save and get QR code" onPress={save} busy={busy} />
    </Screen>
  );
}
