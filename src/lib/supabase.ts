import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Supabase configuration
// Users should set these in the ENV tab of Vibecode
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

// Validate configuration
if (!supabaseUrl || supabaseUrl === 'https://your-project.supabase.co') {
  console.error('❌ EXPO_PUBLIC_SUPABASE_URL is not set! Add it in the ENV tab.');
}
if (!supabaseAnonKey || supabaseAnonKey === 'your-anon-key') {
  console.error('❌ EXPO_PUBLIC_SUPABASE_ANON_KEY is not set! Add it in the ENV tab.');
}

console.log('🔑 Supabase URL:', supabaseUrl ? supabaseUrl.substring(0, 30) + '...' : 'NOT SET');
console.log('🔑 Supabase Key:', supabaseAnonKey ? supabaseAnonKey.substring(0, 20) + '...' : 'NOT SET');

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Database types
export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          phone_number: string;
          username: string;
          invite_code: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          phone_number: string;
          username: string;
          invite_code: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          phone_number?: string;
          username?: string;
          invite_code?: string;
          created_at?: string;
          updated_at?: string;
        };
      };
      friendships: {
        Row: {
          id: string;
          user_id: string;
          friend_id: string;
          status: 'pending' | 'accepted' | 'declined';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          friend_id: string;
          status?: 'pending' | 'accepted' | 'declined';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          friend_id?: string;
          status?: 'pending' | 'accepted' | 'declined';
          created_at?: string;
          updated_at?: string;
        };
      };
      lights: {
        Row: {
          id: string;
          from_user_id: string;
          to_user_id: string;
          sent_at: string;
          acknowledged: boolean;
          acknowledged_at: string | null;
          expires_at: string;
        };
        Insert: {
          id?: string;
          from_user_id: string;
          to_user_id: string;
          sent_at?: string;
          acknowledged?: boolean;
          acknowledged_at?: string | null;
          expires_at?: string;
        };
        Update: {
          id?: string;
          from_user_id?: string;
          to_user_id?: string;
          sent_at?: string;
          acknowledged?: boolean;
          acknowledged_at?: string | null;
          expires_at?: string;
        };
      };
      light_sends_today: {
        Row: {
          id: string;
          user_id: string;
          to_user_id: string;
          sent_date: string;
          count: number;
        };
        Insert: {
          id?: string;
          user_id: string;
          to_user_id: string;
          sent_date?: string;
          count?: number;
        };
        Update: {
          id?: string;
          user_id?: string;
          to_user_id?: string;
          sent_date?: string;
          count?: number;
        };
      };
    };
  };
}
