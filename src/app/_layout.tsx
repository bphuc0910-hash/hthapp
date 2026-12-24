import { COLORS } from '@/constants/config';
import { AuthProvider } from '@/context/AuthContext';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import 'react-native-url-polyfill/auto';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="store/[id]"
            options={{
              headerShown: true,
              title: 'Chi tiết quán',
              headerTintColor: COLORS.primary,
              headerStyle: { backgroundColor: COLORS.white },
              headerBackTitle: 'Quay lại',
            }}
          />
        </Stack>
      </AuthProvider>
    </SafeAreaProvider>
  );
}