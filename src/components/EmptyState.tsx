import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { colors, radius, space } from '@/design/tokens';

type Props = {
  icon?: ReactNode;
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
};

export function EmptyState({ icon, title, body, actionLabel, onAction, compact }: Props) {
  return (
    <View style={[styles.wrap, compact ? styles.compact : null]}>
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <AppText variant="bodyStrong" align="center" style={styles.title}>
        {title}
      </AppText>
      {body ? (
        <AppText variant="small" align="center" style={styles.body}>
          {body}
        </AppText>
      ) : null}
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} size="sm" variant="dark" style={styles.action} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    paddingVertical: space.xxl,
    paddingHorizontal: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
  },
  compact: { paddingVertical: space.lg },
  icon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.soft,
    marginBottom: space.md,
  },
  title: { fontSize: 16 },
  body: { marginTop: 6, maxWidth: 280 },
  action: { marginTop: space.lg },
});
