import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export const colors = {
  ink: '#183126',
  green: '#1d684d',
  greenDark: '#174d3c',
  mint: '#eaf2ec',
  paper: '#f7f8f5',
  white: '#ffffff',
  muted: '#718078',
  line: '#e5e9e3',
  red: '#b33d36',
  amber: '#9a6416',
};

export function Screen({
  children,
  scroll = true,
  style,
}: {
  children: ReactNode;
  scroll?: boolean;
  style?: ViewStyle;
}) {
  const content = scroll ? (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.screenContent, style]}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.screenContent, styles.fill, style]}>{children}</View>
  );

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.fill}
      >
        {content}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Label({
  children,
  style,
}: {
  children: ReactNode;
  style?: object;
}) {
  return <Text style={[styles.label, style]}>{children}</Text>;
}

export function Heading({
  children,
  subtitle,
}: {
  children: ReactNode;
  subtitle?: string;
}) {
  return (
    <View style={styles.heading}>
      <Text style={styles.headingText}>{children}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  accessibilityLabel,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'text' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && styles.buttonPrimary,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'text' && styles.buttonText,
        variant === 'danger' && styles.buttonDanger,
        (disabled || loading) && styles.buttonDisabled,
        pressed && !disabled && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          color={variant === 'primary' || variant === 'danger' ? colors.white : colors.green}
        />
      ) : (
        <Text
          style={[
            styles.buttonLabel,
            variant === 'primary' && styles.buttonLabelPrimary,
            variant === 'danger' && styles.buttonLabelPrimary,
            variant === 'text' && styles.buttonLabelText,
          ]}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}

export function TextField({
  label,
  error,
  style,
  onBlur,
  onFocus,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize={props.keyboardType === 'email-address' ? 'none' : props.autoCapitalize}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        placeholderTextColor="#9aa49d"
        style={[
          styles.input,
          focused && styles.inputFocused,
          Boolean(error) && styles.inputError,
          style,
        ]}
        {...props}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

export function Card({
  children,
  onPress,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: ViewStyle;
}) {
  if (!onPress) {
    return <View style={[styles.card, style]}>{children}</View>;
  }
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, style, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

export function InlineNotice({
  message,
  kind = 'info',
}: {
  message: string;
  kind?: 'info' | 'error' | 'success';
}) {
  return (
    <View
      accessibilityRole={kind === 'error' ? 'alert' : 'text'}
      style={[
        styles.notice,
        kind === 'error' && styles.noticeError,
        kind === 'success' && styles.noticeSuccess,
      ]}
    >
      <Text
        style={[
          styles.noticeText,
          kind === 'error' && styles.noticeTextError,
          kind === 'success' && styles.noticeTextSuccess,
        ]}
      >
        {message}
      </Text>
    </View>
  );
}

export function EmptyState({
  icon = '⌕',
  title,
  body,
  action,
}: {
  icon?: string;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyIcon}>{icon}</Text>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
      {action ? <View style={styles.emptyAction}>{action}</View> : null}
    </View>
  );
}

export function SectionTitle({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionTitleRow}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction}>
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Avatar({
  name,
  uri,
  size = 48,
}: {
  name: string;
  uri?: string | null;
  size?: number;
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
  return (
    <View
      accessibilityLabel={`${name} profile photo`}
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
    >
      {uri ? (
        <Image
          accessibilityLabel={`${name} profile photo`}
          source={{ uri }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {!uri ? <Text style={styles.avatarInitials}>{initials}</Text> : null}
    </View>
  );
}

export function Rating({
  value,
  count,
}: {
  value?: number | null;
  count?: number;
}) {
  return (
    <Text style={styles.rating} accessibilityLabel={`Rated ${value ?? 0} out of 5`}>
      <Text style={styles.ratingStar}>★</Text> {value ? value.toFixed(1) : 'New'}
      {count !== undefined ? (
        <Text style={styles.ratingCount}> ({count})</Text>
      ) : null}
    </Text>
  );
}

export function Pill({
  label,
  tone = 'green',
}: {
  label: string;
  tone?: 'green' | 'amber' | 'red' | 'neutral';
}) {
  return (
    <View
      style={[
        styles.pill,
        tone === 'green' && styles.pillGreen,
        tone === 'amber' && styles.pillAmber,
        tone === 'red' && styles.pillRed,
        tone === 'neutral' && styles.pillNeutral,
      ]}
    >
      <Text style={styles.pillText}>{label}</Text>
    </View>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.paper },
  fill: { flex: 1 },
  screenContent: { flexGrow: 1, padding: 20, paddingBottom: 32, gap: 16 },
  heading: { gap: 7, marginBottom: 4 },
  headingText: { color: colors.ink, fontSize: 28, lineHeight: 34, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  label: { color: colors.green, fontWeight: '800', fontSize: 11, letterSpacing: 1.4 },
  button: {
    minHeight: 52,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  buttonPrimary: { backgroundColor: colors.greenDark },
  buttonSecondary: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  buttonText: { minHeight: 36, paddingHorizontal: 8 },
  buttonDanger: { backgroundColor: colors.red },
  buttonDisabled: { opacity: 0.55 },
  buttonLabel: { color: colors.greenDark, fontSize: 15, fontWeight: '700' },
  buttonLabelPrimary: { color: colors.white },
  buttonLabelText: { color: colors.green, fontSize: 14 },
  pressed: { opacity: 0.78 },
  fieldWrap: { gap: 7 },
  fieldLabel: { color: colors.ink, fontWeight: '700', fontSize: 13 },
  input: {
    minHeight: 52,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 13,
    paddingHorizontal: 15,
    color: colors.ink,
    fontSize: 15,
  },
  inputFocused: { borderColor: colors.green, borderWidth: 1.5 },
  inputError: { borderColor: colors.red },
  errorText: { color: colors.red, fontSize: 12 },
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  notice: { borderRadius: 12, padding: 13, backgroundColor: colors.mint },
  noticeError: { backgroundColor: '#fbeceb' },
  noticeSuccess: { backgroundColor: '#eaf4ed' },
  noticeText: { color: colors.ink, fontSize: 13, lineHeight: 19 },
  noticeTextError: { color: colors.red },
  noticeTextSuccess: { color: colors.greenDark },
  empty: { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 18, gap: 10 },
  emptyIcon: { color: colors.green, fontSize: 32, fontWeight: '700' },
  emptyTitle: { color: colors.ink, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  emptyBody: { color: colors.muted, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  emptyAction: { width: '100%', marginTop: 8 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: '800' },
  sectionAction: { color: colors.green, fontSize: 13, fontWeight: '700' },
  avatar: {
    backgroundColor: '#e7eee8',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarInitials: { color: colors.greenDark, fontWeight: '800', fontSize: 15 },
  rating: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  ratingStar: { color: '#d5962c' },
  ratingCount: { color: colors.muted, fontWeight: '500' },
  pill: { alignSelf: 'flex-start', borderRadius: 30, paddingHorizontal: 10, paddingVertical: 5 },
  pillGreen: { backgroundColor: colors.mint },
  pillAmber: { backgroundColor: '#fff2d7' },
  pillRed: { backgroundColor: '#fbeceb' },
  pillNeutral: { backgroundColor: '#edf0ed' },
  pillText: { color: colors.ink, fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
});

export const uiStyles = styles;
