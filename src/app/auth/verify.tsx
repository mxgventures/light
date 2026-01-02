import { View, Text, Pressable, TextInput, Keyboard, ActivityIndicator } from 'react-native';
import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  FadeIn,
  FadeInDown,
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '@/lib/auth-store';
import { authService } from '@/lib/api';

export default function VerifyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const pendingPhoneNumber = useAuthStore((s) => s.pendingPhoneNumber);
  const setAuthenticated = useAuthStore((s) => s.setAuthenticated);

  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const inputRefs = useRef<(TextInput | null)[]>([]);

  const shakeX = useSharedValue(0);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  const handleCodeChange = (text: string, index: number) => {
    if (text.length > 1) {
      // Handle paste
      const pastedCode = text.slice(0, 6).split('');
      const newCode = [...code];
      pastedCode.forEach((char, i) => {
        if (index + i < 6) newCode[index + i] = char;
      });
      setCode(newCode);
      const nextIndex = Math.min(index + pastedCode.length, 5);
      inputRefs.current[nextIndex]?.focus();
      return;
    }

    const newCode = [...code];
    newCode[index] = text;
    setCode(newCode);
    setError(null);

    if (text && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (key: string, index: number) => {
    if (key === 'Backspace' && !code[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const fullCode = code.join('');

  useEffect(() => {
    if (fullCode.length === 6 && !isVerifying && pendingPhoneNumber) {
      handleVerify();
    }
  }, [fullCode]);

  const handleVerify = async () => {
    if (!pendingPhoneNumber) return;

    setIsVerifying(true);
    setError(null);

    try {
      const result = await authService.verifyOtp(pendingPhoneNumber, fullCode);

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      // Set authenticated state in local store
      setAuthenticated(true);

      // If user profile exists, they're fully onboarded
      if (result.profile) {
        // User is fully authenticated and onboarded
        router.replace('/');
      } else {
        // New user needs to choose username
        router.replace('/auth/username');
      }
    } catch (err: any) {
      console.error('OTP verification error:', err);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(err.message || 'Invalid code. Please try again.');

      shakeX.value = withSequence(
        withTiming(-10, { duration: 50 }),
        withTiming(10, { duration: 50 }),
        withTiming(-10, { duration: 50 }),
        withTiming(10, { duration: 50 }),
        withTiming(0, { duration: 50 })
      );

      // Clear code after shake
      setTimeout(() => {
        setCode(['', '', '', '', '', '']);
        inputRefs.current[0]?.focus();
        setIsVerifying(false);
      }, 300);
    }
  };

  // Format phone for display
  const formattedPhone = pendingPhoneNumber
    ? pendingPhoneNumber.replace(/(\+1)(\d{3})(\d{3})(\d{4})/, '$1 ($2) $3-$4')
    : '';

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
              Verify your number
            </Text>
            <Text className="text-white/50 text-base font-light leading-6">
              Enter the 6-digit code sent to{'\n'}
              <Text className="text-white/70">{formattedPhone}</Text>
            </Text>
          </Animated.View>

          {/* Code input */}
          <Animated.View
            entering={FadeInDown.duration(500).delay(200)}
            style={shakeStyle}
            className="mt-10"
          >
            <View className="flex-row justify-between gap-2">
              {code.map((digit, index) => (
                <View
                  key={index}
                  className={`flex-1 aspect-square max-w-14 rounded-xl border ${
                    error
                      ? 'border-red-500/50 bg-red-500/10'
                      : digit
                      ? 'border-blue-500/50 bg-blue-500/10'
                      : 'border-white/10 bg-white/5'
                  }`}
                >
                  <TextInput
                    ref={(ref) => {
                      inputRefs.current[index] = ref;
                    }}
                    value={digit}
                    onChangeText={(text) => handleCodeChange(text, index)}
                    onKeyPress={({ nativeEvent }) =>
                      handleKeyPress(nativeEvent.key, index)
                    }
                    className="flex-1 text-white text-2xl text-center"
                    keyboardType="number-pad"
                    maxLength={6}
                    autoFocus={index === 0}
                    selectTextOnFocus
                    editable={!isVerifying}
                  />
                </View>
              ))}
            </View>

            {error && (
              <Text className="text-red-400 text-sm mt-4 text-center">
                {error}
              </Text>
            )}

            {isVerifying && (
              <View className="mt-4 items-center">
                <ActivityIndicator color="#3b82f6" />
              </View>
            )}
          </Animated.View>

          {/* Resend */}
          <Animated.View
            entering={FadeInDown.duration(500).delay(400)}
            className="mt-8"
          >
            <Pressable
              className="py-3"
              onPress={async () => {
                if (pendingPhoneNumber && !isVerifying) {
                  try {
                    await authService.signUpWithPhone(pendingPhoneNumber);
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  } catch (err) {
                    console.error('Resend error:', err);
                  }
                }
              }}
            >
              <Text className="text-white/40 text-center text-sm">
                Didn't receive the code?{' '}
                <Text className="text-blue-400">Resend</Text>
              </Text>
            </Pressable>
          </Animated.View>
        </View>
      </LinearGradient>
    </Pressable>
  );
}
