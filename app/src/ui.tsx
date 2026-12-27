import { useState, type PropsWithChildren } from 'react';
import {
  ActivityIndicator,
  Alert as NativeAlert,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { KeyboardAwareScrollView, KeyboardController } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Alert } from '@/api';

export const colors = {
  background: '#f3f4f1',
  surface: '#ffffff',
  ink: '#1b1d1a',
  muted: '#51564e',
  line: '#dcdfd8',
  plate: '#ffc629',
  danger: '#b3261e',
};

export function Screen({ children, onRefresh }: PropsWithChildren<{ onRefresh?: () => Promise<void> }>) {
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await onRefresh?.();
    setRefreshing(false);
  };
  return (
    // Scrolls the field being typed in above the keyboard, with room to spare below it.
    <KeyboardAwareScrollView
      bottomOffset={32}
      style={styles.fill}
      contentContainerStyle={[styles.screen, { paddingBottom: insets.bottom + 32 }]}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh && <RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
      {children}
    </KeyboardAwareScrollView>
  );
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  busy = false,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  busy?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        kind === 'primary' ? styles.buttonPrimary : styles.buttonOutline,
        (pressed || busy) && styles.dimmed,
      ]}>
      {busy ? (
        <ActivityIndicator color={colors.ink} />
      ) : (
        <Text style={[styles.buttonText, kind === 'danger' && { color: colors.danger }]}>{title}</Text>
      )}
    </Pressable>
  );
}

/** The keyboard's Next key moves to the following field, unless onSubmitEditing is given. */
export function Field({ label, ...props }: { label: string } & TextInputProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#7b8077"
        returnKeyType={props.onSubmitEditing ? 'done' : 'next'}
        submitBehavior={props.onSubmitEditing ? 'blurAndSubmit' : 'submit'}
        onSubmitEditing={() => KeyboardController.setFocusTo('next')}
        {...props}
        style={styles.input}
      />
    </View>
  );
}

export const Plate = ({ children }: { children: string }) => (
  <View style={styles.plate}>
    <Text style={styles.plateText}>{children}</Text>
  </View>
);

export const Heading = ({ children }: PropsWithChildren) => (
  <Text accessibilityRole="header" style={styles.heading}>
    {children}
  </Text>
);

export const Note = ({ children }: PropsWithChildren) => <Text style={styles.note}>{children}</Text>;

export const ErrorText = ({ children }: { children: string }) =>
  children ? (
    <Text accessibilityRole="alert" style={styles.error}>
      {children}
    </Text>
  ) : null;

const formatTime = (time: number) =>
  new Date(time).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export function AlertCard({ alert, carName, onSeen }: { alert: Alert; carName?: string; onSeen: () => void }) {
  return (
    <View style={[styles.card, !alert.seenAt && styles.cardNew, alert.urgent && !alert.seenAt && styles.cardUrgent]}>
      {alert.urgent && <Text style={styles.urgent}>Urgent</Text>}
      <Text style={styles.cardTitle}>{alert.label}</Text>
      <Text style={styles.note}>{[carName, formatTime(alert.createdAt)].filter(Boolean).join(', ')}</Text>
      {!alert.seenAt && <Button title="Mark as seen" kind="secondary" onPress={onSeen} />}
    </View>
  );
}

export function showError(error: unknown) {
  const message = (error as Error).message;
  // During development this also prints in the terminal that runs the app.
  if (__DEV__) console.warn('Shown to the user:', message);
  if (Platform.OS === 'web') window.alert(message);
  else NativeAlert.alert('That did not work', message);
}

export function confirmDelete(title: string, message: string, onConfirm: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  NativeAlert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: onConfirm },
  ]);
}

export const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  screen: { padding: 20, gap: 12, width: '100%', maxWidth: 560, alignSelf: 'center' },
  heading: { fontSize: 20, fontWeight: '700', color: colors.ink, marginTop: 8 },
  note: { fontSize: 15, lineHeight: 21, color: colors.muted },
  error: { fontSize: 15, lineHeight: 21, color: colors.danger },
  field: { gap: 6 },
  label: { fontSize: 15, fontWeight: '600', color: colors.ink },
  input: {
    minHeight: 50,
    paddingHorizontal: 14,
    fontSize: 17,
    color: colors.ink,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: '#8a9085',
    borderRadius: 10,
  },
  button: { minHeight: 50, paddingHorizontal: 16, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  buttonPrimary: { backgroundColor: colors.plate },
  buttonOutline: { borderWidth: 1, borderColor: '#8a9085', backgroundColor: colors.surface },
  buttonText: { fontSize: 17, fontWeight: '700', color: colors.ink },
  dimmed: { opacity: 0.6 },
  plate: { backgroundColor: colors.plate, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 4 },
  plateText: { fontSize: 16, fontWeight: '700', letterSpacing: 1, color: colors.ink },
  card: {
    gap: 8,
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  cardNew: { borderWidth: 2, borderColor: colors.ink },
  cardUrgent: { borderColor: colors.danger },
  cardTitle: { fontSize: 18, fontWeight: '600', color: colors.ink },
  urgent: { fontSize: 14, fontWeight: '700', color: colors.danger },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
});
