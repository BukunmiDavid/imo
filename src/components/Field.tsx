import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { AppText } from '@/components/AppText';
import { colors, radius, space } from '@/design/tokens';

type Props = TextInputProps & {
  label: string;
  optional?: boolean;
  error?: string | null;
};

export function Field({ label, optional, error, style, multiline, ...rest }: Props) {
  return (
    <View style={styles.wrap}>
      <AppText variant="label" style={styles.label}>
        {label}
        {optional ? <AppText variant="caption"> (optional)</AppText> : null}
      </AppText>
      <TextInput
        placeholderTextColor={colors.mutedSoft}
        style={[
          styles.input,
          multiline ? styles.multiline : null,
          error ? styles.inputError : null,
          style,
        ]}
        multiline={multiline}
        {...rest}
      />
      {error ? (
        <AppText variant="caption" color={colors.coralDeep} style={styles.error}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { fontSize: 12, letterSpacing: 0.2 },
  input: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.paper,
    paddingHorizontal: space.md,
    paddingVertical: 12,
    fontFamily: 'PublicSans_500Medium',
    fontSize: 15,
    color: colors.navy,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  inputError: { borderColor: colors.coral },
  error: { marginTop: 1 },
});
