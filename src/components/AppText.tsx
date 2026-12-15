import type { ReactNode } from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';
import { colors, fonts } from '@/design/tokens';

type Variant = 'display' | 'h1' | 'h2' | 'title' | 'body' | 'bodyStrong' | 'small' | 'label' | 'caption';

const variants: Record<Variant, TextStyle> = {
  display: { fontFamily: fonts.display, fontSize: 34, lineHeight: 38, letterSpacing: -0.6, color: colors.ink },
  h1: { fontFamily: fonts.display, fontSize: 27, lineHeight: 32, letterSpacing: -0.4, color: colors.ink },
  h2: { fontFamily: fonts.displaySemi, fontSize: 21, lineHeight: 26, letterSpacing: -0.2, color: colors.ink },
  title: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 22, color: colors.ink },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.muted },
  bodyStrong: { fontFamily: fonts.semi, fontSize: 15, lineHeight: 22, color: colors.ink },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.muted },
  label: { fontFamily: fonts.semi, fontSize: 13, lineHeight: 17, color: colors.ink },
  caption: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, letterSpacing: 0.2, color: colors.mutedSoft },
};

type Props = TextProps & {
  variant?: Variant;
  color?: string;
  align?: TextStyle['textAlign'];
  children?: ReactNode;
};

export function AppText({ variant = 'body', color, align, style, children, ...rest }: Props) {
  return (
    <Text {...rest} style={[variants[variant], color ? { color } : null, align ? { textAlign: align } : null, style]}>
      {children}
    </Text>
  );
}
