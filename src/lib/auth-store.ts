import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Generate a random 6-character invite code
const generateInviteCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // No I, O, 0, 1 to avoid confusion
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

// Generate a unique user ID
const generateUserId = () => `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

export interface User {
  id: string;
  phoneNumber: string;
  username: string;
  inviteCode: string;
  createdAt: number;
}

export interface FriendRequest {
  id: string;
  fromUserId: string;
  fromUsername: string;
  fromPhoneNumber: string;
  sentAt: number;
  status: 'pending' | 'accepted' | 'declined';
}

interface AuthState {
  // Auth state
  isAuthenticated: boolean;
  isOnboarded: boolean;
  user: User | null;

  // OTP flow
  pendingPhoneNumber: string | null;
  pendingOtp: string | null; // In real app, this would be on server

  // Friend requests
  incomingRequests: FriendRequest[];
  outgoingRequests: FriendRequest[];

  // Referral tracking
  referredBy: string | null; // Invite code of referrer

  // Actions
  startPhoneAuth: (phoneNumber: string) => string; // Returns OTP for demo
  verifyOtp: (otp: string) => boolean;
  setAuthenticated: (authenticated: boolean) => void; // New: set auth state from Supabase
  setUsername: (username: string) => void;
  completeOnboarding: () => void;
  logout: () => void;

  // Invite system
  getInviteLink: () => string;
  setReferredBy: (inviteCode: string) => void;

  // Friend requests
  sendFriendRequest: (toUsername: string) => void;
  acceptFriendRequest: (requestId: string) => { userId: string; username: string } | null;
  declineFriendRequest: (requestId: string) => void;

  // Demo: simulate receiving a friend request
  simulateIncomingRequest: (fromUsername: string) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      isAuthenticated: false,
      isOnboarded: false,
      user: null,
      pendingPhoneNumber: null,
      pendingOtp: null,
      incomingRequests: [],
      outgoingRequests: [],
      referredBy: null,

      startPhoneAuth: (phoneNumber: string) => {
        // Store phone number for verification step
        // OTP is now handled by Supabase, not locally
        set({
          pendingPhoneNumber: phoneNumber,
          pendingOtp: null,
        });
        return ''; // OTP is sent via Supabase/Twilio
      },

      verifyOtp: (otp: string) => {
        // This is now handled by Supabase in the verify screen
        // Keep for backward compatibility but it's not used
        return false;
      },

      setAuthenticated: (authenticated: boolean) => {
        set({ isAuthenticated: authenticated });
      },

      setUsername: (username: string) => {
        set((state) => ({
          user: state.user ? { ...state.user, username } : null,
        }));
      },

      completeOnboarding: () => {
        set({
          isOnboarded: true,
          isAuthenticated: true, // Also ensure authenticated is true
        });
      },

      logout: () => {
        set({
          isAuthenticated: false,
          isOnboarded: false,
          user: null,
          pendingPhoneNumber: null,
          pendingOtp: null,
          incomingRequests: [],
          outgoingRequests: [],
        });
      },

      getInviteLink: () => {
        const state = get();
        const code = state.user?.inviteCode ?? '';
        // Deep link format for the app
        return `https://lightapp.link/invite/${code}`;
      },

      setReferredBy: (inviteCode: string) => {
        set({ referredBy: inviteCode });
      },

      sendFriendRequest: (toUsername: string) => {
        const state = get();
        if (!state.user) return;

        const request: FriendRequest = {
          id: Date.now().toString(),
          fromUserId: state.user.id,
          fromUsername: state.user.username,
          fromPhoneNumber: state.user.phoneNumber,
          sentAt: Date.now(),
          status: 'pending',
        };

        set((s) => ({
          outgoingRequests: [...s.outgoingRequests, { ...request, fromUsername: toUsername }],
        }));
      },

      acceptFriendRequest: (requestId: string) => {
        const state = get();
        const request = state.incomingRequests.find((r) => r.id === requestId);

        if (!request) return null;

        set((s) => ({
          incomingRequests: s.incomingRequests.filter((r) => r.id !== requestId),
        }));

        return {
          userId: request.fromUserId,
          username: request.fromUsername,
        };
      },

      declineFriendRequest: (requestId: string) => {
        set((s) => ({
          incomingRequests: s.incomingRequests.filter((r) => r.id !== requestId),
        }));
      },

      simulateIncomingRequest: (fromUsername: string) => {
        const request: FriendRequest = {
          id: Date.now().toString(),
          fromUserId: `demo_${Date.now()}`,
          fromUsername,
          fromPhoneNumber: '+1234567890',
          sentAt: Date.now(),
          status: 'pending',
        };

        set((s) => ({
          incomingRequests: [...s.incomingRequests, request],
        }));
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        isAuthenticated: state.isAuthenticated,
        isOnboarded: state.isOnboarded,
        user: state.user,
        incomingRequests: state.incomingRequests,
        outgoingRequests: state.outgoingRequests,
        referredBy: state.referredBy,
      }),
    }
  )
);
