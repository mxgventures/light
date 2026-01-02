import { supabase } from './supabase';
import * as Crypto from 'expo-crypto';

// Generate a random 6-character invite code
const generateInviteCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

export interface User {
  id: string;
  phone_number: string;
  username: string;
  invite_code: string;
  created_at: string;
  last_light_sent_to?: string | null;
  last_light_sent_at?: string | null;
}

export interface Friendship {
  id: string;
  user_id: string;
  friend_id: string;
  status: 'pending' | 'accepted' | 'declined';
  friend: User;
}

export type LightTag = 'grateful' | 'miss_you' | 'proud' | 'thinking' | 'good_luck';

export const LIGHT_TAGS: { id: LightTag; label: string; emoji: string }[] = [
  { id: 'thinking', label: 'Thinking of you', emoji: '💭' },
  { id: 'grateful', label: 'Grateful', emoji: '🙏' },
  { id: 'miss_you', label: 'Miss you', emoji: '💫' },
  { id: 'proud', label: 'Proud of you', emoji: '⭐' },
  { id: 'good_luck', label: 'Good luck', emoji: '🍀' },
];

export interface Light {
  id: string;
  from_user_id: string;
  to_user_id: string;
  sent_at: string;
  acknowledged: boolean;
  acknowledged_at: string | null;
  expires_at: string;
  soft_return_at?: string;
  return_reason?: 'acknowledged' | 'soft_return' | 'expired' | null;
  tag?: LightTag | null;
  from_user?: User;
  to_user?: User;
}

export interface MissedLight {
  id: string;
  from_user_id: string;
  to_user_id: string;
  sent_at: string;
  missed_at: string;
  received_late: boolean;
  received_at: string | null;
  tag?: LightTag | null;
  from_user?: User;
}

export interface Favorite {
  id: string;
  user_id: string;
  friend_id: string;
  position: number;
  friend: User;
}

// Auth Service
export const authService = {
  // Sign in with Apple using Supabase OAuth
  async signInWithApple(idToken: string, nonce: string) {
    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: 'apple',
      token: idToken,
      nonce,
    });

    if (error) throw error;

    // Check if user profile exists
    if (data.user) {
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('*')
        .eq('id', data.user.id)
        .single();

      if (userError && userError.code !== 'PGRST116') {
        throw userError;
      }

      return {
        session: data.session,
        user: data.user,
        profile: userData,
        needsOnboarding: !userData,
      };
    }

    return { session: data.session, user: data.user, profile: null, needsOnboarding: true };
  },

  // Sign up with phone using Supabase Auth
  async signUpWithPhone(phoneNumber: string) {
    const { data, error } = await supabase.auth.signInWithOtp({
      phone: phoneNumber,
    });

    if (error) throw error;
    return data;
  },

  // Verify OTP
  async verifyOtp(phoneNumber: string, token: string) {
    const { data, error } = await supabase.auth.verifyOtp({
      phone: phoneNumber,
      token,
      type: 'sms',
    });

    if (error) throw error;

    // Check if user profile exists
    if (data.user) {
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('*')
        .eq('id', data.user.id)
        .single();

      if (userError && userError.code !== 'PGRST116') {
        // PGRST116 is "not found" error
        throw userError;
      }

      return {
        session: data.session,
        user: data.user,
        profile: userData,
        needsOnboarding: !userData,
      };
    }

    return { session: data.session, user: data.user, profile: null, needsOnboarding: true };
  },

  // Create user profile after verification
  async createUserProfile(userId: string, phoneNumber: string | null, username: string) {
    const inviteCode = generateInviteCode();

    const { data, error } = await supabase
      .from('users')
      .insert({
        id: userId,
        phone_number: phoneNumber ?? '',
        username,
        invite_code: inviteCode,
      })
      .select()
      .single();

    if (error) throw error;
    return data as User;
  },

  // Check if username is available
  async checkUsernameAvailability(username: string) {
    const { data, error } = await supabase
      .from('users')
      .select('username')
      .eq('username', username)
      .single();

    if (error && error.code === 'PGRST116') {
      // Not found = available
      return true;
    }

    return false;
  },

  // Get current user profile
  async getCurrentUserProfile() {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return null;

    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single();

    if (error) throw error;
    return data as User;
  },

  // Sign out
  async signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },
};

// User Service
export const userService = {
  // Search users by username
  async searchByUsername(query: string) {
    const { data, error } = await supabase
      .from('users')
      .select('id, username, invite_code, created_at')
      .ilike('username', `%${query}%`)
      .limit(10);

    if (error) throw error;
    return data;
  },

  // Get user by invite code (primary discovery method)
  async getUserByInviteCode(inviteCode: string) {
    const { data, error } = await supabase
      .from('users')
      .select('id, username, invite_code, created_at')
      .eq('invite_code', inviteCode)
      .single();

    if (error) throw error;
    return data;
  },

  // Get user by ID
  async getUserById(userId: string) {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) throw error;
    return data as User;
  },
};

// Friendship Service
export const friendshipService = {
  // Send friend request
  async sendFriendRequest(friendId: string) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      .from('friendships')
      .insert({
        user_id: user.id,
        friend_id: friendId,
        status: 'pending',
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // Accept friend request
  async acceptFriendRequest(friendshipId: string) {
    const { data, error } = await supabase
      .from('friendships')
      .update({ status: 'accepted' })
      .eq('id', friendshipId)
      .select()
      .single();

    if (error) throw error;

    // Create reciprocal friendship
    const friendship = data;
    await supabase.from('friendships').insert({
      user_id: friendship.friend_id,
      friend_id: friendship.user_id,
      status: 'accepted',
    });

    return data;
  },

  // Decline friend request
  async declineFriendRequest(friendshipId: string) {
    const { error } = await supabase
      .from('friendships')
      .update({ status: 'declined' })
      .eq('id', friendshipId);

    if (error) throw error;
  },

  // Get all friends (accepted friendships)
  async getFriends() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      .from('friendships')
      .select(
        `
        id,
        user_id,
        friend_id,
        status,
        friend:users!friendships_friend_id_fkey(id, username, invite_code, created_at)
      `
      )
      .eq('user_id', user.id)
      .eq('status', 'accepted');

    if (error) throw error;
    return (data || []).map((item: any) => ({
      ...item,
      friend: Array.isArray(item.friend) ? item.friend[0] : item.friend,
    })) as Friendship[];
  },

  // Get incoming friend requests
  async getIncomingRequests() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      .from('friendships')
      .select(
        `
        id,
        user_id,
        friend_id,
        status,
        friend:users!friendships_user_id_fkey(id, username, invite_code, created_at)
      `
      )
      .eq('friend_id', user.id)
      .eq('status', 'pending');

    if (error) throw error;
    return (data || []).map((item: any) => ({
      ...item,
      friend: Array.isArray(item.friend) ? item.friend[0] : item.friend,
    })) as Friendship[];
  },

  // Remove friend
  async removeFriend(friendshipId: string) {
    const { error } = await supabase.from('friendships').delete().eq('id', friendshipId);

    if (error) throw error;
  },
};

// Light Service
export const lightService = {
  // Send a light
  async sendLight(toUserId: string, tag?: LightTag) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    // Check send count for today
    const { data: sendCount } = await supabase.rpc('get_send_count_today', {
      p_to_user_id: toUserId,
    });

    if (sendCount && sendCount >= 2) {
      throw new Error('Cannot send more than 2 lights per day to the same person');
    }

    // Check if user already has an active sent light
    const { data: existingLight } = await supabase
      .from('lights')
      .select('*')
      .eq('from_user_id', user.id)
      .eq('acknowledged', false)
      .single();

    if (existingLight) {
      throw new Error('You already have an active light sent');
    }

    // Send the light
    const { data, error } = await supabase
      .from('lights')
      .insert({
        from_user_id: user.id,
        to_user_id: toUserId,
        ...(tag && { tag }),
      })
      .select()
      .single();

    if (error) throw error;

    // Increment send count
    await supabase.rpc('increment_send_count', { p_to_user_id: toUserId });

    return data as Light;
  },

  // Get sent light
  async getSentLight() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      .from('lights')
      .select(
        `
        *,
        to_user:users!lights_to_user_id_fkey(id, username, invite_code)
      `
      )
      .eq('from_user_id', user.id)
      .eq('acknowledged', false)
      .single();

    if (error && error.code !== 'PGRST116') throw error;
    return data as Light | null;
  },

  // Get received light
  async getReceivedLight() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      .from('lights')
      .select(
        `
        *,
        from_user:users!lights_from_user_id_fkey(id, username, invite_code)
      `
      )
      .eq('to_user_id', user.id)
      .eq('acknowledged', false)
      .gt('expires_at', new Date().toISOString())
      .single();

    if (error && error.code !== 'PGRST116') throw error;
    return data as Light | null;
  },

  // Acknowledge received light
  async acknowledgeLight(lightId: string) {
    const { data, error } = await supabase
      .from('lights')
      .update({
        acknowledged: true,
        acknowledged_at: new Date().toISOString(),
      })
      .eq('id', lightId)
      .select()
      .single();

    if (error) throw error;
    return data as Light;
  },

  // Get send count for a friend today
  async getSendCountToday(toUserId: string) {
    const { data, error } = await supabase.rpc('get_send_count_today', {
      p_to_user_id: toUserId,
    });

    if (error) throw error;
    return data || 0;
  },

  // Get missed lights (ghost lights from last 72h)
  async getMissedLights() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      .from('missed_lights')
      .select(
        `
        *,
        from_user:users!missed_lights_from_user_id_fkey(id, username, invite_code)
      `
      )
      .eq('to_user_id', user.id)
      .eq('received_late', false)
      .gte('created_at', new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString())
      .order('sent_at', { ascending: false });

    if (error) throw error;
    return (data || []) as MissedLight[];
  },

  // Mark a missed light as "received" (late acknowledgment)
  async markMissedLightReceived(missedLightId: string) {
    const { data, error } = await supabase
      .from('missed_lights')
      .update({
        received_late: true,
        received_at: new Date().toISOString(),
      })
      .eq('id', missedLightId)
      .select()
      .single();

    if (error) throw error;
    return data as MissedLight;
  },
};

// Favorites Service
export const favoritesService = {
  // Get user's favorite friends
  async getFavorites() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      .from('favorites')
      .select(
        `
        id,
        user_id,
        friend_id,
        position,
        friend:users!favorites_friend_id_fkey(id, username, invite_code, created_at)
      `
      )
      .eq('user_id', user.id)
      .order('position', { ascending: true });

    if (error) throw error;
    return (data || []).map((item: any) => ({
      ...item,
      friend: Array.isArray(item.friend) ? item.friend[0] : item.friend,
    })) as Favorite[];
  },

  // Add a friend to favorites
  async addFavorite(friendId: string) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    // Get current favorites count
    const { data: existingFavorites } = await supabase
      .from('favorites')
      .select('id')
      .eq('user_id', user.id);

    if (existingFavorites && existingFavorites.length >= 5) {
      throw new Error('Maximum 5 favorites allowed');
    }

    const position = (existingFavorites?.length || 0) + 1;

    const { data, error } = await supabase
      .from('favorites')
      .insert({
        user_id: user.id,
        friend_id: friendId,
        position,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // Remove a friend from favorites
  async removeFavorite(favoriteId: string) {
    const { error } = await supabase.from('favorites').delete().eq('id', favoriteId);

    if (error) throw error;
  },

  // Reorder favorites
  async reorderFavorites(favoriteIds: string[]) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    // Update positions
    const updates = favoriteIds.map((id, index) =>
      supabase
        .from('favorites')
        .update({ position: index + 1 })
        .eq('id', id)
        .eq('user_id', user.id)
    );

    await Promise.all(updates);
  },
};
