import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { colors, radius } from '@/design/tokens';

type Props = {
  size?: number;
  style?: ViewStyle;
};

export function BrandMark({ size = 38, style }: Props) {
  return (
    <LinearGradient
      colors={[colors.coralLight, colors.coral, colors.coralDeep]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.mark,
        { width: size, height: size, borderRadius: size * 0.3 },
        style,
      ]}
    >
      <View style={styles.inner}>
        <Ionicons name="book" size={size * 0.52} color={colors.white} />
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  mark: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.coralDeep,
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  inner: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    borderRadius: radius.md,
  },
});
