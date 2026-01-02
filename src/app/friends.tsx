import { View, Text, Pressable, ScrollView, Share, ActivityIndicator, Modal } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  FadeIn,
  FadeOut,
  Layout,
} from 'react-native-reanimated';
import {
  ChevronLeft,
  Plus,
  Sun,
  Trash2,
  Sparkles,
  Share2,
  UserPlus,
  Check,
  X,
  Search,
  Copy,
  Star,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';
import { useCallback, useState, useEffect } from 'react';
import { cn } from '@/lib/cn';
import { friendshipService, lightService, authService, favoritesService, LIGHT_TAGS, type User, type Favorite, type LightTag } from '@/lib/api';
import type { Friendship } from '@/lib/api';
import { useFriendRequestsSubscription } from '@/lib/hooks';
import { supabase } from '@/lib/supabase';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface FriendCardProps {
  friend: Friendship;
  canSend: boolean;
  sendCount: number;
  lightAvailable: boolean;
  isFavorite: boolean;
  onSend: () => void;
  onDelete: () => void;
  onToggleFavorite: () => void;
}

function FriendCard({
  friend,
  canSend,
  sendCount,
  lightAvailable,
  isFavorite,
  onSend,
  onDelete,
  onToggleFavorite,
}: FriendCardProps) {
  const scale = useSharedValue(1);
  const [showDelete, setShowDelete] = useState(false);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.98, { damping: 15 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15 });
  };

  const handleLongPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowDelete(true);
  };

  const handleSend = () => {
    if (canSend && lightAvailable) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onSend();
    }
  };

  const canSendToThisFriend = canSend && lightAvailable;
  const reachedLimit = sendCount >= 2;

  return (
    <AnimatedPressable
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onLongPress={handleLongPress}
      style={animatedStyle}
      className="mb-3"
    >
      <View className={cn(
        "rounded-2xl p-4 flex-row items-center justify-between border",
        isFavorite ? "bg-amber-500/5 border-amber-500/20" : "bg-white/5 border-white/5"
      )}>
        <View className="flex-row items-center flex-1">
          <View className={cn(
            "w-12 h-12 rounded-full items-center justify-center mr-4",
            isFavorite ? "bg-amber-500/20" : "bg-gradient-to-br from-blue-500/30 to-purple-500/30"
          )}>
            {isFavorite ? (
              <Star size={20} color="#fbbf24" fill="#fbbf24" />
            ) : (
              <Text className="text-white/80 text-lg font-medium">
                {friend.friend.username.charAt(0).toUpperCase()}
              </Text>
            )}
          </View>
          <View className="flex-1">
            <View className="flex-row items-center gap-2">
              <Text className="text-white text-base font-medium">
                @{friend.friend.username}
              </Text>
            </View>
            {reachedLimit && (
              <Text className="text-white/30 text-xs mt-0.5">
                Sent twice today
              </Text>
            )}
          </View>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onToggleFavorite();
            }}
            className="mr-3"
          >
            <Star
              size={18}
              color={isFavorite ? "#fbbf24" : "rgba(255,255,255,0.3)"}
              fill={isFavorite ? "#fbbf24" : "transparent"}
            />
          </Pressable>
        </View>

        {showDelete ? (
          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={() => setShowDelete(false)}
              className="px-4 py-2 rounded-full bg-white/5 active:bg-white/10"
            >
              <Text className="text-white/60 text-sm">Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                onDelete();
              }}
              className="px-4 py-2 rounded-full bg-red-500/20 active:bg-red-500/30"
            >
              <Trash2 size={16} color="#ef4444" />
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={handleSend}
            disabled={!canSendToThisFriend}
            className={cn(
              'flex-row items-center gap-2 px-4 py-2 rounded-full',
              canSendToThisFriend
                ? 'bg-amber-500/20 active:bg-amber-500/30'
                : 'bg-white/5'
            )}
          >
            <Sun
              size={16}
              color={canSendToThisFriend ? '#fbbf24' : 'rgba(255,255,255,0.2)'}
            />
            <Text
              className={cn(
                'text-sm',
                canSendToThisFriend ? 'text-amber-300' : 'text-white/20'
              )}
            >
              Send
            </Text>
          </Pressable>
        )}
      </View>
    </AnimatedPressable>
  );
}

interface RequestCardProps {
  request: Friendship;
  onAccept: () => void;
  onDecline: () => void;
}

function RequestCard({ request, onAccept, onDecline }: RequestCardProps) {
  return (
    <View className="bg-blue-500/10 rounded-2xl p-4 flex-row items-center justify-between border border-blue-500/20 mb-3">
      <View className="flex-row items-center flex-1">
        <View className="w-12 h-12 rounded-full bg-blue-500/20 items-center justify-center mr-4">
          <UserPlus size={20} color="#60a5fa" />
        </View>
        <View className="flex-1">
          <Text className="text-white text-base font-medium">
            @{request.friend.username}
          </Text>
          <Text className="text-white/40 text-xs">wants to connect</Text>
        </View>
      </View>

      <View className="flex-row items-center gap-2">
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onDecline();
          }}
          className="w-10 h-10 rounded-full bg-white/5 items-center justify-center active:bg-white/10"
        >
          <X size={18} color="rgba(255,255,255,0.5)" />
        </Pressable>
        <Pressable
          onPress={() => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            onAccept();
          }}
          className="w-10 h-10 rounded-full bg-green-500/20 items-center justify-center active:bg-green-500/30"
        >
          <Check size={18} color="#22c55e" />
        </Pressable>
      </View>
    </View>
  );
}

export default function FriendsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [userId, setUserId] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [friends, setFriends] = useState<Friendship[]>([]);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [sendCounts, setSendCounts] = useState<Record<string, number>>({});
  const [lightAvailable, setLightAvailable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);
  const [tagModalVisible, setTagModalVisible] = useState(false);
  const [pendingSendToId, setPendingSendToId] = useState<string | null>(null);

  // Get user ID and subscribe to friend requests
  useEffect(() => {
    const getUserId = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        // Get current user profile
        const profile = await authService.getCurrentUserProfile();
        setCurrentUser(profile);
      }
    };
    getUserId();
  }, []);

  // Subscribe to friend requests
  const { requests: incomingRequests, loading: requestsLoading } = useFriendRequestsSubscription(userId ?? undefined);

  // Load friends and send counts
  useEffect(() => {
    if (!userId) return;

    const loadData = async () => {
      try {
        setLoading(true);
        const friendsList = await friendshipService.getFriends();
        setFriends(friendsList);

        // Load favorites
        const favoritesList = await favoritesService.getFavorites();
        setFavorites(favoritesList);

        // Load send counts for each friend
        const counts: Record<string, number> = {};
        for (const friend of friendsList) {
          const count = await lightService.getSendCountToday(friend.friend_id);
          counts[friend.friend_id] = count;
        }
        setSendCounts(counts);

        // Check if light is available (no active sent light)
        const sentLight = await lightService.getSentLight();
        setLightAvailable(!sentLight);
      } catch (err) {
        console.error('Failed to load friends:', err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [userId]);

  const handleSendLight = useCallback(
    async (friendId: string) => {
      // Show tag selection modal
      setPendingSendToId(friendId);
      setTagModalVisible(true);
    },
    []
  );

  const handleConfirmSendLight = useCallback(
    async (tag?: LightTag) => {
      if (!pendingSendToId) return;

      try {
        await lightService.sendLight(pendingSendToId, tag);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setTagModalVisible(false);
        setPendingSendToId(null);
        router.back();
      } catch (err: any) {
        console.error('Failed to send light:', err);
        alert(err.message || 'Failed to send light');
      }
    },
    [pendingSendToId, router]
  );

  const handleRemoveFriend = useCallback(
    async (friendshipId: string) => {
      try {
        await friendshipService.removeFriend(friendshipId);
        setFriends((prev) => prev.filter((f) => f.id !== friendshipId));
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch (err) {
        console.error('Failed to remove friend:', err);
      }
    },
    []
  );

  const handleShare = async () => {
    if (!currentUser) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await Share.share({
        message: `Join me on Light! Add me with my friend code: ${currentUser.invite_code}\n\nLight is a mindful way to let someone know you're thinking of them.`,
      });
    } catch (error) {
      // User cancelled
    }
  };

  const handleCopyCode = async () => {
    if (currentUser?.invite_code) {
      await Clipboard.setStringAsync(currentUser.invite_code);
      setCopiedCode(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleAcceptRequest = async (request: Friendship) => {
    try {
      await friendshipService.acceptFriendRequest(request.id);
      // Reload friends list
      const friendsList = await friendshipService.getFriends();
      setFriends(friendsList);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      console.error('Failed to accept request:', err);
    }
  };

  const handleDeclineRequest = async (requestId: string) => {
    try {
      await friendshipService.declineFriendRequest(requestId);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (err) {
      console.error('Failed to decline request:', err);
    }
  };

  const handleToggleFavorite = useCallback(
    async (friendId: string) => {
      try {
        const existingFavorite = favorites.find((f) => f.friend_id === friendId);

        if (existingFavorite) {
          // Remove from favorites
          await favoritesService.removeFavorite(existingFavorite.id);
          setFavorites((prev) => prev.filter((f) => f.id !== existingFavorite.id));
        } else {
          // Add to favorites
          if (favorites.length >= 5) {
            alert('You can only have up to 5 favorite friends');
            return;
          }
          await favoritesService.addFavorite(friendId);
          // Reload favorites to get the full data
          const favoritesList = await favoritesService.getFavorites();
          setFavorites(favoritesList);
        }

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch (err: any) {
        console.error('Failed to toggle favorite:', err);
        alert(err.message || 'Failed to update favorite');
      }
    },
    [favorites]
  );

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
          className="flex-row items-center justify-between px-4"
          style={{ paddingTop: insets.top + 8 }}
        >
          <Pressable
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-white/5 items-center justify-center active:bg-white/10"
          >
            <ChevronLeft size={24} color="rgba(255,255,255,0.6)" />
          </Pressable>

          <Text className="text-white/80 text-lg font-light tracking-wide">
            Friends
          </Text>

          <Pressable
            onPress={() => router.push('/add-friend')}
            className="w-10 h-10 rounded-full bg-white/5 items-center justify-center active:bg-white/10"
          >
            <Search size={22} color="rgba(255,255,255,0.6)" />
          </Pressable>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Invite Section */}
          <View className="px-6 pt-6">
            <Text className="text-white/40 text-xs font-medium tracking-wider mb-3">
              INVITE FRIENDS
            </Text>

            <View className="bg-white/5 rounded-2xl p-4 border border-white/5">
              {/* Your code */}
              <View className="flex-row items-center justify-between mb-4">
                <View>
                  <Text className="text-white/50 text-xs mb-1">Your code</Text>
                  <Text className="text-white text-xl font-mono tracking-widest">
                    {currentUser?.invite_code ?? '------'}
                  </Text>
                </View>
                <Pressable
                  onPress={handleCopyCode}
                  className="flex-row items-center gap-2 px-4 py-2 rounded-full bg-white/5 active:bg-white/10"
                >
                  <Copy size={14} color="rgba(255,255,255,0.5)" />
                  <Text className="text-white/50 text-sm">
                    {copiedCode ? 'Copied!' : 'Copy'}
                  </Text>
                </Pressable>
              </View>

              {/* Share button */}
              <Pressable
                onPress={handleShare}
                className="flex-row items-center justify-center gap-2 py-3 rounded-xl bg-blue-500/20 active:bg-blue-500/30 mb-3"
              >
                <Share2 size={18} color="#60a5fa" />
                <Text className="text-blue-300 font-medium">
                  Share invite link
                </Text>
              </Pressable>

              {/* Add friend with code button */}
              <Pressable
                onPress={() => router.push('/add-friend')}
                className="flex-row items-center justify-center gap-2 py-3 rounded-xl bg-white/5 active:bg-white/10 border border-white/10"
              >
                <UserPlus size={18} color="rgba(255,255,255,0.6)" />
                <Text className="text-white/60 font-medium">
                  Add friend with code
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Friend Requests */}
          {incomingRequests.length > 0 && (
            <View className="px-6 pt-6">
              <Text className="text-white/40 text-xs font-medium tracking-wider mb-3">
                FRIEND REQUESTS ({incomingRequests.length})
              </Text>
              {incomingRequests.map((request) => (
                <RequestCard
                  key={request.id}
                  request={request}
                  onAccept={() => handleAcceptRequest(request)}
                  onDecline={() => handleDeclineRequest(request.id)}
                />
              ))}
            </View>
          )}

          {/* Light status */}
          <View className="px-6 pt-6">
            <View className="flex-row items-center gap-3 bg-white/5 rounded-2xl p-4 border border-white/5">
              <View
                className="w-10 h-10 rounded-full items-center justify-center"
                style={{
                  backgroundColor: lightAvailable
                    ? 'rgba(251, 191, 36, 0.2)'
                    : 'rgba(255,255,255,0.05)',
                }}
              >
                <Sun
                  size={20}
                  color={lightAvailable ? '#fbbf24' : 'rgba(255,255,255,0.3)'}
                />
              </View>
              <View className="flex-1">
                <Text className="text-white/80 text-sm">
                  {lightAvailable ? 'Your light is ready' : 'Light unavailable'}
                </Text>
                <Text className="text-white/40 text-xs mt-0.5">
                  {lightAvailable
                    ? 'Tap send on a friend to share it'
                    : 'Waiting for acknowledgment'}
                </Text>
              </View>
            </View>
          </View>

          {/* Friends list */}
          <View className="px-6 pt-6">
            {/* Favorites section */}
            {favorites.length > 0 && (
              <View className="mb-6">
                <Text className="text-white/40 text-xs font-medium tracking-wider mb-3">
                  FAVORITES ({favorites.length}/5)
                </Text>
                <Text className="text-white/30 text-xs mb-3">
                  Quick access to your closest friends
                </Text>
                <View className="flex-row flex-wrap gap-3">
                  {favorites.map((fav) => (
                    <Pressable
                      key={fav.id}
                      onPress={() => handleSendLight(fav.friend_id)}
                      onLongPress={() => handleToggleFavorite(fav.friend_id)}
                      className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-3 flex-row items-center gap-3 active:bg-amber-500/20"
                    >
                      <View className="w-10 h-10 rounded-full bg-amber-500/20 items-center justify-center">
                        <Star size={16} color="#fbbf24" fill="#fbbf24" />
                      </View>
                      <Text className="text-white/80 text-sm font-medium">
                        @{fav.friend.username}
                      </Text>
                      <Sun
                        size={14}
                        color={lightAvailable ? '#fbbf24' : 'rgba(255,255,255,0.3)'}
                      />
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            <Text className="text-white/40 text-xs font-medium tracking-wider mb-3">
              YOUR FRIENDS ({friends.length})
            </Text>

            {friends.length === 0 ? (
              <View className="items-center justify-center py-12 bg-white/5 rounded-2xl border border-white/5">
                <Text className="text-white/30 text-center text-base">
                  No friends yet
                </Text>
                <Text className="text-white/20 text-center text-sm mt-2">
                  Share your invite link to connect
                </Text>
              </View>
            ) : (
              <Animated.View layout={Layout.springify()}>
                {friends.map((friend) => {
                  const isFavorite = favorites.some((f) => f.friend_id === friend.friend_id);
                  return (
                    <Animated.View
                      key={friend.id}
                      entering={FadeIn.duration(300)}
                      exiting={FadeOut.duration(200)}
                    >
                      <FriendCard
                        friend={friend}
                        canSend={sendCounts[friend.friend_id] < 2}
                        sendCount={sendCounts[friend.friend_id] || 0}
                        lightAvailable={lightAvailable}
                        isFavorite={isFavorite}
                        onSend={() => handleSendLight(friend.friend_id)}
                        onDelete={() => handleRemoveFriend(friend.id)}
                        onToggleFavorite={() => handleToggleFavorite(friend.friend_id)}
                      />
                    </Animated.View>
                  );
                })}
              </Animated.View>
            )}
          </View>
        </ScrollView>
      </LinearGradient>

      {/* Tag Selection Modal */}
      <Modal
        visible={tagModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setTagModalVisible(false);
          setPendingSendToId(null);
        }}
      >
        <Pressable
          className="flex-1 bg-black/70 justify-end"
          onPress={() => {
            setTagModalVisible(false);
            setPendingSendToId(null);
          }}
        >
          <Pressable onPress={(e) => e.stopPropagation()}>
            <View
              className="bg-[#1a1a24] rounded-t-3xl px-6 pb-10"
              style={{ paddingTop: 24 }}
            >
              <View className="w-10 h-1 bg-white/20 rounded-full self-center mb-6" />

              <Text className="text-white text-xl font-light text-center mb-2">
                Send your light
              </Text>
              <Text className="text-white/40 text-sm text-center mb-6">
                Add a feeling (optional)
              </Text>

              <View className="gap-2 mb-4">
                {LIGHT_TAGS.map((tag) => (
                  <Pressable
                    key={tag.id}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      handleConfirmSendLight(tag.id);
                    }}
                    className="flex-row items-center gap-3 p-4 bg-white/5 rounded-2xl active:bg-white/10 border border-white/10"
                  >
                    <Text className="text-2xl">{tag.emoji}</Text>
                    <Text className="text-white/80 text-base flex-1">
                      {tag.label}
                    </Text>
                    <Sun size={18} color="#fbbf24" />
                  </Pressable>
                ))}
              </View>

              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  handleConfirmSendLight();
                }}
                className="py-4 rounded-2xl bg-amber-500/20 border border-amber-500/30 active:bg-amber-500/30"
              >
                <Text className="text-amber-200 text-center text-base font-medium">
                  Just send light
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setTagModalVisible(false);
                  setPendingSendToId(null);
                }}
                className="py-4 mt-2"
              >
                <Text className="text-white/40 text-center text-sm">
                  Cancel
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
