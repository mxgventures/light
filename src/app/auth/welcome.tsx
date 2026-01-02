import { View, Text, Pressable, ActivityIndicator, Platform } from 'react-native';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { useAuthStore } from '@/lib/auth-store';
import { authService } from '@/lib/api';

export default function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const setAuthenticated = useAuthStore((s) => s.setAuthenticated);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAppleSignIn = async () => {
    if (isLoading) return;

    setIsLoading(true);
    setError(null);

    try {
      // Generate nonce for security
      const rawNonce = Math.random().toString(36).substring(2, 15);
      const hashedNonce = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        rawNonce
      );

      // Request Apple authentication
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        ],
        nonce: hashedNonce,
      });

      if (!credential.identityToken) {
        throw new Error('No identity token received from Apple');
      }

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      // Sign in with Supabase using Apple token
      const result = await authService.signInWithApple(credential.identityToken, rawNonce);

      setAuthenticated(true);

      if (result.profile) {
        // User has profile, go to main app
        router.replace('/');
      } else {
        // New user needs to pick username
        router.replace('/auth/username');
      }
    } catch (err: unknown) {
      console.error('Apple Sign-In error:', err);

      // Don't show error for user cancellation
      const errorObj = err as { code?: string; message?: string };
      if (errorObj.code === 'ERR_REQUEST_CANCELED') {
        setIsLoading(false);
        return;
      }

      setError(errorObj.message || 'Sign in failed. Please try again.');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePhoneSignIn = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push('/auth/phone');
  };

  return (
    <View className="flex-1 bg-[#0a0a0f]">
      <LinearGradient
        colors={['#0a0a0f', '#0f1019', '#0a0a0f']}
        style={{ flex: 1 }}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        {/* Logo and tagline area */}
        <View
          className="flex-1 items-center justify-center px-6"
          style={{ paddingTop: insets.top }}
        >
          {/* Glowing orb animation */}
          <Animated.View
            entering={FadeIn.duration(1000)}
            className="mb-12"
          >
            <View className="w-32 h-32 rounded-full items-center justify-center">
              {/* Outer glow */}
              <View className="absolute w-32 h-32 rounded-full bg-amber-400/10" />
              <View className="absolute w-28 h-28 rounded-full bg-amber-400/15" />
              <View className="absolute w-24 h-24 rounded-full bg-amber-400/20" />
              {/* Inner orb */}
              <LinearGradient
                colors={['#fbbf24', '#f59e0b', '#d97706']}
                style={{
                  width: 80,
                  height: 80,
                  borderRadius: 40,
                  shadowColor: '#fbbf24',
                  shadowOffset: { width: 0, height: 0 },
                  shadowOpacity: 0.6,
                  shadowRadius: 30,
                }}
              />
            </View>
          </Animated.View>

          {/* App name and tagline */}
          <Animated.View
            entering={FadeInDown.duration(600).delay(300)}
            className="items-center"
          >
            <Text className="text-white text-5xl font-extralight tracking-widest mb-4">
              LIGHT
            </Text>
            <Text className="text-white/50 text-lg font-light text-center leading-7">
              Send your light to someone{'\n'}you're thinking of
            </Text>
          </Animated.View>
        </View>

        {/* Sign in buttons */}
        <View
          className="px-6"
          style={{ paddingBottom: insets.bottom + 30 }}
        >
          {/* Error message */}
          {error && (
            <Animated.View entering={FadeIn.duration(200)} className="mb-4">
              <Text className="text-red-400 text-sm text-center">
                {error}
              </Text>
            </Animated.View>
          )}

          {/* Apple Sign-In Button - Primary */}
          {Platform.OS === 'ios' && (
            <Animated.View entering={FadeInUp.duration(500).delay(500)}>
              <Pressable
                onPress={handleAppleSignIn}
                disabled={isLoading}
                className="overflow-hidden rounded-2xl mb-3"
              >
                <View className="bg-white flex-row items-center justify-center py-4 px-6">
                  {isLoading ? (
                    <ActivityIndicator color="#000" />
                  ) : (
                    <>
                      <Text className="text-black text-xl mr-2"></Text>
                      <Text className="text-black text-base font-semibold">
                        Continue with Apple
                      </Text>
                    </>
                  )}
                </View>
              </Pressable>
            </Animated.View>
          )}

          {/* Phone fallback - Secondary */}
          <Animated.View entering={FadeInUp.duration(500).delay(600)}>
            <Pressable
              onPress={handlePhoneSignIn}
              disabled={isLoading}
              className="py-4"
            >
              <Text className="text-white/40 text-sm text-center">
                {Platform.OS === 'ios' ? 'Or ' : ''}
                <Text className="text-white/60 underline">sign in with phone number</Text>
              </Text>
            </Pressable>
          </Animated.View>

          {/* Terms */}
          <Animated.View entering={FadeInUp.duration(500).delay(700)}>
            <Text className="text-white/20 text-xs text-center mt-4 leading-5">
              By continuing, you agree to our Terms of Service{'\n'}and Privacy Policy
            </Text>
          </Animated.View>
        </View>
      </LinearGradient>
    </View>
  );
}
