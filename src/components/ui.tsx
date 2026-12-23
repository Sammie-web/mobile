import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type NavigationProp } from '@react-navigation/native';
import type { RootStackParamList } from '../types';
import { useApp } from '../context';
import { layout, motion, palette, radius, shadow, spacing, type } from '../theme';

/* Backwards-compatible colour export: older screens import `colors`, which
 * now resolves to the Bolt palette so untouched surfaces inherit the look. */
export const colors = {
  ink: palette.ink,
  green: palette.brand,
  greenDark: palette.brandInk,
  mint: palette.brandSoft,
  paper: palette.canvas,
  white: palette.white,
  muted: palette.muted,
  line: palette.line,
  red: palette.danger,
  amber: palette.warning,
} as const;

export { palette, spacing, radius, type, shadow, layout };

/* ------------------------------------------------------------------ *
 * Icons — drawn from Views so no native icon dependency is required.
 * ------------------------------------------------------------------ */
export type IconName =
  | 'pin'
  | 'search'
  | 'close'
  | 'chevronRight'
  | 'chevronDown'
  | 'check'
  | 'clock'
  | 'arrowRight'
  | 'menu'
  | 'user'
  | 'wallet'
  | 'bell'
  | 'car'
  | 'star'
  | 'dot'
  | 'plus'
  | 'minus'
  | 'shield'
  | 'document'
  | 'camera'
  | 'home'
  | 'list'
  | 'settings'
  | 'phone'
  | 'route';

/** Legacy Unicode glyphs used by the previous icon set. */
const LEGACY: Record<string, IconName> = {
  '\u2316': 'pin',
  '\u25a3': 'list',
  '\u2667': 'bell',
  '\u25c9': 'user',
  '\u2692': 'document',
  '\u2699': 'settings',
  '\u2315': 'search',
  '\u2726': 'star',
  '\u2605': 'star',
  '\u2318': 'pin',
};

type Bar = { w: number; h: number; x?: number; y?: number; r?: number; rot?: number };
type Ring = { d: number; x?: number; y?: number };

/** Each icon is a small list of bars and rings, in units of the icon size. */
const GLYPHS: Record<IconName, { bars?: Bar[]; rings?: Ring[]; text?: string }> = {
  pin: { rings: [{ d: 0.62, y: 0.06 }], bars: [{ w: 0.32, h: 0.24, y: 0.3, r: 0 }] },
  search: {
    rings: [{ d: 0.62, x: -0.08, y: -0.08 }],
    bars: [{ w: 0.06, h: 0.3, x: 0.3, y: 0.3, rot: -45 }],
  },
  close: { bars: [{ w: 0.72, h: 0.06, rot: 45 }, { w: 0.72, h: 0.06, rot: -45 }] },
  chevronRight: {
    bars: [
      { w: 0.42, h: 0.06, x: 0.1, y: -0.1, rot: 45 },
      { w: 0.42, h: 0.06, x: 0.1, y: 0.1, rot: -45 },
    ],
  },
  chevronDown: {
    bars: [
      { w: 0.42, h: 0.06, x: -0.1, y: 0.06, rot: 45 },
      { w: 0.42, h: 0.06, x: 0.1, y: 0.06, rot: -45 },
    ],
  },
  check: {
    bars: [
      { w: 0.3, h: 0.06, x: -0.14, y: 0.06, rot: 45 },
      { w: 0.56, h: 0.06, x: 0.06, y: -0.02, rot: -45 },
    ],
  },
  clock: { rings: [{ d: 0.78 }], bars: [{ w: 0.06, h: 0.22, y: -0.1 }, { w: 0.18, h: 0.06, x: 0.06 }] },
  arrowRight: {
    bars: [
      { w: 0.72, h: 0.06 },
      { w: 0.34, h: 0.06, x: 0.16, y: -0.14, rot: 45 },
      { w: 0.34, h: 0.06, x: 0.16, y: 0.14, rot: -45 },
    ],
  },
  menu: {
    bars: [
      { w: 0.72, h: 0.06, y: -0.22 },
      { w: 0.72, h: 0.06 },
      { w: 0.48, h: 0.06, x: -0.12, y: 0.22 },
    ],
  },
  user: { rings: [{ d: 0.36, y: -0.16 }], bars: [{ w: 0.66, h: 0.3, y: 0.2, r: 0.3 }] },
  wallet: { rings: [{ d: 0.8 }], bars: [{ w: 0.2, h: 0.2, x: 0.2, r: 0.1 }] },
  bell: {
    rings: [{ d: 0.56, y: -0.1 }],
    bars: [{ w: 0.72, h: 0.06, y: 0.16 }, { w: 0.16, h: 0.06, y: 0.28, r: 0.08 }],
  },
  car: {
    rings: [{ d: 0.82, y: -0.06 }],
    bars: [
      { w: 0.16, h: 0.16, x: -0.2, y: 0.26, r: 0.08 },
      { w: 0.16, h: 0.16, x: 0.2, y: 0.26, r: 0.08 },
    ],
  },
  star: { text: '\u2605' },
  dot: { bars: [{ w: 0.4, h: 0.4, r: 0.2 }] },
  plus: { bars: [{ w: 0.66, h: 0.06 }, { w: 0.06, h: 0.66 }] },
  minus: { bars: [{ w: 0.66, h: 0.06 }] },
  shield: {
    rings: [{ d: 0.66 }],
    bars: [
      { w: 0.26, h: 0.06, x: -0.1, y: 0.06, rot: 45 },
      { w: 0.4, h: 0.06, x: 0.06, y: 0.02, rot: -45 },
    ],
  },
  document: { rings: [{ d: 0.62 }], bars: [{ w: 0.3, h: 0.06, y: -0.14 }, { w: 0.3, h: 0.06, y: 0.04 }] },
  camera: { rings: [{ d: 0.8 }], bars: [{ w: 0.26, h: 0.26, r: 0.13 }] },
  home: {
    bars: [
      { w: 0.5, h: 0.06, x: -0.12, y: -0.16, rot: -45 },
      { w: 0.5, h: 0.06, x: 0.12, y: -0.16, rot: 45 },
      { w: 0.5, h: 0.36, y: 0.16, r: 0 },
    ],
  },
  list: {
    bars: [
      { w: 0.5, h: 0.06, x: 0.1, y: -0.26 },
      { w: 0.5, h: 0.06, x: 0.1, y: -0.02 },
      { w: 0.5, h: 0.06, x: 0.1, y: 0.22 },
    ],
  },
  settings: { rings: [{ d: 0.5 }], bars: [{ w: 0.16, h: 0.16, r: 0.08 }] },
  phone: { rings: [{ d: 0.5 }], bars: [{ w: 0.5, h: 0.78, r: 0.12 }] },
  route: {
    rings: [{ d: 0.2, x: -0.2, y: -0.2 }],
    bars: [
      { w: 0.2, h: 0.2, x: 0.2, y: 0.2, r: 0.1 },
      { w: 0.06, h: 0.5, rot: 18 },
    ],
  },
};

export function Icon({
  name,
  size = 20,
  color = palette.ink,
  weight = 2,
}: {
  name: IconName;
  size?: number;
  color?: string;
  weight?: number;
}) {
  const s = size;
  const resolved: IconName = LEGACY[name as string] ?? name;
  const glyph = GLYPHS[resolved];

  if (!glyph) return <View style={{ width: s, height: s }} />;

  if (glyph.text) {
    return (
      <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color, fontSize: s, lineHeight: s * 1.05, fontWeight: '700' }}>
          {glyph.text}
        </Text>
      </View>
    );
  }

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}
    >
      {(glyph.rings ?? []).map((ring, index) => (
        <View
          key={`r${index}`}
          style={{
            position: 'absolute',
            width: s * ring.d,
            height: s * ring.d,
            borderRadius: (s * ring.d) / 2,
            borderWidth: weight,
            borderColor: color,
            transform: [{ translateX: s * (ring.x ?? 0) }, { translateY: s * (ring.y ?? 0) }],
          }}
        />
      ))}
      {(glyph.bars ?? []).map((bar, index) => (
        <View
          key={`b${index}`}
          style={{
            position: 'absolute',
            width: s * bar.w,
            height: s * bar.h,
            borderRadius: bar.r === undefined ? weight : s * bar.r,
            backgroundColor: color,
            transform: [
              { translateX: s * (bar.x ?? 0) },
              { translateY: s * (bar.y ?? 0) },
              { rotate: `${bar.rot ?? 0}deg` },
            ],
          }}
        />
      ))}
    </View>
  );
}

/* ------------------------------------------------------------------ *
 * Screen shell
 * ------------------------------------------------------------------ */
export function Screen({
  children,
  scroll = true,
  style,
  edges = ['top', 'left', 'right'],
  background = palette.canvas,
  contentStyle,
}: {
  children: ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
  edges?: Array<'top' | 'bottom' | 'left' | 'right'>;
  background?: string;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const route = useRoute();
  const { user } = useApp();
  const detailRoutes = [
    'Login', 'Register', 'ForgotPassword', 'VerifyAccount', 'Search', 'Categories',
    'Category', 'Service', 'Provider', 'Request', 'SavedLocations', 'Matching',
    'Booking', 'Notifications', 'Settings', 'Support', 'Review',
  ];
  const showBack = detailRoutes.includes(route.name) && !(route.name === 'Settings' && navigation.getState().type === 'tab');
  const goBack = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else if (['Login', 'Register', 'ForgotPassword'].includes(route.name)) navigation.navigate('Welcome');
    else if (user?.role === 'service_provider') navigation.navigate('ProviderTabs', { screen: 'Dashboard' });
    else navigation.navigate('MainTabs', { screen: 'Discover' });
  };
  const backControl = showBack ? (
    <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack}
      style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 8, paddingHorizontal: 4 }}>
      <Text style={{ color: palette.brandInk, fontSize: 26, lineHeight: 30 }}>‹</Text>
      <Text style={{ color: palette.brandInk, fontSize: 15, fontWeight: '700' }}>Back</Text>
    </Pressable>
  ) : null;
  const body = scroll ? (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.screenContent, contentStyle]}
      showsVerticalScrollIndicator={false}
    >
      {backControl}
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.screenContent, styles.fill, contentStyle]}>{backControl}{children}</View>
  );

  return (
    <SafeAreaView edges={edges} style={[styles.safeArea, { backgroundColor: background }, style]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.fill}
      >
        {body}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Full-bleed screen with no padding — used by map-first layouts. */
export function MapScreen({ children }: { children: ReactNode }) {
  return <View style={[styles.fill, { backgroundColor: palette.canvas }]}>{children}</View>;
}

/* ------------------------------------------------------------------ *
 * Typography
 * ------------------------------------------------------------------ */
export function Display({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[type.display, { color: palette.ink }, style]}>{children}</Text>;
}

export function Heading({
  children,
  subtitle,
  style,
}: {
  children: ReactNode;
  subtitle?: string;
  style?: StyleProp<TextStyle>;
}) {
  return (
    <View style={styles.heading}>
      <Text style={[type.title, { color: palette.ink }, style]}>{children}</Text>
      {subtitle ? <Text style={[type.body, { color: palette.muted }]}>{subtitle}</Text> : null}
    </View>
  );
}

export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[type.overline, { color: palette.muted }, style]}>{children}</Text>;
}

export function Body({
  children,
  tone = 'default',
  style,
}: {
  children: ReactNode;
  tone?: 'default' | 'muted' | 'strong';
  style?: StyleProp<TextStyle>;
}) {
  return (
    <Text
      style={[
        tone === 'strong' ? type.bodyStrong : type.body,
        { color: tone === 'muted' ? palette.muted : palette.ink },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/* ------------------------------------------------------------------ *
 * Buttons
 * ------------------------------------------------------------------ */
export function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  accessibilityLabel,
  icon,
  size = 'lg',
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'dark' | 'secondary' | 'ghost' | 'danger' | 'text';
  loading?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  icon?: IconName;
  size?: 'lg' | 'md' | 'sm';
  style?: StyleProp<ViewStyle>;
}) {
  const isSolid = variant === 'primary' || variant === 'dark' || variant === 'danger';
  const fg = isSolid ? palette.white : palette.ink;
  const height =
    size === 'lg' ? layout.controlHeight : size === 'md' ? layout.controlHeightSm : 36;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { minHeight: height, borderRadius: size === 'sm' ? radius.sm : radius.md },
        variant === 'primary' && { backgroundColor: palette.brand },
        variant === 'dark' && { backgroundColor: palette.ink },
        variant === 'danger' && { backgroundColor: palette.danger },
        variant === 'secondary' && {
          backgroundColor: palette.white,
          borderWidth: 1.5,
          borderColor: palette.lineStrong,
        },
        variant === 'ghost' && { backgroundColor: palette.surfaceAlt },
        variant === 'text' && { backgroundColor: 'transparent', minHeight: 36 },
        pressed && { opacity: 0.86 },
        (disabled || loading) && { opacity: 0.45 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={isSolid ? palette.white : palette.ink} />
      ) : (
        <View style={styles.buttonInner}>
          <Text
            style={[
              type.button,
              { color: variant === 'text' ? palette.brandInk : fg },
              size === 'sm' && { fontSize: 14 },
            ]}
          >
            {title}
          </Text>
          {icon ? (
            <Icon name={icon} size={18} color={variant === 'text' ? palette.brandInk : fg} />
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

/** Circular icon button used for map controls. */
export function IconButton({
  name,
  onPress,
  accessibilityLabel,
  tone = 'light',
  size = 44,
}: {
  name: IconName;
  onPress: () => void;
  accessibilityLabel: string;
  tone?: 'light' | 'dark' | 'brand';
  size?: number;
}) {
  const bg = tone === 'dark' ? palette.ink : tone === 'brand' ? palette.brand : palette.white;
  const fg = tone === 'light' ? palette.ink : palette.white;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        shadow.control,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
        pressed && { opacity: 0.85 },
      ]}
    >
      <Icon name={name} size={size * 0.44} color={fg} />
    </Pressable>
  );
}

/* ------------------------------------------------------------------ *
 * Surfaces
 * ------------------------------------------------------------------ */
export function Card({
  children,
  onPress,
  style,
  padded = true,
  floating = false,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  floating?: boolean;
}) {
  const base = [styles.card, padded && { padding: spacing.lg }, floating && shadow.card, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [...base, pressed && { opacity: 0.9 }]}
    >
      {children}
    </Pressable>
  );
}

/** White rounded sheet that floats over the map. */
export function Sheet({
  children,
  style,
  handle = true,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  handle?: boolean;
}) {
  return (
    <View style={[styles.sheet, shadow.sheet, style]}>
      {handle ? <View style={styles.sheetHandle} /> : null}
      {children}
    </View>
  );
}

/**
 * Draggable bottom sheet. Collapsed it shows `peek`; dragging up reveals the
 * full content. Core Animated + PanResponder, so no extra native dependency.
 */
export function BottomSheet({
  children,
  peek = layout.sheetPeek,
  expandedHeight,
  style,
}: {
  children: ReactNode;
  peek?: number;
  expandedHeight?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const [expanded, setExpanded] = useState(false);
  const [contentHeight, setContentHeight] = useState(expandedHeight ?? 420);
  const translate = useRef(new Animated.Value(0)).current;
  const offsetRef = useRef(0);

  const maxLift = Math.max(0, contentHeight - peek);

  const animateTo = useCallback(
    (toExpanded: boolean) => {
      setExpanded(toExpanded);
      Animated.timing(translate, {
        toValue: toExpanded ? -maxLift : 0,
        duration: motion.base,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    },
    [maxLift, translate],
  );

  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6,
        onPanResponderGrant: () => {
          offsetRef.current = expanded ? -maxLift : 0;
        },
        onPanResponderMove: (_, g) => {
          const next = Math.min(0, Math.max(-maxLift, offsetRef.current + g.dy));
          translate.setValue(next);
        },
        onPanResponderRelease: (_, g) => {
          const current = offsetRef.current + g.dy;
          animateTo(current < -maxLift / 2 || g.vy < -0.4);
        },
      }),
    [animateTo, expanded, maxLift, translate],
  );

  return (
    <Animated.View
      style={[
        styles.bottomSheet,
        shadow.sheet,
        { paddingBottom: Math.max(insets.bottom, spacing.md) },
        { transform: [{ translateY: translate }] },
        style,
      ]}
    >
      <View {...responder.panHandlers}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={expanded ? 'Collapse panel' : 'Expand panel'}
          onPress={() => animateTo(!expanded)}
          style={styles.sheetGrabber}
        >
          <View style={styles.sheetHandle} />
        </Pressable>
      </View>
      <View
        onLayout={(event) => {
          const h = event.nativeEvent.layout.height;
          if (h > 0) setContentHeight(h + peek);
        }}
      >
        {children}
      </View>
    </Animated.View>
  );
}

/* ------------------------------------------------------------------ *
 * Form controls
 * ------------------------------------------------------------------ */
export function TextField({
  label,
  error,
  style,
  onBlur,
  onFocus,
  hint,
  ...props
}: TextInputProps & { label: string; error?: string; hint?: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.fieldWrap}>
      <Text style={[type.smallStrong, { color: palette.inkSoft }]}>{label}</Text>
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
        placeholderTextColor={palette.faint}
        style={[
          styles.input,
          focused && { borderColor: palette.ink, borderWidth: 1.5 },
          Boolean(error) && { borderColor: palette.danger },
          style,
        ]}
        {...props}
      />
      {hint && !error ? (
        <Text style={[type.caption, { color: palette.muted }]}>{hint}</Text>
      ) : null}
      {error ? <Text style={[type.caption, { color: palette.danger }]}>{error}</Text> : null}
    </View>
  );
}

/** Bolt-style address row: leading dot, label, value, trailing chevron. */
export function AddressRow({
  label,
  value,
  onPress,
  tone = 'start',
  placeholder,
}: {
  label: string;
  value?: string | null;
  onPress?: () => void;
  tone?: 'start' | 'end';
  placeholder?: string;
}) {
  const content = (
    <View style={styles.addressRow}>
      <View style={styles.addressRail}>
        <View
          style={[
            styles.addressDot,
            tone === 'end'
              ? { backgroundColor: palette.ink, borderRadius: 2 }
              : { backgroundColor: palette.brand },
          ]}
        />
      </View>
      <View style={styles.addressCopy}>
        <Text style={[type.overline, { color: palette.muted }]}>{label}</Text>
        <Text
          numberOfLines={1}
          style={[type.bodyStrong, { color: value ? palette.ink : palette.faint, marginTop: 2 }]}
        >
          {value || placeholder || 'Choose a location'}
        </Text>
      </View>
      {onPress ? <Icon name="chevronRight" size={18} color={palette.faint} /> : null}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value ?? placeholder ?? 'choose a location'}`}
      onPress={onPress}
      style={({ pressed }) => [pressed && { opacity: 0.7 }]}
    >
      {content}
    </Pressable>
  );
}

export function Chip({
  label,
  selected = false,
  onPress,
  icon,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && { backgroundColor: palette.ink, borderColor: palette.ink },
        pressed && { opacity: 0.8 },
      ]}
    >
      {icon ? (
        <Icon name={icon} size={15} color={selected ? palette.white : palette.inkSoft} />
      ) : null}
      <Text style={[type.smallStrong, { color: selected ? palette.white : palette.inkSoft }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <View style={styles.segmented}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, active && styles.segmentActive]}
          >
            <Text style={[type.smallStrong, { color: active ? palette.ink : palette.muted }]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Horizontal step indicator used by the driver application flow. */
export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <View style={styles.stepper}>
      {steps.map((step, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <View key={step} style={styles.stepItem}>
            <View style={styles.stepTrack}>
              <View
                style={[styles.stepBar, (done || active) && { backgroundColor: palette.brand }]}
              />
            </View>
            <Text
              style={[
                type.caption,
                {
                  color: active ? palette.ink : done ? palette.inkSoft : palette.faint,
                  fontWeight: active ? '700' : '500',
                  marginTop: 6,
                },
              ]}
              numberOfLines={1}
            >
              {step}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ *
 * Feedback
 * ------------------------------------------------------------------ */
export function InlineNotice({
  message,
  kind = 'info',
}: {
  message: string;
  kind?: 'info' | 'error' | 'success' | 'warning';
}) {
  const tone =
    kind === 'error'
      ? { bg: palette.dangerSoft, fg: palette.danger }
      : kind === 'success'
        ? { bg: palette.successSoft, fg: palette.success }
        : kind === 'warning'
          ? { bg: palette.warningSoft, fg: palette.warning }
          : { bg: palette.infoSoft, fg: palette.info };
  return (
    <View
      accessibilityRole={kind === 'error' ? 'alert' : 'text'}
      style={[styles.notice, { backgroundColor: tone.bg }]}
    >
      <Text style={[type.small, { color: tone.fg }]}>{message}</Text>
    </View>
  );
}

export function EmptyState({
  icon = 'search',
  title,
  body,
  action,
}: {
  icon?: IconName;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name={icon} size={26} color={palette.inkSoft} />
      </View>
      <Text style={[type.subheading, { color: palette.ink, textAlign: 'center' }]}>{title}</Text>
      <Text style={[type.small, { color: palette.muted, textAlign: 'center' }]}>{body}</Text>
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
      <Text style={[type.subheading, { color: palette.ink }]}>{title}</Text>
      {action && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={8}>
          <Text style={[type.smallStrong, { color: palette.brandInk }]}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Divider({ inset = 0 }: { inset?: number }) {
  return (
    <View
      style={{
        height: StyleSheet.hairlineWidth,
        backgroundColor: palette.line,
        marginLeft: inset,
      }}
    />
  );
}

/* ------------------------------------------------------------------ *
 * Identity
 * ------------------------------------------------------------------ */
export function Avatar({
  name,
  uri,
  size = 48,
  ring = false,
}: {
  name: string;
  uri?: string | null;
  size?: number;
  ring?: boolean;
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
        ring && { borderWidth: 2, borderColor: palette.white },
      ]}
    >
      {uri ? (
        <Image
          accessibilityLabel={`${name} profile photo`}
          source={{ uri }}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <Text style={{ color: palette.brandInk, fontWeight: '800', fontSize: size * 0.34 }}>
          {initials}
        </Text>
      )}
    </View>
  );
}

export function Rating({
  value,
  count,
  compact = false,
}: {
  value?: number | null;
  count?: number;
  compact?: boolean;
}) {
  return (
    <View style={styles.ratingRow} accessibilityLabel={`Rated ${value ?? 0} out of 5`}>
      <Icon name="star" size={compact ? 11 : 13} color={palette.ink} />
      <Text style={[type.smallStrong, { color: palette.ink }]}>
        {value ? value.toFixed(1) : 'New'}
      </Text>
      {count !== undefined ? (
        <Text style={[type.caption, { color: palette.muted }]}>({count})</Text>
      ) : null}
    </View>
  );
}

export function Pill({
  label,
  tone = 'neutral',
}: {
  label: string;
  /** `green` / `amber` / `red` are legacy aliases kept for older screens. */
  tone?: 'brand' | 'neutral' | 'warning' | 'danger' | 'dark' | 'green' | 'amber' | 'red';
}) {
  const resolved =
    tone === 'green' ? 'brand' : tone === 'amber' ? 'warning' : tone === 'red' ? 'danger' : tone;
  const map = {
    brand: { bg: palette.brandSoft, fg: palette.brandInk },
    neutral: { bg: palette.surfaceAlt, fg: palette.inkSoft },
    warning: { bg: palette.warningSoft, fg: palette.warning },
    danger: { bg: palette.dangerSoft, fg: palette.danger },
    dark: { bg: palette.ink, fg: palette.white },
  }[resolved];
  return (
    <View style={[styles.pill, { backgroundColor: map.bg }]}>
      <Text style={[type.caption, { color: map.fg, fontWeight: '700' }]}>{label}</Text>
    </View>
  );
}

/** Small online/offline indicator dot. */
export function StatusDot({ online }: { online: boolean }) {
  return (
    <View
      style={{
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: online ? palette.brand : palette.faint,
      }}
    />
  );
}

/* ------------------------------------------------------------------ *
 * Map furniture
 * ------------------------------------------------------------------ */
/** The fixed centre pin used by Bolt's "move the map" address picker. */
export function MapCenterPin({ label }: { label?: string }) {
  return (
    <View pointerEvents="none" style={styles.centerPinWrap}>
      {label ? (
        <View style={styles.centerPinLabel}>
          <Text style={[type.caption, { color: palette.ink, fontWeight: '700' }]}>{label}</Text>
        </View>
      ) : null}
      <View style={styles.centerPin}>
        <View style={styles.centerPinCore} />
      </View>
      <View style={styles.centerPinShadow} />
    </View>
  );
}

/** Pulsing radar used while matching a professional. */
export function RadarPulse({ size = 220 }: { size?: number }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 1800,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const rings = [0, 0.33, 0.66];
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {rings.map((delay) => {
        const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] });
        const opacity = pulse.interpolate({
          inputRange: [0, 0.7, 1],
          outputRange: [0.5, 0.12, 0],
        });
        return (
          <Animated.View
            key={delay}
            style={{
              position: 'absolute',
              width: size,
              height: size,
              borderRadius: size / 2,
              borderWidth: 2,
              borderColor: palette.brand,
              opacity,
              transform: [{ scale }],
            }}
          />
        );
      })}
      <View
        style={{
          width: size * 0.3,
          height: size * 0.3,
          borderRadius: size * 0.15,
          backgroundColor: palette.brand,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name="pin" size={size * 0.14} color={palette.white} weight={2.4} />
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ *
 * Layout helpers
 * ------------------------------------------------------------------ */
export function Row({
  children,
  gap = spacing.sm,
  align = 'center',
  justify = 'flex-start',
  style,
}: {
  children: ReactNode;
  gap?: number;
  align?: ViewStyle['alignItems'];
  justify?: ViewStyle['justifyContent'];
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[{ flexDirection: 'row', alignItems: align, justifyContent: justify, gap }, style]}
    >
      {children}
    </View>
  );
}

export function Spacer({ height = spacing.lg }: { height?: number }) {
  return <View style={{ height }} />;
}

/** Sticky footer that sits above the safe area, Bolt-style. */
export function StickyFooter({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.stickyFooter, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
      {children}
    </View>
  );
}

/* ------------------------------------------------------------------ *
 * Styles
 * ------------------------------------------------------------------ */
const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  fill: { flex: 1 },
  screenContent: {
    flexGrow: 1,
    paddingHorizontal: layout.gutter,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  heading: { gap: spacing.xs + 2 },

  button: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
  buttonInner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconButton: { alignItems: 'center', justifyContent: 'center' },

  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.line,
  },
  sheet: {
    backgroundColor: palette.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: layout.gutter,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  bottomSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: palette.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: layout.gutter,
    paddingTop: spacing.xs,
  },
  sheetGrabber: { alignItems: 'center', paddingVertical: spacing.sm },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: palette.lineStrong,
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },

  fieldWrap: { gap: spacing.xs + 2 },
  input: {
    minHeight: 52,
    backgroundColor: palette.surfaceAlt,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    color: palette.ink,
    fontSize: 15,
  },

  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  addressRail: { width: 14, alignItems: 'center' },
  addressDot: { width: 10, height: 10, borderRadius: 5 },
  addressCopy: { flex: 1 },

  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm + 1,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.white,
  },

  segmented: {
    flexDirection: 'row',
    backgroundColor: palette.surfaceAlt,
    borderRadius: radius.md,
    padding: 3,
    gap: 3,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.sm + 1,
  },
  segmentActive: {
    backgroundColor: palette.white,
    shadowColor: '#0B1A12',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },

  stepper: { flexDirection: 'row', gap: spacing.sm },
  stepItem: { flex: 1 },
  stepTrack: { height: 4, borderRadius: 2, backgroundColor: palette.line, overflow: 'hidden' },
  stepBar: { flex: 1, backgroundColor: 'transparent' },

  notice: { borderRadius: radius.md, padding: spacing.md + 1 },
  empty: { alignItems: 'center', paddingVertical: spacing.xxxl, gap: spacing.sm + 2 },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: palette.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  emptyAction: { width: '100%', marginTop: spacing.sm },

  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },

  avatar: {
    backgroundColor: palette.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  pill: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
  },

  centerPinWrap: { alignItems: 'center', justifyContent: 'center' },
  centerPin: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: palette.ink,
    borderWidth: 3,
    borderColor: palette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerPinCore: { width: 6, height: 6, borderRadius: 3, backgroundColor: palette.brand },
  centerPinShadow: {
    width: 10,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(9,14,18,0.25)',
    marginTop: 3,
  },
  centerPinLabel: {
    backgroundColor: palette.white,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    marginBottom: spacing.sm,
    shadowColor: '#0B1A12',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },

  stickyFooter: {
    backgroundColor: palette.white,
    borderTopWidth: 1,
    borderTopColor: palette.line,
    paddingHorizontal: layout.gutter,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
});

export const uiStyles = styles;
