import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PublicSans_400Regular } from '@expo-google-fonts/public-sans/400Regular';
import { PublicSans_500Medium } from '@expo-google-fonts/public-sans/500Medium';
import { PublicSans_600SemiBold } from '@expo-google-fonts/public-sans/600SemiBold';
import { PublicSans_700Bold } from '@expo-google-fonts/public-sans/700Bold';
import { PublicSans_800ExtraBold } from '@expo-google-fonts/public-sans/800ExtraBold';
import { SpaceGrotesk_600SemiBold } from '@expo-google-fonts/space-grotesk/600SemiBold';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { NotoSans_700Bold } from '@expo-google-fonts/noto-sans/700Bold';
import { AppText } from '@/components/AppText';
import { BrandMark } from '@/components/BrandMark';
import { Button } from '@/components/Button';
import { Wordmark } from '@/components/Wordmark';
import { colors, space } from '@/design/tokens';
import { useAppStore } from '@/state/store';

SplashScreen.preventAutoHideAsync().catch(() => {
  // The splash may already be hidden during fast refresh.
});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    PublicSans_400Regular,
    PublicSans_500Medium,
    PublicSans_600SemiBold,
    PublicSans_700Bold,
    PublicSans_800ExtraBold,
    NotoSans_700Bold,
  });

  const ready = useAppStore((state) => state.ready);
  const bootError = useAppStore((state) => state.bootError);
  const bootstrap = useAppStore((state) => state.bootstrap);

  useEffect(() => {
    if (!fontsLoaded && !fontError) return;
    bootstrap();
  }, [fontsLoaded, fontError, bootstrap]);

  useEffect(() => {
    if ((fontsLoaded || fontError) && ready) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError, ready]);

  const shouldShowBoot = !ready || (!fontsLoaded && !fontError);

  return (
    <SafeAreaProvider>
      <StatusBar style={shouldShowBoot || bootError ? 'light' : 'dark'} />
      {bootError ? (
        <View style={styles.boot}>
          <BrandMark size={58} />
          <Wordmark size={34} color={colors.white} />
          <AppText style={styles.errorTitle}>The offline pack could not be opened</AppText>
          <AppText style={styles.errorBody}>{bootError}</AppText>
          <Button
            label="Try again"
            variant="sun"
            onPress={() => {
              useAppStore.setState({ ready: false, bootError: null });
              bootstrap();
            }}
          />
        </View>
      ) : shouldShowBoot ? (
        <View style={styles.boot}>
          <BrandMark size={58} />
          <Wordmark size={34} color={colors.white} />
          <ActivityIndicator color={colors.amber} style={styles.spinner} />
          <AppText style={styles.loading}>Preparing your offline question bank…</AppText>
        </View>
      ) : (
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'slide_from_right',
            contentStyle: { backgroundColor: colors.paper },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ animation: 'none' }} />
          <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="exam" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="results" options={{ gestureEnabled: false }} />
          <Stack.Screen name="review" />
          <Stack.Screen name="game" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="profile-edit" />
        </Stack>
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xxl,
    gap: space.md,
  },
  spinner: { marginTop: space.xl },
  loading: {
    color: '#C7C7E8',
    fontFamily: 'PublicSans_400Regular',
    fontSize: 13,
  },
  errorTitle: {
    color: colors.white,
    fontFamily: 'PublicSans_700Bold',
    fontSize: 18,
    marginTop: space.lg,
    textAlign: 'center',
  },
  errorBody: {
    color: '#C7C7E8',
    fontFamily: 'PublicSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: space.md,
  },
});
