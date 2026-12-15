import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { colors, radius, space } from '@/design/tokens';

export type OptionState = 'idle' | 'selected' | 'correct' | 'wrong';

type Props = {
  letter: string;
  text: string;
  state?: OptionState;
  onPress?: () => void;
  disabled?: boolean;
};

const palette: Record<OptionState, { border: string; bg: string; bubble: string; bubbleText: string; text: string }> = {
  idle: {
    border: colors.line,
    bg: colors.paper,
    bubble: colors.soft,
    bubbleText: colors.navy,
    text: colors.navy,
  },
  selected: {
    border: colors.coral,
    bg: colors.coralSoft,
    bubble: colors.coral,
    bubbleText: colors.white,
    text: colors.navy,
  },
  correct: {
    border: colors.success,
    bg: colors.successSoft,
    bubble: colors.success,
    bubbleText: colors.white,
    text: colors.navy,
  },
  wrong: {
    border: colors.coral,
    bg: colors.coralSoft,
    bubble: colors.coral,
    bubbleText: colors.white,
    text: colors.navy,
  },
};

export function OptionRow({ letter, text, state = 'idle', onPress, disabled }: Props) {
  const colorsForState = palette[state];
  const icon =
    state === 'correct' ? 'checkmark-circle' : state === 'wrong' ? 'close-circle' : state === 'selected' ? 'radio-button-on' : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: state === 'selected', disabled }}
      onPress={onPress}
      disabled={disabled || !onPress}
      style={({ pressed }) => [
        styles.row,
        {
          borderColor: colorsForState.border,
          backgroundColor: colorsForState.bg,
          opacity: pressed ? 0.86 : 1,
        },
      ]}
    >
      <View style={[styles.bubble, { backgroundColor: colorsForState.bubble }]}>
        <AppText style={[styles.letter, { color: colorsForState.bubbleText }]}>{letter}</AppText>
      </View>
      <AppText style={[styles.text, { color: colorsForState.text }]}>{text}</AppText>
      {icon ? (
        <Ionicons
          name={icon}
          size={19}
          color={state === 'correct' ? colors.success : state === 'wrong' ? colors.coral : colors.coral}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
    paddingVertical: 13,
    paddingHorizontal: 13,
    borderRadius: radius.md,
    borderWidth: 1.5,
    minHeight: 54,
  },
  bubble: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  letter: { fontFamily: 'PublicSans_700Bold', fontSize: 12 },
  text: { flex: 1, fontFamily: 'PublicSans_500Medium', fontSize: 15, lineHeight: 21 },
});
