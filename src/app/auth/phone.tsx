import { View, Text, Pressable, TextInput, Keyboard, ScrollView, ActivityIndicator } from 'react-native';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { ChevronDown } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '@/lib/auth-store';
import { authService } from '@/lib/api';

const COUNTRIES = [
  { code: '+1', name: 'United States', flag: '🇺🇸', maxLength: 10, stripLeadingZero: false },
  { code: '+1', name: 'Canada', flag: '🇨🇦', maxLength: 10, stripLeadingZero: false },
  { code: '+44', name: 'United Kingdom', flag: '🇬🇧', maxLength: 10, stripLeadingZero: true },
  { code: '+61', name: 'Australia', flag: '🇦🇺', maxLength: 10, stripLeadingZero: true },
  { code: '+64', name: 'New Zealand', flag: '🇳🇿', maxLength: 10, stripLeadingZero: true },
  { code: '+91', name: 'India', flag: '🇮🇳', maxLength: 10, stripLeadingZero: true },
  { code: '+81', name: 'Japan', flag: '🇯🇵', maxLength: 10, stripLeadingZero: true },
  { code: '+86', name: 'China', flag: '🇨🇳', maxLength: 11, stripLeadingZero: false },
  { code: '+49', name: 'Germany', flag: '🇩🇪', maxLength: 11, stripLeadingZero: true },
  { code: '+33', name: 'France', flag: '🇫🇷', maxLength: 10, stripLeadingZero: true },
  { code: '+34', name: 'Spain', flag: '🇪🇸', maxLength: 9, stripLeadingZero: false },
  { code: '+39', name: 'Italy', flag: '🇮🇹', maxLength: 10, stripLeadingZero: false },
  { code: '+55', name: 'Brazil', flag: '🇧🇷', maxLength: 11, stripLeadingZero: false },
  { code: '+52', name: 'Mexico', flag: '🇲🇽', maxLength: 10, stripLeadingZero: false },
  { code: '+27', name: 'South Africa', flag: '🇿🇦', maxLength: 9, stripLeadingZero: true },
];

export default function PhoneScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const startPhoneAuth = useAuthStore((s) => s.startPhoneAuth);

  const [phoneNumber, setPhoneNumber] = useState('');
  const [selectedCountry, setSelectedCountry] = useState(COUNTRIES[0]);
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const formatPhoneNumber = (text: string, maxLength: number) => {
    // Remove non-digits
    const cleaned = text.replace(/\D/g, '');

    // For US/Canada format as (XXX) XXX-XXXX
    if (selectedCountry.code === '+1' && maxLength === 10) {
      if (cleaned.length <= 3) return cleaned;
      if (cleaned.length <= 6) return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3)}`;
      return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6, 10)}`;
    }

    // For other countries, just add spaces every 3-4 digits
    return cleaned.replace(/(\d{3})(?=\d)/g, '$1 ').trim();
  };

  const handlePhoneChange = (text: string) => {
    const cleaned = text.replace(/\D/g, '');
    if (cleaned.length <= selectedCountry.maxLength) {
      setPhoneNumber(formatPhoneNumber(cleaned, selectedCountry.maxLength));
    }
  };

  const getRawPhone = () => phoneNumber.replace(/\D/g, '');

  const isValid = getRawPhone().length >= Math.min(8, selectedCountry.maxLength);

  const handleContinue = async () => {
    if (isValid && !isLoading) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setIsLoading(true);
      setError(null);

      // Get raw phone number and strip leading zero if needed for this country
      let rawPhone = getRawPhone();
      if (selectedCountry.stripLeadingZero && rawPhone.startsWith('0')) {
        rawPhone = rawPhone.substring(1);
      }

      const fullNumber = `${selectedCountry.code}${rawPhone}`;

      try {
        // Send OTP via Supabase
        await authService.signUpWithPhone(fullNumber);

        // Store phone number for verification step
        startPhoneAuth(fullNumber);

        // Navigate to OTP screen (no demo OTP needed)
        router.push('/auth/verify');
      } catch (err: any) {
        console.error('Phone auth error:', err);
        setError(err.message || 'Failed to send code. Please try again.');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleSelectCountry = (country: typeof COUNTRIES[0]) => {
    setSelectedCountry(country);
    setPhoneNumber('');
    setShowCountryPicker(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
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
              Enter your phone number
            </Text>
            <Text className="text-white/50 text-base font-light leading-6">
              We'll send you a code to verify it's you
            </Text>
          </Animated.View>

          {/* Phone input */}
          <Animated.View
            entering={FadeInDown.duration(500).delay(200)}
            className="mt-10"
          >
            <View className="flex-row items-center bg-white/5 rounded-2xl border border-white/10 overflow-hidden">
              {/* Country code selector */}
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setShowCountryPicker(!showCountryPicker);
                  Keyboard.dismiss();
                }}
                className="flex-row items-center gap-2 px-4 py-4 border-r border-white/10 active:bg-white/5"
              >
                <Text className="text-2xl">{selectedCountry.flag}</Text>
                <Text className="text-white/60 text-lg">{selectedCountry.code}</Text>
                <ChevronDown
                  size={16}
                  color="rgba(255,255,255,0.4)"
                  style={{
                    transform: [{ rotate: showCountryPicker ? '180deg' : '0deg' }],
                  }}
                />
              </Pressable>

              {/* Phone number */}
              <TextInput
                value={phoneNumber}
                onChangeText={handlePhoneChange}
                placeholder={selectedCountry.code === '+1' ? '(555) 555-5555' : 'Phone number'}
                placeholderTextColor="rgba(255,255,255,0.2)"
                className="flex-1 text-white text-lg px-4 py-4"
                keyboardType="phone-pad"
                autoFocus={!showCountryPicker}
                returnKeyType="done"
                onSubmitEditing={handleContinue}
              />
            </View>

            <Text className="text-white/30 text-xs mt-3 px-1">
              By continuing, you agree to receive a verification code via SMS
            </Text>

            {error && (
              <Text className="text-red-400 text-sm mt-3 px-1">
                {error}
              </Text>
            )}
          </Animated.View>

          {/* Country picker dropdown */}
          {showCountryPicker && (
            <Animated.View
              entering={FadeInDown.duration(300)}
              className="mt-4 bg-white/5 rounded-2xl border border-white/10 overflow-hidden"
              style={{ maxHeight: 300 }}
            >
              <ScrollView showsVerticalScrollIndicator={false}>
                {COUNTRIES.map((country, index) => (
                  <Pressable
                    key={`${country.code}-${country.name}-${index}`}
                    onPress={() => handleSelectCountry(country)}
                    className="flex-row items-center gap-3 px-4 py-3 active:bg-white/5 border-b border-white/5"
                  >
                    <Text className="text-2xl">{country.flag}</Text>
                    <View className="flex-1">
                      <Text className="text-white text-base">{country.name}</Text>
                    </View>
                    <Text className="text-white/40 text-sm">{country.code}</Text>
                  </Pressable>
                ))}
              </ScrollView>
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
              disabled={!isValid || isLoading}
              className="overflow-hidden rounded-2xl"
            >
              <LinearGradient
                colors={
                  isValid && !isLoading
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
                {isLoading ? (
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
