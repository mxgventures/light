import { View, Text, Pressable } from 'react-native';
import { useEffect, useState, useCallback } from 'react';
import { useRouter, Redirect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  withSpring,
  interpolate,
  Easing,
  FadeIn,
  FadeOut,
} from 'react-native-reanimated';
import { Users, ArrowRightCircle } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '@/lib/auth-store';
import { supabase } from '@/lib/supabase';
import { lightService, authService, LIGHT_TAGS, type MissedLight, type LightTag, type Light } from '@/lib/api';
import { useReceivedLightSubscription, useSentLightSubscription } from '@/lib/hooks';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // Auth check - use local store but also check Supabase
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isOnboarded = useAuthStore((s) => s.isOnboarded);
  const completeOnboarding = useAuthStore((s) => s.completeOnboarding);

  const [userId, setUserId] = useState<string | null>(null);
  const [showSender, setShowSender] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [hasProfile, setHasProfile] = useState<boolean | null>(null);
  const [missedLights, setMissedLights] = useState<MissedLight[]>([]);
  const [lastLightSentTo, setLastLightSentTo] = useState<{ username: string; sentAt: string } | null>(null);
  const [lastLightReceivedFrom, setLastLightReceivedFrom] = useState<{ username: string; receivedAt: string } | null>(null);
  const [lightReturnNotice, setLightReturnNotice] = useState<{ type: 'received' | 'soft_return'; username: string } | null>(null);
  const [previousSentLight, setPreviousSentLight] = useState<Light | null>(null);

  // Check Supabase auth state on mount and sync profile status with local store
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();

        if (session?.user) {
          setUserId(session.user.id);

          // Check if user has a profile (completed onboarding)
          const profile = await authService.getCurrentUserProfile();
          if (profile) {
            setHasProfile(true);
            completeOnboarding();

            // Get last light sent to (for empty state meaning residue)
            if (profile.last_light_sent_to) {
              const { data: lastFriend } = await supabase
                .from('users')
                .select('username')
                .eq('id', profile.last_light_sent_to)
                .single();

              if (lastFriend) {
                setLastLightSentTo({
                  username: lastFriend.username,
                  sentAt: profile.last_light_sent_at || '',
                });
              }
            }
          } else {
            setHasProfile(false);
          }
        }
      } catch (err) {
        console.error('Auth check error:', err);
      } finally {
        setCheckingAuth(false);
      }
    };

    checkAuth();
  }, [completeOnboarding]);

  // Subscribe to real-time light updates
  const { receivedLight, loading: receivedLoading } = useReceivedLightSubscription(userId ?? undefined);
  const { sentLight, loading: sentLoading } = useSentLightSubscription(userId ?? undefined);

  // Detect when sent light gets acknowledged or soft returns
  useEffect(() => {
    // If we had a sent light and now it's gone, check why
    if (previousSentLight && !sentLight && !sentLoading) {
      const recipientUsername = previousSentLight.to_user?.username;
      if (recipientUsername) {
        // Check if it was soft returned (soft_return_at is set) or acknowledged
        const wasSoftReturn = previousSentLight.soft_return_at && new Date(previousSentLight.soft_return_at) <= new Date();

        setLightReturnNotice({
          type: wasSoftReturn ? 'soft_return' : 'received',
          username: recipientUsername,
        });

        // Gentle haptic for received, lighter for soft return
        if (!wasSoftReturn) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }

        // Clear notice after 8 seconds
        setTimeout(() => {
          setLightReturnNotice(null);
        }, 8000);
      }
    }

    // Track the previous sent light state
    setPreviousSentLight(sentLight);
  }, [sentLight, sentLoading]);

  // Load missed lights (ghost lights)
  useEffect(() => {
    if (!userId) return;

    const loadMissedLights = async () => {
      try {
        const missed = await lightService.getMissedLights();
        setMissedLights(missed);
      } catch (err) {
        console.error('Failed to load missed lights:', err);
      }
    };

    loadMissedLights();
  }, [userId, receivedLight]); // Reload when new light is received

  const hasLight = !!receivedLight;
  const lightAvailable = !sentLight; // Light is available if not currently sent
  const hasMissedLights = missedLights.length > 0;

  // Animation values
  const glowScale = useSharedValue(1);
  const glowOpacity = useSharedValue(0.3);
  const orbScale = useSharedValue(1);
  const revealProgress = useSharedValue(0);

  // Pulsing glow animation when light is received
  useEffect(() => {
    if (hasLight && !showSender) {
      glowScale.value = withRepeat(
        withSequence(
          withTiming(1.3, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      );
      glowOpacity.value = withRepeat(
        withSequence(
          withTiming(0.6, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.3, { duration: 2000, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      );
    } else {
      glowScale.value = withTiming(1, { duration: 500 });
      glowOpacity.value = withTiming(hasLight ? 0.5 : 0.1, { duration: 500 });
    }
  }, [hasLight, showSender]);

  const triggerHaptic = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, []);

  const handleOrbPress = useCallback(() => {
    if (hasLight && !showSender) {
      triggerHaptic();
      orbScale.value = withSequence(
        withSpring(0.95, { damping: 10 }),
        withSpring(1, { damping: 8 })
      );
      revealProgress.value = withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) });
      setShowSender(true);
    }
  }, [hasLight, showSender, triggerHaptic]);

  const handleAcknowledge = useCallback(async () => {
    if (!receivedLight) return;

    // Store who we received from before clearing
    const senderUsername = receivedLight.from_user?.username;
    if (senderUsername) {
      setLastLightReceivedFrom({
        username: senderUsername,
        receivedAt: new Date().toISOString(),
      });
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    revealProgress.value = withTiming(0, { duration: 400 });

    setTimeout(async () => {
      setShowSender(false);
      try {
        await lightService.acknowledgeLight(receivedLight.id);
      } catch (err) {
        console.error('Failed to acknowledge light:', err);
      }
    }, 400);
  }, [receivedLight]);

  const handleSendLightBack = useCallback(async () => {
    if (!receivedLight?.from_user_id) return;

    // Store who we received from before clearing
    const senderUsername = receivedLight.from_user?.username;
    if (senderUsername) {
      setLastLightReceivedFrom({
        username: senderUsername,
        receivedAt: new Date().toISOString(),
      });
    }

    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      // First acknowledge the received light
      await lightService.acknowledgeLight(receivedLight.id);

      // Then send light back
      await lightService.sendLight(receivedLight.from_user_id);

      revealProgress.value = withTiming(0, { duration: 400 });
      setTimeout(() => setShowSender(false), 400);
    } catch (err: unknown) {
      console.error('Failed to send light back:', err);
      const errorObj = err as { message?: string };
      alert(errorObj.message || 'Failed to send light back');
    }
  }, [receivedLight]);

  const handleMarkMissedReceived = useCallback(async (missedLightId: string) => {
    try {
      await lightService.markMissedLightReceived(missedLightId);
      setMissedLights((prev) => prev.filter((ml) => ml.id !== missedLightId));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      console.error('Failed to mark missed light as received:', err);
    }
  }, []);

  const glowAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: glowScale.value }],
    opacity: glowOpacity.value,
  }));

  const orbAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: orbScale.value }],
  }));

  const revealAnimatedStyle = useAnimatedStyle(() => ({
    opacity: revealProgress.value,
    transform: [
      { translateY: interpolate(revealProgress.value, [0, 1], [20, 0]) },
    ],
  }));

  // Get status text
  const getStatusText = () => {
    if (hasLight && showSender) {
      return `${receivedLight?.from_user?.username || 'Someone'} is thinking of you`;
    }
    if (hasLight) {
      return 'Someone sent you their light';
    }
    if (hasMissedLights) {
      return `${missedLights.length} light${missedLights.length > 1 ? 's' : ''} waiting for you`;
    }
    if (sentLight && !sentLight.acknowledged) {
      return `Your light is with ${sentLight?.to_user?.username || 'someone'}`;
    }
    // Show last received - meaning residue for received lights (persists until new light arrives)
    if (lightAvailable && lastLightReceivedFrom) {
      return `Recently received from @${lastLightReceivedFrom.username}`;
    }
    if (lightAvailable && lastLightSentTo) {
      const timeAgo = getTimeAgo(lastLightSentTo.sentAt);
      return `Last sent to @${lastLightSentTo.username} ${timeAgo}`;
    }
    if (lightAvailable) {
      return 'Your light is free';
    }
    return 'Waiting...';
  };

  const getTimeAgo = (isoString: string) => {
    if (!isoString) return '';
    const now = new Date();
    const then = new Date(isoString);
    const diffMs = now.getTime() - then.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffDays > 0) return `${diffDays}d ago`;
    if (diffHours > 0) return `${diffHours}h ago`;
    if (diffMins > 0) return `${diffMins}m ago`;
    return 'just now';
  };

  const getTagInfo = (tag?: LightTag | null) => {
    if (!tag) return null;
    return LIGHT_TAGS.find((t) => t.id === tag);
  };

  // Get daily ritual suggestion based on time of day
  const getDailyRitual = () => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) {
      return { label: 'Morning light', emoji: '🌅', period: 'morning' };
    } else if (hour >= 12 && hour < 17) {
      return { label: 'Afternoon light', emoji: '☀️', period: 'afternoon' };
    } else if (hour >= 17 && hour < 21) {
      return { label: 'Evening light', emoji: '🌆', period: 'evening' };
    } else {
      return { label: 'Night light', emoji: '🌙', period: 'night' };
    }
  };

  const dailyRitual = getDailyRitual();

  // Show loading while checking auth
  if (checkingAuth) {
    return (
      <View className="flex-1 bg-[#0a0a0f] items-center justify-center">
        <Text className="text-white/40 text-lg font-light tracking-widest">LIGHT</Text>
      </View>
    );
  }

  // Auth redirects using Redirect component (doesn't require navigation to be ready)
  if (!isAuthenticated) {
    return <Redirect href="/auth/welcome" />;
  }

  // Check if user needs to complete profile (authenticated but no profile in DB)
  if (!isOnboarded || hasProfile === false) {
    return <Redirect href="/auth/username" />;
  }

  return (
    <View className="flex-1 bg-[#0a0a0f]">
      <LinearGradient
        colors={['#0a0a0f', '#0f1019', '#0a0a0f']}
        style={{ flex: 1 }}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        {/* Header */}
        <View
          className="flex-row justify-between items-center px-6"
          style={{ paddingTop: insets.top + 12 }}
        >
          <Text className="text-white/40 text-lg font-light tracking-widest">
            LIGHT
          </Text>
          <Pressable
            onPress={() => router.push('/friends')}
            className="w-10 h-10 rounded-full bg-white/5 items-center justify-center active:bg-white/10"
          >
            <Users size={20} color="rgba(255,255,255,0.5)" />
          </Pressable>
        </View>

        {/* Main Orb Area */}
        <View className="flex-1 items-center justify-center">
          {/* Outer glow */}
          <Animated.View
            style={[
              {
                position: 'absolute',
                width: 280,
                height: 280,
                borderRadius: 140,
                backgroundColor: hasLight ? '#fbbf24' : '#3b82f6',
              },
              glowAnimatedStyle,
            ]}
          />

          {/* Middle glow */}
          <Animated.View
            style={[
              {
                position: 'absolute',
                width: 220,
                height: 220,
                borderRadius: 110,
                backgroundColor: hasLight ? '#fcd34d' : '#60a5fa',
                opacity: hasLight ? 0.4 : 0.15,
              },
            ]}
          />

          {/* The Orb */}
          <AnimatedPressable
            onPress={handleOrbPress}
            style={[
              {
                width: 160,
                height: 160,
                borderRadius: 80,
                alignItems: 'center',
                justifyContent: 'center',
              },
              orbAnimatedStyle,
            ]}
          >
            <LinearGradient
              colors={
                hasLight
                  ? ['#fef3c7', '#fcd34d', '#f59e0b']
                  : ['#1e293b', '#334155', '#1e293b']
              }
              style={{
                width: 160,
                height: 160,
                borderRadius: 80,
                alignItems: 'center',
                justifyContent: 'center',
              }}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              {/* Inner highlight */}
              <View
                className="w-20 h-20 rounded-full"
                style={{
                  backgroundColor: hasLight
                    ? 'rgba(255,255,255,0.3)'
                    : 'rgba(255,255,255,0.05)',
                }}
              />
            </LinearGradient>
          </AnimatedPressable>

          {/* Tap hint */}
          {hasLight && !showSender && (
            <Text className="text-white/30 text-sm mt-8 tracking-wide">
              tap to reveal
            </Text>
          )}

          {/* Sender reveal */}
          {showSender && receivedLight && (
            <Animated.View
              className="items-center mt-8"
              style={revealAnimatedStyle}
            >
              {/* Show tag if present */}
              {receivedLight.tag && (
                <View className="flex-row items-center gap-2 mb-3 px-4 py-2 bg-white/5 rounded-full">
                  <Text className="text-xl">{getTagInfo(receivedLight.tag)?.emoji}</Text>
                  <Text className="text-white/60 text-sm">
                    {getTagInfo(receivedLight.tag)?.label}
                  </Text>
                </View>
              )}
              <Text className="text-amber-200 text-2xl font-light mb-2">
                {receivedLight?.from_user?.username || 'Someone'}
              </Text>
              <Text className="text-white/30 text-xs mb-6 tracking-wide">
                No reply needed
              </Text>
              <View className="flex-row items-center gap-3">
                <Pressable
                  onPress={handleAcknowledge}
                  className="px-6 py-3 rounded-full bg-amber-500/20 border border-amber-500/30 active:bg-amber-500/30"
                >
                  <Text className="text-amber-200 text-sm tracking-wide">
                    Received
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleSendLightBack}
                  className="px-6 py-3 rounded-full bg-white/5 border border-white/10 active:bg-white/10 flex-row items-center gap-2"
                >
                  <Text className="text-white/60 text-sm tracking-wide">
                    Send light back
                  </Text>
                  <ArrowRightCircle size={16} color="rgba(255,255,255,0.6)" />
                </Pressable>
              </View>
            </Animated.View>
          )}
        </View>

        {/* Status */}
        <View
          className="items-center px-6"
          style={{ paddingBottom: insets.bottom + 40 }}
        >
          {/* Missed lights (ghost lights) */}
          {hasMissedLights && !hasLight && (
            <Animated.View
              entering={FadeIn.duration(400)}
              exiting={FadeOut.duration(300)}
              className="w-full mb-6 bg-white/5 rounded-2xl p-4 border border-white/10"
            >
              <Text className="text-white/50 text-xs font-medium tracking-wider mb-3">
                YOU WERE IN SOMEONE'S THOUGHTS
              </Text>
              {missedLights.slice(0, 3).map((missed) => (
                <View
                  key={missed.id}
                  className="flex-row items-center justify-between py-2"
                >
                  <View className="flex-1">
                    <Text className="text-white/70 text-sm">
                      @{missed.from_user?.username || 'Someone'}
                    </Text>
                    <Text className="text-white/30 text-xs mt-0.5">
                      {getTimeAgo(missed.sent_at)}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => handleMarkMissedReceived(missed.id)}
                    className="px-4 py-2 rounded-full bg-amber-500/10 border border-amber-500/20 active:bg-amber-500/20"
                  >
                    <Text className="text-amber-300/80 text-xs">
                      Received
                    </Text>
                  </Pressable>
                </View>
              ))}
              {missedLights.length > 3 && (
                <Text className="text-white/20 text-xs mt-2 text-center">
                  +{missedLights.length - 3} more
                </Text>
              )}
            </Animated.View>
          )}

          {/* Daily Ritual Indicator - shows when light is available */}
          {lightAvailable && !hasLight && !hasMissedLights && (
            <Pressable
              onPress={() => router.push('/friends')}
              className="flex-row items-center gap-2 px-4 py-2 bg-white/5 rounded-full border border-white/10 active:bg-white/10 mb-4"
            >
              <Text className="text-lg">{dailyRitual.emoji}</Text>
              <Text className="text-white/50 text-sm">{dailyRitual.label}</Text>
            </Pressable>
          )}

          <Text className="text-white/50 text-center text-sm font-light tracking-wide">
            {getStatusText()}
          </Text>

          {/* Soft inline notice when light is received or soft returns */}
          {lightReturnNotice && (
            <Animated.View
              entering={FadeIn.duration(500)}
              exiting={FadeOut.duration(400)}
              className="mt-4 px-4 py-2 bg-white/5 rounded-full border border-white/10"
            >
              <Text className="text-white/60 text-sm text-center">
                {lightReturnNotice.type === 'received'
                  ? `@${lightReturnNotice.username} received your light`
                  : `Your light returned from @${lightReturnNotice.username}`}
              </Text>
            </Animated.View>
          )}
        </View>
      </LinearGradient>
    </View>
  );
}
