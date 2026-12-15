import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { AppText } from '@/components/AppText';
import { colors, radius, space } from '@/design/tokens';

type Tone = 'paper' | 'soft' | 'coral' | 'amber' | 'navy' | 'success';

const tones: Record<Tone, { bg: string; border: string; value: string; label: string }> = {
  paper: { bg: colors.paper, border: colors.line, value: colors.navy, label: colors.muted },
  soft: { bg: colors.soft, border: colors.soft, value: colors.navy, label: colors.muted },
  coral: { bg: colors.coralSoft, border: colors.coralSoft, value: colors.coralDeep, label: '#9A3B33' },
  amber: { bg: colors.amberSoft, border: colors.amberSoft, value: '#7A5200', label: '#8A6A24' },
  navy: { bg: colors.navy, border: colors.navy, value: colors.white, label: '#C7C7E8' },
  success: { bg: colors.successSoft, border: colors.successSoft, value: colors.success, label: '#3D7A58' },
};

type Props = {
  label: string;
  value: string;
  caption?: string;
  tone?: Tone;
  icon?: ReactNode;
  style?: ViewStyle;
};

export function StatTile({ label, value, caption, tone = 'paper', icon, style }: Props) {
  const palette = tones[tone];
  return (
    <View style={[styles.tile, { backgroundColor: palette.bg, borderColor: palette.border }, style]}>
      <View style={styles.head}>
        <AppText variant="caption" color={palette.label} style={styles.label}>
          {label.toUpperCase()}
        </AppText>
        {icon}
      </View>
      <AppText style={[styles.value, { color: palette.value }]}>{value}</AppText>
      {caption ? (
        <AppText variant="caption" color={palette.label} style={styles.caption}>
          {caption}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minWidth: 0,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: space.md,
    justifyContent: 'space-between',
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  label: { fontSize: 10, letterSpacing: 0.7, flexShrink: 1 },
  value: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 24, lineHeight: 29, marginTop: 4 },
  caption: { marginTop: 2 },
});
