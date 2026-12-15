import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { colors, radius, space } from '@/design/tokens';

type Tone = 'coral' | 'amber' | 'navy' | 'soft' | 'success';

type Props = {
  label: string;
  tone?: Tone;
  icon?: ReactNode;
  textColor?: string;
};

const tones: Record<Tone, { bg: string; fg: string }> = {
  coral: { bg: colors.coralSoft, fg: colors.coralDeep },
  amber: { bg: colors.amberSoft, fg: '#7A5200' },
  navy: { bg: colors.navy, fg: colors.white },
  soft: { bg: colors.soft, fg: colors.muted },
  success: { bg: colors.successSoft, fg: colors.success },
};

export function Pill({ label, tone = 'soft', icon, textColor }: Props) {
  const palette = tones[tone];
  return (
    <View style={[styles.pill, { backgroundColor: palette.bg }]}>
      {icon}
      <AppText style={{ color: textColor ?? palette.fg, fontFamily: 'PublicSans_700Bold', fontSize: 12 }}>{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    marginRight: space.xs,
  },
});
