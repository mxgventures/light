# Light App - Backend Setup Guide

This guide will help you set up the complete backend for the Light app using Supabase.

## Prerequisites

- A Supabase account (free tier works great)
- Access to the Vibecode ENV tab

## Step 1: Create a Supabase Project

1. Go to [supabase.com](https://supabase.com) and sign in
2. Click "New Project"
3. Choose your organization
4. Fill in:
   - **Name**: light-app (or any name you prefer)
   - **Database Password**: Generate a strong password and save it
   - **Region**: Choose closest to your users
5. Click "Create new project"
6. Wait 2-3 minutes for your project to be created

## Step 2: Set Up the Database

1. In your Supabase project dashboard, click on the **SQL Editor** in the left sidebar
2. Click "New Query"
3. Copy the entire contents of `supabase-schema.sql` from your project root
4. Paste it into the SQL editor
5. Click "Run" to execute the script
6. You should see "Success. No rows returned" - this means all tables, functions, and policies were created

## Step 3: Enable Phone Authentication

1. Go to **Authentication** > **Providers** in the Supabase dashboard
2. Find "Phone" in the list
3. Toggle it **ON**
4. Configure SMS provider:
   - **Recommended**: Twilio (has free trial credits)
   - Go to [twilio.com](https://twilio.com), sign up for free trial
   - Get a phone number (it will have SMS capabilities)
   - Copy your Account SID and Auth Token
   - Back in Supabase, enter:
     - Twilio Account SID
     - Twilio Auth Token
     - Twilio Phone Number (the one you got)
5. Click "Save"

## Step 4: Get Your Supabase Keys

1. Go to **Project Settings** (gear icon in sidebar)
2. Click on **API** in the settings menu
3. You'll see two important values:
   - **Project URL**: Something like `https://abcdefgh.supabase.co`
   - **anon/public key**: A long string starting with `eyJ...`
4. Copy both of these

## Step 5: Add Environment Variables to Vibecode

1. In the Vibecode app, go to the **ENV** tab
2. Add these two variables:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
   ```
3. Replace with your actual values from Step 4
4. The app will automatically restart with the new environment variables

## Step 6: Test the Backend

1. Open your Light app in Vibecode
2. You should be redirected to the phone login screen
3. Enter your phone number (use your real number for testing)
4. You should receive an SMS with a 6-digit code
5. Enter the code - if it works, you're authenticated!
6. Choose a username and complete onboarding
7. Try adding friends and sending lights

## Database Tables Overview

Your database now has these tables:

- **users**: Stores user profiles (phone, username, invite code)
- **friendships**: Manages friend connections and requests
- **lights**: Active lights being sent/received
- **light_sends_today**: Tracks spam prevention (2 per day limit)

## Real-time Features

The app automatically subscribes to real-time updates for:
- Incoming lights
- Sent light acknowledgments
- Friend requests

No additional configuration needed - it just works!

## Security

The database uses Row Level Security (RLS) which means:
- Users can only see their own data
- Users can only modify data they own
- Friend data is only visible to connected friends
- All queries are automatically secured

## Troubleshooting

### SMS not sending

1. Check Twilio credits haven't run out
2. Verify the phone number is verified in Twilio (required for trial)
3. Check Supabase logs: **Authentication** > **Logs**

### "Not authenticated" errors

1. Make sure environment variables are set correctly
2. Try logging out and back in
3. Check browser console for auth errors

### Database errors

1. Verify the SQL schema was run successfully
2. Check **Database** > **Logs** for SQL errors
3. Make sure RLS policies are enabled

## Production Checklist

Before deploying to production:

- [ ] Set up proper SMS provider (Twilio production account)
- [ ] Configure custom domain for deep links
- [ ] Set up database backups in Supabase
- [ ] Review and test all RLS policies
- [ ] Set up monitoring and alerts
- [ ] Test phone auth in different countries

## Support

If you encounter issues:
1. Check the Supabase dashboard logs
2. Look at the Vibecode LOGS tab for app errors
3. Verify all environment variables are set correctly

## Cost Estimate

**Free tier includes:**
- 500MB database
- 5GB bandwidth
- 50,000 monthly active users
- 100GB file storage
- Unlimited API requests

This is more than enough for an MVP and early growth!
