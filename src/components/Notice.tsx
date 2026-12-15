import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { colors, radius, space } from '@/design/tokens';

type Tone = 'info' | 'warning' | 'error' | 'success';

const tones: Record<Tone, { bg: string; fg: string; icon: keyof typeof Ionicons.glyphMap }> = {
  info: { bg: colors.soft, fg: colors.navy, icon: 'information-circle' },
  warning: { bg: colors.amberSoft, fg: '#7A5200', icon: 'alert-circle' },
  error: { bg: colors.coralSoft, fg: colors.coralDeep, icon: 'alert-circle' },
  success: { bg: colors.successSoft, fg: colors.success, icon: 'checkmark-circle' },
};

type Props = {
  tone?: Tone;
  message: string;
  onDismiss?: () => void;
  actionLabel?: string;
  onAction?: () => void;
};

export function Notice({ tone = 'warning', message, onDismiss, actionLabel, onAction }: Props) {
  const palette = tones[tone];
  return (
    <View style={[styles.wrap, { backgroundColor: palette.bg }]}>
      <Ionicons name={palette.icon} size={18} color={palette.fg} style={styles.icon} />
      <AppText variant="small" color={palette.fg} style={styles.message}>
        {message}
      </AppText>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <AppText variant="label" color={palette.fg}>
            {actionLabel}
          </AppText>
        </Pressable>
      ) : null}
      {onDismiss ? (
        <Pressable onPress={onDismiss} hitSlop={10} accessibilityLabel="Dismiss">
          <Ionicons name="close" size={17} color={palette.fg} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.sm,
    paddingVertical: 11,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
  },
  icon: { marginTop: 1 },
  message: { flex: 1, lineHeight: 19 },
});
