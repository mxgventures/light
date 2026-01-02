import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface Friend {
  id: string;
  name: string;
  username?: string;
  avatar?: string;
  createdAt: number;
}

export interface ReceivedLight {
  fromId: string;
  fromName: string;
  sentAt: number;
  acknowledged: boolean;
}

export interface SentLight {
  toId: string;
  toName: string;
  sentAt: number;
  acknowledged: boolean;
}

interface SentToday {
  friendId: string;
  count: number;
  date: string; // YYYY-MM-DD
}

interface LightState {
  // User's light availability
  lightAvailable: boolean;

  // Currently sent light (null if available)
  sentLight: SentLight | null;

  // Received light (null if none)
  receivedLight: ReceivedLight | null;

  // Friends list
  friends: Friend[];

  // Track sends per day per friend (spam prevention)
  sentToday: SentToday[];

  // Actions
  addFriend: (name: string) => void;
  removeFriend: (id: string) => void;
  sendLight: (friendId: string) => boolean;
  acknowledgeReceivedLight: () => void;
  checkAndResetExpiredLight: () => void;
  canSendToFriend: (friendId: string) => boolean;
  getSendCountToday: (friendId: string) => number;

  // Simulate receiving a light (for demo)
  simulateReceiveLight: (fromId: string, fromName: string) => void;
}

const getTodayString = () => new Date().toISOString().split('T')[0];

const LIGHT_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_SENDS_PER_DAY = 2;

export const useLightStore = create<LightState>()(
  persist(
    (set, get) => ({
      lightAvailable: true,
      sentLight: null,
      receivedLight: null,
      friends: [],
      sentToday: [],

      addFriend: (name: string) => {
        const newFriend: Friend = {
          id: Date.now().toString(),
          name,
          createdAt: Date.now(),
        };
        set((state) => ({
          friends: [...state.friends, newFriend],
        }));
      },

      removeFriend: (id: string) => {
        set((state) => ({
          friends: state.friends.filter((f) => f.id !== id),
        }));
      },

      sendLight: (friendId: string) => {
        const state = get();
        const friend = state.friends.find((f) => f.id === friendId);

        if (!state.lightAvailable || !friend) return false;
        if (!state.canSendToFriend(friendId)) return false;

        const today = getTodayString();
        const existingEntry = state.sentToday.find(
          (s) => s.friendId === friendId && s.date === today
        );

        const newSentToday = existingEntry
          ? state.sentToday.map((s) =>
              s.friendId === friendId && s.date === today
                ? { ...s, count: s.count + 1 }
                : s
            )
          : [...state.sentToday.filter((s) => s.date === today), { friendId, count: 1, date: today }];

        set({
          lightAvailable: false,
          sentLight: {
            toId: friendId,
            toName: friend.name,
            sentAt: Date.now(),
            acknowledged: false,
          },
          sentToday: newSentToday,
        });

        return true;
      },

      acknowledgeReceivedLight: () => {
        set({
          receivedLight: null,
        });
      },

      checkAndResetExpiredLight: () => {
        const state = get();

        // Check if sent light has expired (24 hours)
        if (state.sentLight && !state.sentLight.acknowledged) {
          const elapsed = Date.now() - state.sentLight.sentAt;
          if (elapsed >= LIGHT_EXPIRY_MS) {
            set({
              lightAvailable: true,
              sentLight: null,
            });
          }
        }

        // Check if received light has expired
        if (state.receivedLight && !state.receivedLight.acknowledged) {
          const elapsed = Date.now() - state.receivedLight.sentAt;
          if (elapsed >= LIGHT_EXPIRY_MS) {
            set({
              receivedLight: null,
            });
          }
        }

        // Clean up old sentToday entries
        const today = getTodayString();
        set((state) => ({
          sentToday: state.sentToday.filter((s) => s.date === today),
        }));
      },

      canSendToFriend: (friendId: string) => {
        const state = get();
        if (!state.lightAvailable) return false;

        const today = getTodayString();
        const entry = state.sentToday.find(
          (s) => s.friendId === friendId && s.date === today
        );

        return !entry || entry.count < MAX_SENDS_PER_DAY;
      },

      getSendCountToday: (friendId: string) => {
        const state = get();
        const today = getTodayString();
        const entry = state.sentToday.find(
          (s) => s.friendId === friendId && s.date === today
        );
        return entry?.count ?? 0;
      },

      // For demo purposes - simulates receiving a light
      simulateReceiveLight: (fromId: string, fromName: string) => {
        set({
          receivedLight: {
            fromId,
            fromName,
            sentAt: Date.now(),
            acknowledged: false,
          },
        });
      },
    }),
    {
      name: 'light-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
