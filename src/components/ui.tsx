import { ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fonts, theme } from '@/constants/theme';

export function Screen({
  children,
  scroll = false,
  clearTabs = false,
}: {
  children: ReactNode;
  scroll?: boolean;
  /** Web native tabs float over the top of the page. Leave room for them. */
  clearTabs?: boolean;
}) {
  const tabClearance = clearTabs && Platform.OS === 'web' ? styles.webTabs : null;
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.scroll, tabClearance]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, tabClearance]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Title({ children }: { children: string }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Subtitle({ children }: { children: string }) {
  return <Text style={styles.subtitle}>{children}</Text>;
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.muted}
        style={styles.input}
        {...props}
      />
    </View>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'danger' && styles.danger,
        variant === 'ghost' && styles.ghost,
        pressed && styles.pressed,
        (disabled || loading) && styles.disabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          color={variant === 'primary' || variant === 'danger' ? theme.onAccent : theme.ink}
        />
      ) : (
        <Text
          style={[
            styles.buttonText,
            variant === 'secondary' && styles.secondaryText,
            variant === 'ghost' && styles.ghostText,
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export function ErrorText({ children }: { children: string | null }) {
  if (!children) {
    return null;
  }
  return <Text style={styles.error}>{children}</Text>;
}

export function PressableRow({
  label,
  detail,
  onPress,
}: {
  label: string;
  detail?: string;
  onPress: PressableProps['onPress'];
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.row}>
      <View style={styles.fill}>
        <Text style={styles.rowLabel}>{label}</Text>
        {detail ? <Text style={styles.rowDetail}>{detail}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.background,
  },
  webTabs: {
    paddingTop: 80,
  },
  fill: {
    flex: 1,
  },
  scroll: {
    padding: 20,
    paddingBottom: 48,
    gap: 16,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 36,
    lineHeight: 42,
    color: theme.ink,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
    color: theme.muted,
  },
  field: {
    gap: 6,
  },
  label: {
    color: theme.ink,
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    backgroundColor: theme.card,
    borderColor: theme.line,
    borderRadius: 14,
    borderWidth: 1,
    color: theme.ink,
    fontSize: 16,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  button: {
    alignItems: 'center',
    borderRadius: 999,
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: 18,
    width: '100%',
  },
  primary: {
    backgroundColor: theme.accent,
  },
  secondary: {
    backgroundColor: theme.card,
    borderColor: theme.line,
    borderWidth: 1,
  },
  danger: {
    backgroundColor: theme.danger,
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: theme.onAccent,
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryText: {
    color: theme.ink,
  },
  ghostText: {
    color: theme.accent,
  },
  chip: {
    backgroundColor: theme.chip,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipSelected: {
    backgroundColor: theme.ink,
  },
  chipText: {
    color: theme.ink,
    fontSize: 14,
    fontWeight: '600',
  },
  chipTextSelected: {
    color: theme.onAccent,
  },
  error: {
    color: theme.danger,
    fontSize: 14,
    lineHeight: 20,
  },
  row: {
    backgroundColor: theme.card,
    borderColor: theme.line,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  rowLabel: {
    color: theme.ink,
    fontSize: 16,
    fontWeight: '700',
  },
  rowDetail: {
    color: theme.muted,
    marginTop: 4,
  },
});
