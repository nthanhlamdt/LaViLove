/**
 * Bộ thành phần giao diện dùng chung (bước 1.1): nút, ô nhập, thẻ, tiêu đề, trạng thái trống...
 * Mọi màn hình dùng các thành phần này để giữ đúng phong cách "Kẹo bông".
 */
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput,
  View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';
import { Icon } from './Icon';

/* ---------- Khung màn hình ---------- */

export function Screen({ children, scroll = true, alt = false, edges = ['top', 'bottom'], contentStyle }: {
  children: ReactNode; scroll?: boolean; alt?: boolean; edges?: Edge[]; contentStyle?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const bg = { backgroundColor: alt ? colors.backgroundAlt : colors.background };
  const inner = [{ padding: 20, gap: 16, flexGrow: 1 }, contentStyle];
  return (
    <SafeAreaView style={[{ flex: 1 }, bg]} edges={edges}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView contentContainerStyle={inner} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        ) : (
          <View style={[{ flex: 1 }, inner]}>{children}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Thanh trên cùng: nút quay lại + tiêu đề */
export function Header({ title, right, onBack }: { title?: string; right?: ReactNode; onBack?: () => void }) {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  return (
    <View style={s.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Quay lại"
        onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
        style={s.iconBtn}
      >
        <Icon name="back" color={colors.text} />
      </Pressable>
      {title ? <Text style={s.headerTitle} numberOfLines={1}>{title}</Text> : <View style={{ flex: 1 }} />}
      {right ?? <View style={{ width: 44 }} />}
    </View>
  );
}

/* ---------- Chữ ---------- */

export function Title({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const s = useStyles(makeStyles);
  return <Text style={[s.title, style]}>{children}</Text>;
}

export function Body({ children, muted, style }: { children: ReactNode; muted?: boolean; style?: StyleProp<TextStyle> }) {
  const s = useStyles(makeStyles);
  return <Text style={[s.body, muted && s.muted, style]}>{children}</Text>;
}

export function Label({ children }: { children: ReactNode }) {
  const s = useStyles(makeStyles);
  return <Text style={s.label}>{children}</Text>;
}

/* ---------- Nút ---------- */

type ButtonProps = {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'lavender' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, onPress, variant = 'primary', loading, disabled, icon, style }: ButtonProps) {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const solid = variant === 'primary' || variant === 'lavender';
  const bg = variant === 'primary' ? colors.primary : variant === 'lavender' ? colors.lavender : undefined;
  const shadow = variant === 'primary' ? colors.primaryPressed : colors.lavenderPressed;
  const textColor = solid ? colors.onPrimary : variant === 'danger' ? colors.danger : variant === 'ghost' ? colors.lavender : colors.text;
  const off = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy: loading }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        solid && { backgroundColor: bg, borderBottomWidth: pressed ? 2 : 6, borderBottomColor: shadow, transform: [{ translateY: pressed ? 4 : 0 }] },
        variant === 'secondary' && s.btnSecondary,
        variant === 'danger' && s.btnDanger,
        variant === 'ghost' && s.btnGhost,
        !solid && pressed && { opacity: 0.7 },
        off && { opacity: 0.55 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={textColor} /> : icon}
      <Text style={[s.btnText, { color: textColor }]}>{title}</Text>
    </Pressable>
  );
}

/** Nút tròn chỉ có biểu tượng */
export function IconButton({ children, onPress, label, style }: {
  children: ReactNode; onPress?: () => void; label: string; style?: StyleProp<ViewStyle>;
}) {
  const s = useStyles(makeStyles);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.iconBtn, pressed && { opacity: 0.7 }, style]}>
      {children}
    </Pressable>
  );
}

/* ---------- Ô nhập ---------- */

export function TextField({ label, error, hint, style, ...props }: TextInputProps & { label: string; error?: string | null; hint?: string }) {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      <TextInput
        placeholderTextColor={colors.placeholder}
        {...props}
        onFocus={(e) => { setFocused(true); props.onFocus?.(e); }}
        onBlur={(e) => { setFocused(false); props.onBlur?.(e); }}
        style={[s.input, focused && { borderColor: colors.lavender }, !!error && { borderColor: colors.danger }, style]}
        accessibilityLabel={label}
      />
      {error ? <Text style={s.error}>{error}</Text> : hint ? <Text style={s.hint}>{hint}</Text> : null}
    </View>
  );
}

/**
 * Ô nhập ngày dạng ngày / tháng / năm.
 * Dùng 3 ô số cho chắc chạy được trên mọi máy (kể cả bản web).
 */
export function DateField({ label, value, onChange, error }: {
  label: string; value: Date | null; onChange: (d: Date | null) => void; error?: string | null;
}) {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const [parts, setParts] = useState(() => ({
    d: value ? String(value.getDate()) : '',
    m: value ? String(value.getMonth() + 1) : '',
    y: value ? String(value.getFullYear()) : '',
  }));

  const update = (key: 'd' | 'm' | 'y', text: string) => {
    const next = { ...parts, [key]: text.replace(/\D/g, '') };
    setParts(next);
    const d = Number(next.d), m = Number(next.m), y = Number(next.y);
    const date = new Date(y, m - 1, d);
    const valid = next.y.length === 4 && date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
    onChange(valid ? date : null);
  };

  const box = (key: 'd' | 'm' | 'y', placeholder: string, max: number, flex: number) => (
    <TextInput
      value={parts[key]}
      onChangeText={(t) => update(key, t)}
      placeholder={placeholder}
      placeholderTextColor={colors.placeholder}
      keyboardType="number-pad"
      maxLength={max}
      accessibilityLabel={`${label}: ${placeholder}`}
      style={[s.input, { flex, minWidth: 0, textAlign: 'center' }, !!error && { borderColor: colors.danger }]}
    />
  );

  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {box('d', 'Ngày', 2, 1)}
        {box('m', 'Tháng', 2, 1)}
        {box('y', 'Năm', 4, 1.4)}
      </View>
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );
}

/* ---------- Thẻ, ảnh đại diện, trạng thái trống ---------- */

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const s = useStyles(makeStyles);
  if (onPress) {
    return (
      <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.card, pressed && { opacity: 0.85 }, style]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[s.card, style]}>{children}</View>;
}

export function Avatar({ uri, size = 48, fallback }: { uri?: string | null; size?: number; fallback: ReactNode }) {
  const { colors } = useTheme();
  const base = { width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor: colors.surface };
  if (uri) return <Image source={{ uri }} style={base} accessibilityIgnoresInvertColors />;
  return <View style={[base, { backgroundColor: colors.blush, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }]}>{fallback}</View>;
}

/** Trạng thái trống: hình minh hoạ + tiêu đề + mô tả + một nút hành động rõ ràng */
export function EmptyState({ art, title, description, action }: {
  art: ReactNode; title: string; description: string; action?: ReactNode;
}) {
  const s = useStyles(makeStyles);
  return (
    <View style={s.empty}>
      <View style={s.emptyArt}>{art}</View>
      <Text style={[s.title, { textAlign: 'center', fontSize: 26 }]}>{title}</Text>
      <Text style={[s.body, s.muted, { textAlign: 'center', maxWidth: 300 }]}>{description}</Text>
      {action ? <View style={{ marginTop: 6, alignSelf: 'stretch' }}>{action}</View> : null}
    </View>
  );
}

/** Thông báo lỗi nhỏ trong form */
export function ErrorText({ children }: { children: ReactNode }) {
  const s = useStyles(makeStyles);
  if (!children) return null;
  return <Text style={[s.error, { textAlign: 'center' }]} accessibilityLiveRegion="polite">{children}</Text>;
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    headerTitle: { flex: 1, fontFamily: fonts.display, fontSize: 22, color: c.text },
    iconBtn: {
      width: 44, height: 44, borderRadius: radius.sm, backgroundColor: c.surface, alignItems: 'center',
      justifyContent: 'center', borderWidth: 2, borderColor: c.border,
    },
    title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: c.text },
    body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: c.text },
    muted: { color: c.textMuted },
    label: { fontFamily: fonts.bodyBlack, fontSize: 14, color: c.text },
    btn: { minHeight: 56, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20 },
    btnSecondary: { backgroundColor: c.surface, borderWidth: 2, borderColor: c.border, minHeight: 52 },
    btnDanger: { backgroundColor: c.surface, borderWidth: 2, borderColor: c.danger, minHeight: 52 },
    btnGhost: { minHeight: 44 },
    btnText: { fontFamily: fonts.bodyBlack, fontSize: 17 },
    input: {
      minHeight: 54, borderRadius: 16, borderWidth: 2, borderColor: c.lilac, backgroundColor: c.surface,
      paddingHorizontal: 16, fontFamily: fonts.bodySemi, fontSize: 16, color: c.text,
    },
    error: { fontFamily: fonts.bodyBold, fontSize: 13, color: c.danger },
    hint: { fontFamily: fonts.body, fontSize: 13, color: c.textMuted },
    card: { backgroundColor: c.surface, borderRadius: radius.lg, padding: 16, gap: 10 },
    empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 24 },
    emptyArt: { width: 220, height: 200, borderRadius: 110, backgroundColor: c.blushSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  });
