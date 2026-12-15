import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewProps, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { colors, space } from '@/design/tokens';

type ScreenProps = {
  children: ReactNode;
  tone?: 'paper' | 'canvas' | 'navy';
  edges?: Edge[];
  style?: ViewStyle;
};

const tones = {
  paper: colors.paper,
  canvas: colors.canvas,
  navy: colors.navy,
} as const;

export function Screen({ children, tone = 'paper', edges = ['top'], style }: ScreenProps) {
  return (
    <SafeAreaView edges={edges} style={[styles.safe, { backgroundColor: tones[tone] }]}>
      <View style={[styles.body, style]}>{children}</View>
    </SafeAreaView>
  );
}

type ScrollProps = ScrollViewProps & {
  children: ReactNode;
  padded?: boolean;
  contentStyle?: ViewStyle;
};

export function ScreenScroll({ children, padded = true, contentStyle, ...rest }: ScrollProps) {
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[padded ? styles.padded : null, contentStyle]}
      {...rest}
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: { flex: 1 },
  padded: {
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
    paddingBottom: space.xxxl + 12,
  },
});
