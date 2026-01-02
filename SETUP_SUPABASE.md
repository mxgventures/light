# Supabase Setup Guide

Your environment variables are already configured! Now you need to set up the database.

## Step 1: Set Up Database Tables

1. Go to your Supabase project at [supabase.com](https://supabase.com)
2. Click on **SQL Editor** in the left sidebar
3. Click **New Query**
4. Copy the ENTIRE contents of `supabase-schema.sql` (located in the root of this project)
5. Paste it into the SQL editor
6. Click **Run** or press Cmd/Ctrl + Enter

This will create all the necessary tables for your app:
- `users` - User profiles
- `friendships` - Friend connections
- `lights` - Active lights being sent
- `light_sends_today` - Spam prevention tracking

## Step 2: Enable Phone Authentication

1. In Supabase, go to **Authentication** → **Providers**
2. Scroll down to **Phone**
3. Toggle it **ON**
4. For testing, you can use the default settings
5. For production (real SMS), you need to configure a provider:
   - Twilio (recommended)
   - MessageBird
   - Vonage

### Testing Without SMS (Development)

For development, Supabase provides test phone numbers that don't require SMS:
- Any phone number works in development mode
- Check the Supabase Auth logs to see the OTP codes

## Step 3: Verify Setup

1. Check the LOGS tab in Vibecode - you should see:
   ```
   🔑 Supabase URL: https://xxxxx.supabase.co...
   🔑 Supabase Key: eyJhbGc...
   ```

2. Try signing up with a phone number in your app
3. If phone auth isn't configured, you'll see an error with instructions

## Troubleshooting

### "Network request failed"
- ✅ Environment variables are set (you've done this!)
- ❌ Database tables not created → Run the SQL schema
- ❌ Phone auth not enabled → Enable in Supabase settings

### "Invalid phone number"
- Make sure to select the correct country code
- Phone number should be valid for that country

### "User already exists"
- This means the database is working!
- Use a different phone number or delete the user in Supabase

## Current Status

✅ Environment variables configured
❌ Database tables (run the SQL schema)
❌ Phone authentication (enable in Supabase)

Once you complete steps 1 and 2, your app will be fully functional!
