# Retention Improvements Implementation Summary

## Overview

This document summarizes the retention-focused improvements implemented based on the product strategy feedback. All changes preserve Light's core philosophy (no notifications, one-at-a-time sending, minimal elegance) while removing the key friction points that cause churn.

---

## ✅ Implemented Features

### 1. **Soft Return (6 hours)** - Removes Sender Punishment

**Problem Solved:** Senders were getting "locked out" when receivers didn't open the app, causing them to stop using it after 2-3 unsuccessful sends.

**Implementation:**
- After 6 hours, light automatically returns to sender
- Receiver still sees it as a "ghost light" for up to 72 hours
- Database: Added `soft_return_at` column to `lights` table
- Function: `process_soft_returns()` moves lights to `missed_lights` table after 6h
- **Run every 10 minutes via cron job (optional but recommended)**

**User Experience:**
- Sender: Can keep using the app even if receiver is inactive
- Receiver: Still gets the emotional moment when they open
- No "dead end" feeling for either party

---

### 2. **Ghost Lights / Missed Lights** - Rewards Opening

**Problem Solved:** Opening the app when the orb is "off" felt pointless, training users that opening is optional.

**Implementation:**
- New `missed_lights` table stores lights for 72 hours
- Shows section "YOU WERE IN SOMEONE'S THOUGHTS" with list of missed lights
- Each entry has a "Received" button to acknowledge late
- Database: Complete missed lights table with RLS policies
- UI: Animated card showing up to 3 recent missed lights

**User Experience:**
- Consistent payoff for opening the app
- No FOMO - you can still "receive" lights you missed
- Creates a ritual: check in to see who was thinking of you

---

### 3. **"Received" Not "Acknowledge"** - Reduces Guilt

**Problem Solved:** "Acknowledge" felt like obligation, causing avoidance behavior.

**Implementation:**
- Button text changed to "Received"
- Added subtitle: "No reply needed"
- Added optional "Send light back" button (with arrow icon)
- Haptic feedback differentiates the two actions

**User Experience:**
- Closure without obligation
- Optional reciprocity preserves spontaneity
- Reduces anxiety around receiving lights

---

### 4. **Meaning Residue** - Empty State Shows History

**Problem Solved:** Empty orb felt "dead" - nothing to do, no emotional connection.

**Implementation:**
- Database: Added `last_light_sent_to` and `last_light_sent_at` to `users` table
- Trigger: Automatically updates when sending a light
- UI: Status text shows "Last sent to @username Xh ago" when orb is empty

**User Experience:**
- Empty state still feels emotionally alive
- Reminds you of your recent connections
- Creates continuity between sessions

---

### 5. **Favorites (1-5 Pinned Friends)** - Reduces Friction

**Problem Solved:** Sending requires navigating to friends list, finding the person, tapping send. For spontaneous moments, that's too much friction.

**Implementation:**
- New `favorites` table (max 5 per user)
- Star icon on each friend card to toggle favorite status
- Dedicated "FAVORITES" section at top of friends screen
- Tap favorite card = instant send (if light available)
- Long-press = remove from favorites
- Visual: Gold star badge on avatar for favorited friends

**User Experience:**
- One-tap sending for your closest people
- Spontaneous moments don't require navigation
- Limited to 5 to maintain intentionality

---

## 🗄️ Database Changes

### New Tables:
1. **`missed_lights`** - Stores ghost lights for 72h
2. **`favorites`** - Up to 5 pinned friends per user

### Modified Tables:
1. **`lights`** - Added `soft_return_at` and `return_reason` columns
2. **`users`** - Added `last_light_sent_to` and `last_light_sent_at` columns

### New Functions:
1. **`process_soft_returns()`** - Moves lights to missed_lights after 6h
2. **`cleanup_expired_lights()`** - Cleans up truly expired lights (24h+), removes old missed lights (72h+)

### Migration File:
- **`supabase-schema-migration.sql`** - Run this AFTER the main schema

---

## 📱 UI/UX Changes

### Home Screen (`src/app/index.tsx`)
- **Ghost lights card** - Shows missed lights with "Received" button
- **Meaning residue** - Status text includes last send history
- **Received UI** - Two buttons: "Received" and "Send light back"
- **Subtle copy** - "No reply needed" removes pressure

### Friends Screen (`src/app/friends.tsx`)
- **Favorites section** - Quick-send cards at top
- **Star toggle** - Each friend has a star icon
- **Visual distinction** - Favorites have gold/amber accent
- **Counter** - Shows "FAVORITES (X/5)"

---

## 🎨 Design Philosophy Preserved

All changes maintain Light's core aesthetic:
- **No notifications** - Still entirely opt-in, presence-based
- **Scarcity** - Still one light at a time
- **Minimal UI** - New features integrate seamlessly
- **No purple gradients** - Kept the amber/gold theme for warmth
- **Dark mode** - Consistent with existing palette

---

## 🚀 Setup Instructions

### For Users:

1. **Run migration in Supabase SQL Editor:**
   ```sql
   -- Copy/paste contents of supabase-schema-migration.sql
   ```

2. **Set up cron jobs (optional but recommended):**

   If your Supabase plan includes `pg_cron`:
   ```sql
   SELECT cron.schedule('process-soft-returns', '*/10 * * * *', 'SELECT process_soft_returns()');
   SELECT cron.schedule('cleanup-expired-lights', '0 * * * *', 'SELECT cleanup_expired_lights()');
   ```

   Or use Supabase Edge Functions with scheduled invocations.

3. **Test the features:**
   - Send a light, wait 6+ hours, check if it soft-returns
   - Miss a light, reopen app, see it in ghost lights
   - Star a friend, tap their favorite card to quick-send
   - Look at empty orb, see "Last sent to..." text

---

## 📊 Expected Impact

Based on the original feedback:

1. **Sender retention** ⬆️ - No more lockout frustration
2. **Receiver engagement** ⬆️ - Consistent reward for opening
3. **Daily opens** ⬆️ - Ghost lights create a "check-in" ritual
4. **Sending frequency** ⬆️ - Favorites reduce friction
5. **Network effects** ⬆️ - Both sides stay active longer

**The brutal truth addressed:**
- ✅ Sender punishment removed (soft return)
- ✅ Receiver forgetfulness mitigated (ghost lights + meaning residue)
- ✅ Obligation reduced ("Received" + optional send back)
- ✅ Spontaneity preserved (favorites for quick sending)

---

## 🔧 Technical Notes

### API Changes:
- **`lightService`** - Added `getMissedLights()` and `markMissedLightReceived()`
- **`favoritesService`** - New service with `getFavorites()`, `addFavorite()`, `removeFavorite()`
- **`authService`** - `getCurrentUserProfile()` now includes `last_light_sent_to` and `last_light_sent_at`

### Type Changes:
- **`User`** interface extended with last light fields
- **`Light`** interface extended with `soft_return_at` and `return_reason`
- New **`MissedLight`** and **`Favorite`** interfaces

### Performance:
- Favorites are cached locally and reloaded on changes
- Missed lights fetched on mount and when new light arrives
- Real-time subscriptions still work for active lights

---

## 📝 What This Preserves

Your core differentiation remains intact:
- ✅ No notifications (scarcity by design)
- ✅ One light at a time (meaningful constraint)
- ✅ Beautiful, minimal UI (no feature bloat)
- ✅ No streaks or gamification (authentic connection)
- ✅ No chat (this is not messaging)

**What changed:**
- ❌ Sender lockout → ✅ Soft return
- ❌ Empty payoff → ✅ Ghost lights + meaning residue
- ❌ Obligation → ✅ "Received" (no pressure)
- ❌ Navigation friction → ✅ Favorites (quick send)

---

## 🎯 Next Steps

1. **Test thoroughly** - Especially the 6-hour soft return behavior
2. **Monitor metrics** - Track opens, sends, and retention
3. **Iterate** - Adjust soft return timing (4h? 8h?) based on data
4. **Educate users** - Consider onboarding flow explaining ghost lights

This implementation directly addresses the retention risks while keeping Light's soul intact. The product is now **resilient to inactivity** without becoming **intrusive or obligatory**.
