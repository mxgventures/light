import { View, Text, Pressable, TextInput, Keyboard, ActivityIndicator } from 'react-native';
import { useState, useCallback } from 'react';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { ChevronLeft, UserPlus, Hash, AtSign, Check } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { userService, friendshipService } from '@/lib/api';

// Partial user type for search results (doesn't include phone_number for privacy)
interface SearchResultUser {
  id: string;
  username: string;
  invite_code: string;
  created_at: string;
}

export default function AddFriendScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [inviteCode, setInviteCode] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [foundUser, setFoundUser] = useState<SearchResultUser | null>(null);
  const [requestSent, setRequestSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showUsernameSearch, setShowUsernameSearch] = useState(false);
  const [usernameQuery, setUsernameQuery] = useState('');
  const [usernameResults, setUsernameResults] = useState<SearchResultUser[]>([]);
  const [sentRequests, setSentRequests] = useState<Set<string>>(new Set());

  const handleCodeChange = (text: string) => {
    // Invite codes are uppercase alphanumeric, 6 characters
    const cleaned = text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    setInviteCode(cleaned);
    setFoundUser(null);
    setRequestSent(false);
    setError(null);

    // Auto-search when 6 characters entered
    if (cleaned.length === 6) {
      searchByCode(cleaned);
    }
  };

  const searchByCode = async (code: string) => {
    setIsSearching(true);
    setError(null);
    Keyboard.dismiss();

    try {
      const user = await userService.getUserByInviteCode(code);
      if (user) {
        setFoundUser(user as SearchResultUser);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } else {
        setError('No user found with this code');
      }
    } catch (err: any) {
      console.error('Search error:', err);
      setError('Invalid code. Check and try again.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSendRequest = async (user: SearchResultUser) => {
    try {
      await friendshipService.sendFriendRequest(user.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setRequestSent(true);
      setSentRequests((prev) => new Set([...prev, user.id]));
    } catch (err: any) {
      console.error('Friend request error:', err);
      if (err.message?.includes('duplicate') || err.code === '23505') {
        setRequestSent(true);
        setSentRequests((prev) => new Set([...prev, user.id]));
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setError('Could not send request. Try again.');
      }
    }
  };

  const handleUsernameSearch = useCallback(async () => {
    if (usernameQuery.trim().length < 2) return;

    setIsSearching(true);
    setError(null);
    Keyboard.dismiss();

    try {
      const results = await userService.searchByUsername(usernameQuery.trim().toLowerCase());
      setUsernameResults((results || []) as SearchResultUser[]);
    } catch (err) {
      console.error('Search error:', err);
      setError('Search failed. Try again.');
    } finally {
      setIsSearching(false);
    }
  }, [usernameQuery]);

  return (
    <Pressable className="flex-1 bg-[#0a0a0f]" onPress={Keyboard.dismiss}>
      <LinearGradient
        colors={['#0a0a0f', '#0f1019', '#0a0a0f']}
        style={{ flex: 1 }}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        {/* Header */}
        <View
          className="flex-row items-center px-4"
          style={{ paddingTop: insets.top + 8 }}
        >
          <Pressable
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-white/5 items-center justify-center active:bg-white/10"
          >
            <ChevronLeft size={24} color="rgba(255,255,255,0.6)" />
          </Pressable>

          <Text className="text-white/80 text-lg font-light tracking-wide ml-4">
            Add Friend
          </Text>
        </View>

        {/* Content */}
        <View className="flex-1 px-6 pt-8">
          {/* Primary: Invite Code */}
          <Animated.View entering={FadeIn.duration(400)}>
            <View className="items-center mb-2">
              <Hash size={32} color="rgba(255,255,255,0.3)" />
            </View>
            <Text className="text-white text-xl font-light text-center mb-2">
              Enter their invite code
            </Text>
            <Text className="text-white/40 text-sm text-center mb-6">
              Ask your friend to share their 6-character code
            </Text>

            {/* Code input - large, friendly */}
            <View className="bg-white/5 rounded-2xl border border-white/10 p-2 mb-4">
              <TextInput
                value={inviteCode}
                onChangeText={handleCodeChange}
                placeholder="ABC123"
                placeholderTextColor="rgba(255,255,255,0.15)"
                className="text-white text-3xl font-mono text-center py-4 tracking-[8px]"
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={6}
                keyboardType="default"
              />
            </View>

            {/* Progress indicator */}
            <View className="flex-row justify-center gap-2 mb-6">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <View
                  key={i}
                  className={`w-2 h-2 rounded-full ${
                    i < inviteCode.length ? 'bg-amber-400' : 'bg-white/10'
                  }`}
                />
              ))}
            </View>
          </Animated.View>

          {/* Loading */}
          {isSearching && (
            <Animated.View entering={FadeIn.duration(200)} className="items-center py-4">
              <ActivityIndicator color="#fbbf24" />
            </Animated.View>
          )}

          {/* Error */}
          {error && !isSearching && (
            <Animated.View entering={FadeIn.duration(200)} className="mb-4">
              <Text className="text-red-400/80 text-sm text-center">{error}</Text>
            </Animated.View>
          )}

          {/* Found user */}
          {foundUser && !isSearching && (
            <Animated.View
              entering={FadeInDown.duration(300)}
              className="bg-amber-500/10 rounded-2xl p-4 border border-amber-500/20 mb-6"
            >
              <View className="flex-row items-center">
                <View className="w-14 h-14 rounded-full bg-amber-500/20 items-center justify-center mr-4">
                  <Text className="text-amber-200 text-xl font-medium">
                    {foundUser.username.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View className="flex-1">
                  <Text className="text-white text-lg font-medium">
                    @{foundUser.username}
                  </Text>
                  <Text className="text-white/40 text-xs mt-0.5">
                    Found! Tap to add them.
                  </Text>
                </View>
                <Pressable
                  onPress={() => handleSendRequest(foundUser)}
                  disabled={requestSent}
                  className={`px-5 py-3 rounded-full ${
                    requestSent
                      ? 'bg-green-500/20'
                      : 'bg-amber-500/20 active:bg-amber-500/30'
                  }`}
                >
                  {requestSent ? (
                    <View className="flex-row items-center gap-2">
                      <Check size={18} color="#22c55e" />
                      <Text className="text-green-300 font-medium">Sent</Text>
                    </View>
                  ) : (
                    <View className="flex-row items-center gap-2">
                      <UserPlus size={18} color="#fbbf24" />
                      <Text className="text-amber-200 font-medium">Add</Text>
                    </View>
                  )}
                </Pressable>
              </View>
            </Animated.View>
          )}

          {/* Divider */}
          <View className="flex-row items-center my-6">
            <View className="flex-1 h-px bg-white/10" />
            <Text className="text-white/20 text-xs mx-4">or</Text>
            <View className="flex-1 h-px bg-white/10" />
          </View>

          {/* Secondary: Username search (collapsed by default) */}
          {!showUsernameSearch ? (
            <Pressable
              onPress={() => setShowUsernameSearch(true)}
              className="flex-row items-center justify-center gap-2 py-3 bg-white/5 rounded-xl active:bg-white/10"
            >
              <AtSign size={16} color="rgba(255,255,255,0.4)" />
              <Text className="text-white/40 text-sm">
                Search by username instead
              </Text>
            </Pressable>
          ) : (
            <Animated.View entering={FadeIn.duration(300)}>
              <View className="flex-row items-center bg-white/5 rounded-xl border border-white/10 overflow-hidden">
                <View className="pl-4">
                  <AtSign size={18} color="rgba(255,255,255,0.4)" />
                </View>
                <TextInput
                  value={usernameQuery}
                  onChangeText={(text) => {
                    setUsernameQuery(text.toLowerCase().replace(/[^a-z0-9_]/g, ''));
                    setUsernameResults([]);
                  }}
                  placeholder="Enter username"
                  placeholderTextColor="rgba(255,255,255,0.2)"
                  className="flex-1 text-white text-base px-3 py-3"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="search"
                  onSubmitEditing={handleUsernameSearch}
                />
                <Pressable
                  onPress={handleUsernameSearch}
                  className="px-4 py-3 bg-white/5 active:bg-white/10"
                >
                  <Text className="text-white/60 text-sm">Search</Text>
                </Pressable>
              </View>

              {/* Username results */}
              {usernameResults.length > 0 && (
                <View className="mt-4">
                  {usernameResults.map((result) => {
                    const alreadySent = sentRequests.has(result.id);
                    return (
                      <View
                        key={result.id}
                        className="bg-white/5 rounded-xl p-3 flex-row items-center justify-between border border-white/5 mb-2"
                      >
                        <View className="flex-row items-center flex-1">
                          <View className="w-10 h-10 rounded-full bg-white/10 items-center justify-center mr-3">
                            <Text className="text-white/60 font-medium">
                              {result.username.charAt(0).toUpperCase()}
                            </Text>
                          </View>
                          <Text className="text-white/80 text-sm">
                            @{result.username}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => handleSendRequest(result)}
                          disabled={alreadySent}
                          className={`px-3 py-2 rounded-full ${
                            alreadySent ? 'bg-green-500/20' : 'bg-blue-500/20 active:bg-blue-500/30'
                          }`}
                        >
                          <Text className={alreadySent ? 'text-green-300 text-xs' : 'text-blue-300 text-xs'}>
                            {alreadySent ? 'Sent' : 'Add'}
                          </Text>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              )}

              {/* No results */}
              {!isSearching && usernameQuery.length >= 2 && usernameResults.length === 0 && (
                <Text className="text-white/30 text-sm text-center mt-4">
                  No users found. Ask for their invite code instead.
                </Text>
              )}
            </Animated.View>
          )}
        </View>

        {/* Bottom tip */}
        <View className="px-6 pb-6" style={{ paddingBottom: insets.bottom + 16 }}>
          <Text className="text-white/20 text-xs text-center">
            Your friends can find their invite code in the Friends screen
          </Text>
        </View>
      </LinearGradient>
    </Pressable>
  );
}
