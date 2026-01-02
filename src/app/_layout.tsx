import { DarkTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/auth-store';

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

// Custom dark theme for the app
const LightAppTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: '#0a0a0f',
    card: '#0a0a0f',
    border: 'transparent',
  },
};

function RootLayoutNav() {
  const setAuthenticated = useAuthStore((s) => s.setAuthenticated);

  // Listen for Supabase auth state changes - this restores sessions from AsyncStorage
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      console.log('Auth state changed:', event, session?.user?.id ?? 'no user');

      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        setAuthenticated(true);
      } else if (event === 'SIGNED_OUT') {
        setAuthenticated(false);
      } else if (event === 'INITIAL_SESSION') {
        // This fires when Supabase restores session from storage on app startup
        if (session) {
          setAuthenticated(true);
        }
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [setAuthenticated]);

  // Hide splash screen after layout is ready
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <ThemeProvider value={LightAppTheme}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#0a0a0f' },
          animation: 'slide_from_right',
        }}
      >
        {/* Auth screens */}
        <Stack.Screen
          name="auth/welcome"
          options={{
            animation: 'fade',
          }}
        />
        <Stack.Screen
          name="auth/phone"
          options={{
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="auth/verify"
          options={{
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="auth/username"
          options={{
            animation: 'slide_from_right',
          }}
        />

        {/* Main app screens */}
        <Stack.Screen name="index" />
        <Stack.Screen
          name="friends"
          options={{
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="add-friend"
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardProvider>
          <StatusBar style="light" />
          <RootLayoutNav />
        </KeyboardProvider>
      </GestureHandlerRootView>
    </QueryClientProvider>
  );
}
