import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { colors, radius, shadow, space } from '@/design/tokens';

type Props = {
  children: ReactNode;
  style?: ViewStyle;
  padded?: boolean;
  tone?: 'paper' | 'soft' | 'coral' | 'amber' | 'navy';
  flat?: boolean;
};

export function Card({ children, style, padded = true, tone = 'paper', flat }: Props) {
  return (
    <View
      style={[
        styles.base,
        padded ? styles.padded : null,
        { backgroundColor: tones[tone] },
        tone === 'paper' && !flat ? shadow.card : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const tones = {
  paper: colors.paper,
  soft: colors.soft,
  coral: colors.coralSoft,
  amber: colors.amberSoft,
  navy: colors.navy,
} as const;

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
  },
  padded: { padding: space.lg },
});
