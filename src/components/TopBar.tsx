import type { ReactNode } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { BrandMark } from '@/components/BrandMark';
import { Wordmark } from '@/components/Wordmark';
import { colors, space } from '@/design/tokens';

type Props = {
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  right?: ReactNode;
  showBrand?: boolean;
};

export function TopBar({ title, subtitle, onBack, right, showBrand = true }: Props) {
  return (
    <View style={styles.bar}>
      <View style={styles.left}>
        {onBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={onBack}
            hitSlop={10}
            style={({ pressed }) => [styles.back, pressed ? styles.pressed : null]}
          >
            <Ionicons name="chevron-back" size={22} color={colors.navy} />
          </Pressable>
        ) : showBrand ? (
          <View style={styles.brand}>
            <BrandMark size={36} />
            <View>
              <Wordmark size={23} />
              {subtitle ? (
                <AppText variant="caption" style={styles.subtitle}>
                  {subtitle}
                </AppText>
              ) : null}
            </View>
          </View>
        ) : null}
        {title ? (
          <View style={styles.titleWrap}>
            <AppText variant="title" numberOfLines={1}>
              {title}
            </AppText>
            {subtitle ? (
              <AppText variant="caption" numberOfLines={1}>
                {subtitle}
              </AppText>
            ) : null}
          </View>
        ) : null}
      </View>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
    paddingBottom: space.md,
    backgroundColor: colors.paper,
  },
  left: { flexDirection: 'row', alignItems: 'center', gap: space.md, flexShrink: 1 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  subtitle: { marginTop: -2 },
  titleWrap: { flexShrink: 1 },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.soft,
    borderWidth: 1,
    borderColor: colors.line,
  },
  pressed: { opacity: 0.7 },
  right: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
