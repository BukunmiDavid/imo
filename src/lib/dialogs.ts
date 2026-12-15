import { Alert, Platform } from 'react-native';

type DestructivePrompt = {
  title: string;
  message: string;
  confirmLabel: string;
};

/**
 * Alert.alert is a no-op on react-native-web, so destructive actions need a
 * browser fallback. Native keeps the platform dialog with Cancel/Confirm.
 */
export function confirmDestructive({ title, message, confirmLabel }: DestructivePrompt): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: confirmLabel, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

export function notifyError(title: string, message: string): void {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}
