import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { AppText } from '@/components/AppText';
import { colors, radius, space } from '@/design/tokens';

type Variant = 'primary' | 'dark' | 'ghost' | 'sun' | 'game' | 'soft';
type Size = 'sm' | 'md' | 'lg';

const gradients: Record<Exclude<Variant, 'ghost' | 'soft'>, readonly [string, string, ...string[]]> = {
  primary: [colors.coralLight, colors.coral, colors.coralDeep],
  dark: [colors.navySoft, colors.navy],
  sun: ['#FFD166', colors.amber, colors.amberDeep],
  game: [colors.coral, colors.amber],
};

const sizes: Record<Size, { height: number; padding: number; fontSize: number }> = {
  sm: { height: 40, padding: 14, fontSize: 13 },
  md: { height: 48, padding: 18, fontSize: 15 },
  lg: { height: 56, padding: 20, fontSize: 16 },
};

type Props = {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  disabled?: boolean;
  loading?: boolean;
  full?: boolean;
  style?: ViewStyle;
  accessibilityLabel?: string;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  disabled,
  loading,
  full,
  style,
  accessibilityLabel,
}: Props) {
  const dims = sizes[size];
  const filled = variant !== 'ghost' && variant !== 'soft';
  const textColor = variant === 'ghost' || variant === 'soft' || variant === 'sun' ? colors.navy : colors.white;

  const content = (
    <View style={styles.row}>
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <>
          {icon}
          <AppText
            style={{ fontFamily: 'PublicSans_700Bold', fontSize: dims.fontSize, color: textColor, letterSpacing: 0.1 }}
          >
            {label}
          </AppText>
        </>
      )}
    </View>
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: Boolean(disabled || loading) }}
      disabled={disabled || loading}
      onPress={() => {
        if (!onPress) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [
        styles.base,
        {
          height: dims.height,
          paddingHorizontal: dims.padding,
          opacity: disabled ? 0.45 : pressed ? 0.9 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
        full ? styles.full : null,
        variant === 'ghost' ? styles.ghost : null,
        variant === 'soft' ? styles.soft : null,
        filled ? styles.filled : null,
        style,
      ]}
    >
      {filled ? (
        <LinearGradient
          colors={gradients[variant as Exclude<Variant, 'ghost' | 'soft'>]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradient}
        >
          {content}
        </LinearGradient>
      ) : (
        content
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  full: { width: '100%' },
  filled: {
    shadowColor: colors.navy,
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  ghost: {
    backgroundColor: colors.paper,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  soft: { backgroundColor: colors.soft },
  gradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.sm,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
