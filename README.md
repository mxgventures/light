# Light

A minimalist connection app where you send your "light" to let someone know you're thinking of them.

## Philosophy

Light is designed to be meaningful, not intrusive. It creates connection through scarcity and presence, not obligation and anxiety.

**What makes Light different:**
- **No notifications** - Your light only appears when someone opens the app naturally
- **One at a time** - You can only send your light to one person, making each send meaningful
- **Soft return** - After 6 hours, your light gently returns to you even if not acknowledged, so you're never stuck
- **Ghost lights** - Missed lights linger for 72 hours, so receivers still feel the thought even if they didn't open in time
- **No pressure** - "Received" replaces "Acknowledge" with optional "Send light back" - never an obligation

## Core Concept

- You can only send your light to one person at a time (scarcity creates meaning)
- After 6 hours, your light **soft returns** to you automatically - the receiver can still see it as a "ghost light" for up to 72 hours
- If not acknowledged within 24 hours, it fully expires and moves to missed lights history
- No notifications - the receiver only sees it when they open the app (intentional, not intrusive)
- Spam prevention: You can't send your light to the same person more than twice in a day
- Favorites: Pin up to 5 close friends for one-tap sending

## Key Features

### Soft Return (6 hours)
Your light automatically returns to you after 6 hours, even if the receiver hasn't acknowledged it. This prevents "sender punishment" - you're never locked out from sending to others. The receiver still sees your light as a "ghost light" if they open within 72 hours.

### Ghost Lights / Missed Lights
When you open the app, you'll see any lights you missed in the last 72 hours with the message "You were in someone's thoughts." You can mark them as "Received" to acknowledge them late. This ensures emotional payoff even when you miss the live moment.

### Meaning Residue
When the orb is empty and your light is available, the app shows who you last sent light to and when (e.g., "Last sent to @sarah 2h ago"). This keeps the app emotionally alive even during empty states.

### Favorites
Star up to 5 friends for quick access. Tap their card in the favorites section to instantly send your light. Long-press to remove from favorites.

### "Received" Not "Acknowledge"
The button says "Received" with a note "No reply needed" to reduce social pressure. You can optionally tap "Send light back" but it's never required.

### Light Tags (Optional Feelings)
When sending a light, you can optionally add a feeling:
- Thinking of you
- Grateful
- Miss you
- Proud of you
- Good luck

No typing required - just tap. The receiver sees the tag when they reveal who sent the light.

### Daily Ritual
When your light is available, the app gently suggests the time of day:
- Morning light (5am-12pm)
- Afternoon light (12pm-5pm)
- Evening light (5pm-9pm)
- Night light (9pm-5am)

This creates a mental slot for the app without notifications or reminders.

## Backend Setup

**📋 QUICK START: See [SETUP_SUPABASE.md](./SETUP_SUPABASE.md) for step-by-step instructions**

**Current Status:**
- ✅ Environment variables configured
- ⏳ **Next:** Run SQL schema in Supabase SQL Editor (`supabase-schema.sql`)
- ⏳ **Then:** Run migration for new features (`supabase-schema-migration.sql`)
- ⏳ **Finally:** Enable Phone authentication in Supabase settings

**The app now has a complete backend powered by Supabase!**

To get the backend running:
1. Read the detailed guide in [`BACKEND_SETUP.md`](./BACKEND_SETUP.md) or [`SETUP_SUPABASE.md`](./SETUP_SUPABASE.md)
2. Create a free Supabase project (if you haven't already)
3. Run the SQL schema from `supabase-schema.sql` in Supabase SQL Editor
4. **NEW:** Run `supabase-schema-migration.sql` to add soft return, ghost lights, and favorites features
5. Configure phone authentication (SMS)
6. ✅ Add your Supabase URL and keys to the ENV tab in Vibecode (DONE!)
7. **Optional:** Set up cron jobs for `process_soft_returns()` (every 10 min) and `cleanup_expired_lights()` (hourly)

**Features:**
- Real phone number OTP authentication via SMS
- Secure user profiles with unique usernames
- Friend request system with optional phone/username search
- Real-time light sending and receiving with soft return (6h) and expiry (24h)
- Ghost lights / missed lights history (72h retention)
- Favorites system (pin up to 5 friends)
- Spam prevention (2 lights per day per person)
- All data persisted in Supabase PostgreSQL with Row Level Security

## Auth Flow

**Primary: Apple Sign-In (One-Tap)**
1. **Welcome Screen** - Beautiful intro with glowing orb animation
2. **Sign in with Apple** - One tap with Face ID/Touch ID (✅ Backend integrated)
3. **Choose Username** - Pick a unique username for friends to find you (✅ Backend integrated)

**Fallback: Phone OTP**
1. **Phone Number** - Enter your phone number to receive an OTP via SMS
2. **Verify OTP** - Enter the 6-digit code received via text
3. **Choose Username** - Pick a unique username

## Friend System

- **Invite Code** (Primary) - Share your unique 6-character code via iMessage/WhatsApp - the cleanest, most trusted way
- **Username Search** (Secondary) - Search by exact username if you know it
- **No Phone Lookup** - Phone numbers are never searchable for privacy
- **Friend Requests** - Accept or decline incoming connection requests

## Screens

- **Auth Screens** (`src/app/auth/`) ✅ Backend integrated
  - `welcome.tsx` - **NEW:** Welcome screen with Apple Sign-In (primary) and phone fallback
  - `phone.tsx` - Phone number input with country code selector (fallback auth)
  - `verify.tsx` - OTP verification
  - `username.tsx` - Username selection with availability check
- **Main Screens** (`src/app/`) ✅ Backend integrated
  - `index.tsx` - Main light orb screen with real-time animations, ghost lights, and meaning residue
  - `friends.tsx` - Friend management, invites, requests, and favorites
  - `add-friend.tsx` - Search for users by invite code or username

## Backend Architecture

- **`src/lib/supabase.ts`** - Supabase client configuration and types
- **`src/lib/api.ts`** - All backend API functions:
  - `authService` - Authentication, profile management
  - `userService` - User search and discovery
  - `friendshipService` - Friend requests, connections
  - `lightService` - Light sending, receiving, acknowledgment, **missed lights**
  - `favoritesService` - **NEW:** Manage favorite friends (up to 5)
- **`src/lib/hooks.ts`** - Real-time subscription hooks for lights and friend requests
- **`supabase-schema.sql`** - Complete database schema with RLS policies
- **`supabase-schema-migration.sql`** - **NEW:** Migration adding soft return, ghost lights, favorites, and meaning residue

## Tech Stack

- Expo SDK 53 + React Native
- Supabase for backend (Auth, Database, Real-time)
- expo-apple-authentication for Apple Sign-In
- Zustand for local state management (minimal - most state is server-side)
- React Native Reanimated for smooth animations
- NativeWind (TailwindCSS) for styling
- expo-clipboard for copy functionality
- expo-haptics for tactile feedback

## Development

The app uses both local state (Zustand) and backend state (Supabase):
- **Local**: UI state, animations, temporary data
- **Backend**: User profiles, friendships, lights, missed lights, favorites, authentication

Real-time subscriptions ensure the app updates instantly when:
- Someone sends you a light (or it soft-returns after 6h)
- A friend acknowledges your light (you'll see a popup notification)
- You receive a friend request
- Lights expire and become ghost lights

## Next Steps (For Users)

1. **Run the migration** - Execute `supabase-schema-migration.sql` in your Supabase SQL Editor to enable all new features
2. **Set up cron jobs** (optional but recommended):
   - `process_soft_returns()` - Run every 10 minutes to handle 6-hour soft returns
   - `cleanup_expired_lights()` - Run hourly to move expired lights to missed_lights table
3. Test the new features:
   - Send a light and wait 6 hours - it should soft return automatically
   - Open the app after missing a light - you'll see it in "ghost lights"
   - Star a friend as favorite - tap them to send light instantly
   - Notice the "Last sent to..." text when your orb is empty
