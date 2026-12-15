import { StyleSheet, View } from 'react-native';
import { colors, radius } from '@/design/tokens';

type Props = {
  value: number;
  height?: number;
  color?: string;
  track?: string;
  rounded?: boolean;
};

export function ProgressBar({ value, height = 8, color = colors.coral, track = colors.soft, rounded = true }: Props) {
  const pct = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return (
    <View style={[styles.track, { height, backgroundColor: track, borderRadius: rounded ? radius.pill : 4 }]}>
      <View
        style={{
          width: `${pct * 100}%`,
          height: '100%',
          backgroundColor: color,
          borderRadius: rounded ? radius.pill : 4,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: '100%', overflow: 'hidden' },
});
