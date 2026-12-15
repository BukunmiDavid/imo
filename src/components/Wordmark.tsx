import { Text } from 'react-native';
import { colors } from '@/design/tokens';

type Props = {
  size?: number;
  color?: string;
};

/**
 * The name is ìmọ̀: i + combining grave, m, o + dot below, combining grave.
 * Noto Sans ships the Yoruba glyphs; system fonts are used as a fallback by
 * React Native when a glyph is missing.
 */
export const WORDMARK = '\u00ECm\u1ECD\u0300';

export function Wordmark({ size = 26, color = colors.navy }: Props) {
  return (
    <Text
      accessibilityRole="header"
      accessibilityLabel="ìmọ̀"
      style={{
        fontFamily: 'NotoSans_700Bold',
        fontSize: size,
        lineHeight: size * 1.24,
        letterSpacing: -0.4,
        color,
      }}
    >
      {WORDMARK}
    </Text>
  );
}
