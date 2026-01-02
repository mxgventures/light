-- FIX: Add missing INSERT policy for users table
-- Run this in your Supabase SQL Editor

-- First, drop the existing policies if they exist (to avoid conflicts)
DROP POLICY IF EXISTS "Users can insert their own profile" ON users;
DROP POLICY IF EXISTS "Users can read their own data" ON users;
DROP POLICY IF EXISTS "Users can search for other users by username" ON users;

-- Allow authenticated users to create their own profile
-- The user's id in the users table should match their auth.uid()
CREATE POLICY "Users can insert their own profile"
  ON users FOR INSERT
  WITH CHECK (auth.uid()::TEXT = id::TEXT);

-- Allow users to read their own data
CREATE POLICY "Users can read their own data"
  ON users FOR SELECT
  USING (auth.uid()::TEXT = id::TEXT);

-- Allow users to search for other users (for friend search)
CREATE POLICY "Users can search for other users"
  ON users FOR SELECT
  USING (true);

-- Verify the policies were created
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual
FROM pg_policies
WHERE tablename = 'users';
