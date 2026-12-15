import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from '@/components/AppText';
import { colors, space } from '@/design/tokens';

type Props = {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: object;
};

export function SectionHeader({ title, actionLabel, onAction, style }: Props) {
  return (
    <View style={[styles.row, style]}>
      <AppText variant="h2" style={styles.title}>
        {title}
      </AppText>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={8} style={styles.action}>
          <AppText variant="label" color={colors.coralDeep}>
            {actionLabel}
          </AppText>
          <Ionicons name="chevron-forward" size={14} color={colors.coralDeep} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    marginTop: space.xxl,
    marginBottom: space.md,
  },
  title: { fontSize: 19 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 2 },
});
