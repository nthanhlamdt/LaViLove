import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { Baloo2_700Bold, Baloo2_800ExtraBold } from '@expo-google-fonts/baloo-2';
import { Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold } from '@expo-google-fonts/nunito';
import { SessionProvider, useSession } from '@/lib/session';
import { usePushNotifications } from '@/lib/push';
import { HugOverlay } from '@/components/HugOverlay';
import { WebFrame } from '@/components/WebFrame';
import { ThemeProvider, useTheme } from '@/theme/theme';

// Giữ màn hình chờ cho tới khi tải xong font và thông tin đăng nhập
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Baloo2_700Bold,
    Baloo2_800ExtraBold,
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
  });

  if (!fontsLoaded && !fontError) return null;

  return (
    <SessionProvider>
      <ThemedApp />
    </SessionProvider>
  );
}

function ThemedApp() {
  const { me } = useSession();
  return (
    <ThemeProvider preference={me?.user.settings?.theme ?? 'system'} pack={me?.user.settings?.colorPack}>
      <WebFrame>
        <Navigator />
      </WebFrame>
    </ThemeProvider>
  );
}

/**
 * Ai được vào màn nào (mục 5 của plan.md):
 * - Chưa đăng nhập: Chào mừng, Đăng ký, Đăng nhập
 * - Đã đăng nhập, chưa ghép đôi: Tạo hồ sơ, Ghép đôi
 * - Đã ghép đôi: không gian chung (5 tab) và các màn phụ
 * Vào nhầm màn không được phép thì tự chuyển sang màn đầu tiên được phép.
 */
function Navigator() {
  const { ready, token, me } = useSession();
  const { colors, dark } = useTheme();

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  const signedIn = Boolean(token && me);
  const paired = Boolean(me?.couple);

  // Đã ghép đôi thì đăng ký thông báo đẩy (bước 2.6)
  usePushNotifications(ready && signedIn && paired);

  if (!ready) return null;

  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="welcome" />
          <Stack.Screen name="register" />
          <Stack.Screen name="login" />
          <Stack.Screen name="forgot" />
        </Stack.Protected>

        <Stack.Protected guard={signedIn && !paired}>
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="pair" />
        </Stack.Protected>

        <Stack.Protected guard={signedIn && paired}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="couple-setup" />
          <Stack.Screen name="anniversaries" />
          <Stack.Screen name="question-history" />
          <Stack.Screen name="mood" />
          <Stack.Screen name="messages" />
          <Stack.Screen name="letters" />
          <Stack.Screen name="challenge-series" />
          <Stack.Screen name="points" />
          <Stack.Screen name="badges" />
          <Stack.Screen name="media/[id]" />
          <Stack.Screen name="memory" />
          <Stack.Screen name="memory-edit" />
          <Stack.Screen name="journal" />
          <Stack.Screen name="places" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="game" />
          <Stack.Screen name="plans" />
          <Stack.Screen name="garden" />
          <Stack.Screen name="ai" />
        </Stack.Protected>
      </Stack>
      <HugOverlay token={token} enabled={signedIn && paired} />
    </>
  );
}
