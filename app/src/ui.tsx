import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState, type PropsWithChildren } from 'react';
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
  type TextInputFocusEvent,
  type TextInputProps,
} from 'react-native';
import { KeyboardAwareScrollView, KeyboardController } from 'react-native-keyboard-controller';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Alert } from '@/api';

// Palette. Keep in step with the CSS variables in server/src/pages.js.
export const colors = {
  background: '#FFF4EC', // warm peach-tinted off-white
  surface: '#FFFFFF',
  ink: '#0F1226',
  inkSoft: '#2A2E4A',
  muted: '#5A5F6E',
  line: 'rgba(15, 18, 38, 0.1)',
  primary: '#FF5A3D',
  primaryDark: '#E63E1E',
  primarySoft: '#FFE1D6',
  accent: '#10E0B5',
  accentDark: '#0EA78A',
  pink: '#FFB1C8',
  purple: '#8B5CF6',
  purpleDark: '#6D28D9',
  plate: '#FFC629',
  danger: '#E63946',
  dangerSoft: '#FDE2E4',
};

export const gradients = {
  background: ['#FFE1D6', '#FFF4EC', '#DFFBEE'] as const,
  hero: ['#FFE1D6', '#FFB1C8', '#CBFBEE'] as const,
  primary: [colors.primary, colors.primaryDark] as const,
  dark: ['#0F1226', '#2A2E4A'] as const,
};

const cardShadow = Platform.select({
  web: { boxShadow: '0 2px 10px rgba(15,18,38,0.06)' as const },
  ios: { shadowColor: colors.ink, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 12 },
  default: { elevation: 3 },
});
const primaryShadow = Platform.select({
  web: { boxShadow: '0 10px 30px rgba(255,90,61,0.4)' as const },
  ios: { shadowColor: colors.primary, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.35, shadowRadius: 14 },
  default: { elevation: 8 },
});

/**
 * A single soft colour "blob" that drifts slowly in a loop. Rendered as a
 * round view with a LinearGradient fill and low opacity; several of these
 * stacked behind the content give the screen depth.
 */
function Blob({
  colors: blobColors,
  size,
  top,
  left,
  right,
  bottom,
  moveX,
  moveY,
  duration,
  delay = 0,
}: {
  colors: readonly [string, string];
  size: number;
  top?: number;
  left?: number;
  right?: number;
  bottom?: number;
  moveX: number;
  moveY: number;
  duration: number;
  delay?: number;
}) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);

  useEffect(() => {
    const t = setTimeout(() => {
      x.value = withRepeat(withTiming(moveX, { duration, easing: Easing.inOut(Easing.quad) }), -1, true);
      y.value = withRepeat(withTiming(moveY, { duration: duration + 2000, easing: Easing.inOut(Easing.quad) }), -1, true);
    }, delay);
    return () => clearTimeout(t);
  }, [delay, duration, moveX, moveY, x, y]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.blob,
        { width: size, height: size, borderRadius: size, top, left, right, bottom },
        style,
      ]}>
      <LinearGradient colors={blobColors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

/** Full-screen canvas: gradient base, four drifting colour blobs, fade-up entrance. */
export function Screen({ children, onRefresh }: PropsWithChildren<{ onRefresh?: () => Promise<void> }>) {
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await onRefresh?.();
    setRefreshing(false);
  };
  return (
    <View style={styles.canvas}>
      <LinearGradient
        colors={gradients.background}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Blob
          colors={['rgba(255, 90, 61, 0.55)', 'rgba(255, 90, 61, 0)']}
          size={360} top={-120} left={-100} moveX={40} moveY={30} duration={11000}
        />
        <Blob
          colors={['rgba(255, 177, 200, 0.55)', 'rgba(255, 177, 200, 0)']}
          size={400} top={200} right={-140} moveX={-30} moveY={40} duration={13000} delay={1500}
        />
        <Blob
          colors={['rgba(16, 224, 181, 0.45)', 'rgba(16, 224, 181, 0)']}
          size={340} bottom={-80} left={-60} moveX={35} moveY={-30} duration={12000} delay={3000}
        />
        <Blob
          colors={['rgba(139, 92, 246, 0.35)', 'rgba(139, 92, 246, 0)']}
          size={300} bottom={120} right={-80} moveX={-25} moveY={-35} duration={14000} delay={4500}
        />
      </View>
      <KeyboardAwareScrollView
        bottomOffset={32}
        style={styles.fill}
        contentContainerStyle={[styles.screen, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh && <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />
        }>
        <Animated.View entering={FadeInDown.duration(500).springify().damping(16)} style={styles.screenInner}>
          {children}
        </Animated.View>
      </KeyboardAwareScrollView>
    </View>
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
  const isPrimary = kind === 'primary';
  const label = busy ? (
    <ActivityIndicator color={isPrimary ? '#fff' : colors.ink} />
  ) : (
    <Text
      style={[
        styles.buttonText,
        isPrimary && styles.buttonTextPrimary,
        kind === 'danger' && styles.buttonTextDanger,
      ]}>
      {title}
    </Text>
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        kind === 'secondary' && styles.buttonOutline,
        kind === 'danger' && styles.buttonDanger,
        isPrimary ? primaryShadow : cardShadow,
        pressed && styles.pressed,
        busy && styles.dimmed,
      ]}>
      {isPrimary ? (
        <LinearGradient
          colors={gradients.primary}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradient}>
          {label}
        </LinearGradient>
      ) : (
        label
      )}
    </Pressable>
  );
}

/** The keyboard's Next key moves to the following field, unless onSubmitEditing is given. */
export function Field({ label, onFocus, onBlur, ...props }: { label: string } & TextInputProps) {
  const [focused, setFocused] = useState(false);
  const handleFocus = (e: TextInputFocusEvent) => {
    setFocused(true);
    onFocus?.(e);
  };
  const handleBlur = (e: TextInputFocusEvent) => {
    setFocused(false);
    onBlur?.(e);
  };
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#9CA3A1"
        returnKeyType={props.onSubmitEditing ? 'done' : 'next'}
        submitBehavior={props.onSubmitEditing ? 'blurAndSubmit' : 'submit'}
        onSubmitEditing={() => KeyboardController.setFocusTo('next')}
        {...props}
        onFocus={handleFocus}
        onBlur={handleBlur}
        style={[styles.input, focused && styles.inputFocused]}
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
    <View style={styles.errorBox}>
      <Text accessibilityRole="alert" style={styles.error}>
        {children}
      </Text>
    </View>
  ) : null;

const formatTime = (time: number) =>
  new Date(time).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export function AlertCard({ alert, carName, onSeen }: { alert: Alert; carName?: string; onSeen: () => void }) {
  return (
    <View style={[styles.card, !alert.seenAt && styles.cardNew, alert.urgent && !alert.seenAt && styles.cardUrgent]}>
      {alert.urgent && (
        <View style={styles.urgentBadge}>
          <Text style={styles.urgentText}>Urgent</Text>
        </View>
      )}
      <Text style={styles.cardTitle}>{alert.label}</Text>
      <Text style={styles.note}>{[carName, formatTime(alert.createdAt)].filter(Boolean).join(' · ')}</Text>
      {!alert.seenAt && <Button title="Mark as seen" kind="secondary" onPress={onSeen} />}
    </View>
  );
}

/** Dashboard stat tile with a coloured corner glow that matches its tone. */
export function StatCard({
  number,
  label,
  tone = 'primary',
}: {
  number: number;
  label: string;
  tone?: 'primary' | 'accent' | 'danger';
}) {
  const glow =
    tone === 'danger'
      ? ['rgba(230,57,70,0.35)', 'rgba(230,57,70,0)']
      : tone === 'accent'
        ? ['rgba(16,224,181,0.35)', 'rgba(16,224,181,0)']
        : ['rgba(255,90,61,0.35)', 'rgba(255,90,61,0)'];
  const numberColor = tone === 'danger' ? colors.danger : tone === 'accent' ? colors.accentDark : colors.primary;
  return (
    <View style={styles.statCard}>
      <LinearGradient
        colors={glow as [string, string]}
        start={{ x: 1, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.statGlow}
      />
      <Text style={[styles.statNumber, { color: numberColor }]}>{number}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function showError(error: unknown) {
  const message = (error as Error).message;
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
  canvas: { flex: 1, backgroundColor: colors.background, overflow: 'hidden' },
  fill: { flex: 1 },
  screen: { padding: 20, width: '100%', maxWidth: 560, alignSelf: 'center' },
  screenInner: { gap: 14, paddingBottom: 8 },
  blob: { position: 'absolute', overflow: 'hidden', opacity: 0.9 },
  heading: { fontSize: 28, fontWeight: '800', color: colors.ink, marginTop: 4, letterSpacing: -0.5 },
  note: { fontSize: 15, lineHeight: 22, color: colors.muted },
  error: { fontSize: 15, lineHeight: 22, color: colors.danger },
  errorBox: { backgroundColor: colors.dangerSoft, padding: 14, borderRadius: 14 },
  field: { gap: 8 },
  label: { fontSize: 14, fontWeight: '700', color: colors.ink, letterSpacing: 0.2 },
  input: {
    minHeight: 56,
    paddingHorizontal: 16,
    fontSize: 17,
    color: colors.ink,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: 16,
  },
  inputFocused: {
    borderColor: colors.primary,
    ...Platform.select({
      web: { boxShadow: '0 0 0 4px rgba(255,90,61,0.18)' as const },
      ios: { shadowColor: colors.primary, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.25, shadowRadius: 6 },
      default: {},
    }),
  },
  button: {
    minHeight: 58,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  gradient: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  buttonOutline: {
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  buttonDanger: { backgroundColor: colors.dangerSoft },
  buttonText: { fontSize: 17, fontWeight: '700', color: colors.ink, letterSpacing: 0.2 },
  buttonTextPrimary: { color: '#fff' },
  buttonTextDanger: { color: colors.danger },
  pressed: { transform: [{ scale: 0.97 }], opacity: 0.92 },
  dimmed: { opacity: 0.6 },
  plate: {
    backgroundColor: colors.plate,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 2,
    borderColor: '#000',
    ...Platform.select({
      web: { boxShadow: '0 3px 10px rgba(0,0,0,0.3)' as const },
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 8 },
      default: { elevation: 3 },
    }),
  },
  plateText: { fontSize: 16, fontWeight: '800', letterSpacing: 1.5, color: '#000' },
  card: {
    gap: 10,
    padding: 20,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: colors.line,
    ...cardShadow,
  },
  cardNew: {
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    ...Platform.select({
      web: { boxShadow: '0 10px 30px rgba(15,18,38,0.1)' as const },
      ios: { shadowColor: colors.ink, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.12, shadowRadius: 16 },
      default: { elevation: 4 },
    }),
  },
  cardUrgent: {
    borderLeftColor: colors.danger,
    backgroundColor: 'rgba(253,226,228,0.85)',
  },
  cardTitle: { fontSize: 18, fontWeight: '700', color: colors.ink, letterSpacing: -0.2 },
  urgentBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.danger,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  urgentText: { fontSize: 11, fontWeight: '800', color: '#fff', letterSpacing: 0.6, textTransform: 'uppercase' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  detailIcon: { fontSize: 18, width: 24 },
  statsRow: { flexDirection: 'row', gap: 12 },
  statCard: {
    flex: 1,
    padding: 20,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'flex-start',
    overflow: 'hidden',
    position: 'relative',
    ...cardShadow,
  },
  statGlow: { position: 'absolute', top: -40, right: -40, width: 120, height: 120, borderRadius: 60 },
  statNumber: { fontSize: 32, fontWeight: '800', letterSpacing: -1 },
  statLabel: { fontSize: 11, fontWeight: '700', color: colors.muted, letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 2 },
});
