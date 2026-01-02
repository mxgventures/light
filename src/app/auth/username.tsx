import { View, Text, Pressable, TextInput, Keyboard, ActivityIndicator } from 'react-native';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { AtSign, Check } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '@/lib/auth-store';
import { authService } from '@/lib/api';
import { supabase } from '@/lib/supabase';

export default function UsernameScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const setUsername = useAuthStore((s) => s.setUsername);
  const completeOnboarding = useAuthStore((s) => s.completeOnboarding);

  const [username, setUsernameLocal] = useState('');
  const [isChecking, setIsChecking] = useState(false);
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  let checkTimeout: ReturnType<typeof setTimeout> | undefined;

  const formatUsername = (text: string) => {
    // Only allow lowercase letters, numbers, underscores
    return text.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);
  };

  const handleUsernameChange = async (text: string) => {
    const formatted = formatUsername(text);
    setUsernameLocal(formatted);
    setIsAvailable(null);
    setError(null);

    // Clear previous timeout
    if (checkTimeout) clearTimeout(checkTimeout);

    // Check availability with debounce
    if (formatted.length >= 3) {
      setIsChecking(true);

      checkTimeout = setTimeout(async () => {
        try {
          const available = await authService.checkUsernameAvailability(formatted);
          setIsAvailable(available);
        } catch (err) {
          console.error('Username check error:', err);
          setIsAvailable(null);
        } finally {
          setIsChecking(false);
        }
      }, 500);
    }
  };

  const isValid = username.length >= 3 && isAvailable === true;

  const handleContinue = async () => {
    if (isValid && !isSaving) {
      setIsSaving(true);
      setError(null);

      try {
        // Get current user from Supabase
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
          throw new Error('Not authenticated');
        }

        // Get identifier from auth (phone for OTP, email for Apple Sign-In, null if neither)
        const identifier = user.phone || user.email || null;

        // Create user profile
        await authService.createUserProfile(user.id, identifier, username);

        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

        // Update local state
        setUsername(username);
        completeOnboarding();

        // Navigate to main app
        router.replace('/');
      } catch (err: any) {
        console.error('Profile creation error:', err);
        setError(err.message || 'Failed to create profile. Please try again.');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } finally {
        setIsSaving(false);
      }
    }
  };

  return (
    <Pressable className="flex-1 bg-[#0a0a0f]" onPress={Keyboard.dismiss}>
      <LinearGradient
        colors={['#0a0a0f', '#0f1019', '#0a0a0f']}
        style={{ flex: 1 }}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View
          className="flex-1 px-6"
          style={{ paddingTop: insets.top + 60 }}
        >
          {/* Header */}
          <Animated.View entering={FadeIn.duration(600)}>
            <Text className="text-white/40 text-lg font-light tracking-widest mb-2">
              LIGHT
            </Text>
            <Text className="text-white text-3xl font-light mb-3">
              Choose a username
            </Text>
            <Text className="text-white/50 text-base font-light leading-6">
              Friends can find you with this unique name
            </Text>
          </Animated.View>

          {/* Username input */}
          <Animated.View
            entering={FadeInDown.duration(500).delay(200)}
            className="mt-10"
          >
            <View
              className={`flex-row items-center bg-white/5 rounded-2xl border overflow-hidden ${
                isAvailable === false
                  ? 'border-red-500/50'
                  : isAvailable === true
                  ? 'border-green-500/50'
                  : 'border-white/10'
              }`}
            >
              {/* @ prefix */}
              <View className="pl-4">
                <AtSign size={20} color="rgba(255,255,255,0.4)" />
              </View>

              {/* Username */}
              <TextInput
                value={username}
                onChangeText={handleUsernameChange}
                placeholder="username"
                placeholderTextColor="rgba(255,255,255,0.2)"
                className="flex-1 text-white text-lg px-3 py-4"
                autoCapitalize="none"
                autoCorrect={false}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleContinue}
              />

              {/* Status indicator */}
              <View className="pr-4">
                {isChecking && (
                  <View className="w-5 h-5 rounded-full border-2 border-white/20 border-t-white/60 animate-spin" />
                )}
                {!isChecking && isAvailable === true && (
                  <View className="w-6 h-6 rounded-full bg-green-500/20 items-center justify-center">
                    <Check size={14} color="#22c55e" />
                  </View>
                )}
                {!isChecking && isAvailable === false && (
                  <Text className="text-red-400 text-xs">Taken</Text>
                )}
              </View>
            </View>

            <Text className="text-white/30 text-xs mt-3 px-1">
              3-20 characters. Letters, numbers, and underscores only.
            </Text>

            {isAvailable === false && (
              <Text className="text-red-400 text-sm mt-2 px-1">
                This username is already taken. Try another one.
              </Text>
            )}

            {error && (
              <Text className="text-red-400 text-sm mt-2 px-1">
                {error}
              </Text>
            )}
          </Animated.View>

          {/* Preview */}
          {username.length >= 3 && isAvailable === true && (
            <Animated.View
              entering={FadeIn.duration(300)}
              className="mt-10 items-center"
            >
              <View className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-500/30 to-purple-500/30 items-center justify-center mb-4">
                <Text className="text-white/80 text-3xl font-medium">
                  {username.charAt(0).toUpperCase()}
                </Text>
              </View>
              <Text className="text-white/60 text-lg">@{username}</Text>
            </Animated.View>
          )}
        </View>

        {/* Continue button */}
        <View
          className="px-6"
          style={{ paddingBottom: insets.bottom + 20 }}
        >
          <Animated.View entering={FadeInDown.duration(500).delay(400)}>
            <Pressable
              onPress={handleContinue}
              disabled={!isValid || isSaving}
              className="overflow-hidden rounded-2xl"
            >
              <LinearGradient
                colors={
                  isValid && !isSaving
                    ? ['#3b82f6', '#2563eb']
                    : ['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.05)']
                }
                style={{
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingVertical: 16,
                }}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                {isSaving ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text
                    className={`text-base font-medium ${
                      isValid ? 'text-white' : 'text-white/20'
                    }`}
                  >
                    Continue
                  </Text>
                )}
              </LinearGradient>
            </Pressable>
          </Animated.View>
        </View>
      </LinearGradient>
    </Pressable>
  );
}
