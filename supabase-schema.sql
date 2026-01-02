-- Light App Database Schema
-- Run this in your Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  phone_number TEXT UNIQUE NOT NULL,
  username TEXT UNIQUE NOT NULL,
  invite_code TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Friendships table (bidirectional)
CREATE TABLE friendships (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  friend_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  status TEXT CHECK (status IN ('pending', 'accepted', 'declined')) DEFAULT 'pending',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, friend_id)
);

-- Lights table (active lights being sent/received)
CREATE TABLE lights (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  from_user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  to_user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  sent_at TIMESTAMPTZ DEFAULT NOW(),
  acknowledged BOOLEAN DEFAULT FALSE,
  acknowledged_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '24 hours'),
  UNIQUE(from_user_id) -- Each user can only send one light at a time
);

-- Track sends per day for spam prevention
CREATE TABLE light_sends_today (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  to_user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  sent_date DATE DEFAULT CURRENT_DATE,
  count INTEGER DEFAULT 1,
  UNIQUE(user_id, to_user_id, sent_date)
);

-- Indexes for performance
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_phone ON users(phone_number);
CREATE INDEX idx_users_invite_code ON users(invite_code);
CREATE INDEX idx_friendships_user ON friendships(user_id);
CREATE INDEX idx_friendships_friend ON friendships(friend_id);
CREATE INDEX idx_friendships_status ON friendships(status);
CREATE INDEX idx_lights_from ON lights(from_user_id);
CREATE INDEX idx_lights_to ON lights(to_user_id);
CREATE INDEX idx_lights_expires ON lights(expires_at);
CREATE INDEX idx_light_sends_user ON light_sends_today(user_id, sent_date);

-- Row Level Security (RLS) Policies

-- Users table policies
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert their own profile"
  ON users FOR INSERT
  WITH CHECK (auth.uid()::TEXT = id::TEXT);

CREATE POLICY "Users can read their own data"
  ON users FOR SELECT
  USING (auth.uid()::TEXT = id::TEXT);

CREATE POLICY "Users can update their own data"
  ON users FOR UPDATE
  USING (auth.uid()::TEXT = id::TEXT);

CREATE POLICY "Users can search for other users by username"
  ON users FOR SELECT
  USING (true); -- Allow searching, but sensitive data should be filtered in queries

-- Friendships table policies
ALTER TABLE friendships ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their friendships"
  ON friendships FOR SELECT
  USING (auth.uid()::TEXT = user_id::TEXT OR auth.uid()::TEXT = friend_id::TEXT);

CREATE POLICY "Users can create friend requests"
  ON friendships FOR INSERT
  WITH CHECK (auth.uid()::TEXT = user_id::TEXT);

CREATE POLICY "Users can update friendships they're part of"
  ON friendships FOR UPDATE
  USING (auth.uid()::TEXT = user_id::TEXT OR auth.uid()::TEXT = friend_id::TEXT);

-- Lights table policies
ALTER TABLE lights ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read lights they sent or received"
  ON lights FOR SELECT
  USING (auth.uid()::TEXT = from_user_id::TEXT OR auth.uid()::TEXT = to_user_id::TEXT);

CREATE POLICY "Users can send lights"
  ON lights FOR INSERT
  WITH CHECK (auth.uid()::TEXT = from_user_id::TEXT);

CREATE POLICY "Users can acknowledge lights sent to them"
  ON lights FOR UPDATE
  USING (auth.uid()::TEXT = to_user_id::TEXT);

CREATE POLICY "Users can delete their own sent lights"
  ON lights FOR DELETE
  USING (auth.uid()::TEXT = from_user_id::TEXT);

-- Light sends tracking policies
ALTER TABLE light_sends_today ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own send counts"
  ON light_sends_today FOR SELECT
  USING (auth.uid()::TEXT = user_id::TEXT);

CREATE POLICY "Users can insert their own send counts"
  ON light_sends_today FOR INSERT
  WITH CHECK (auth.uid()::TEXT = user_id::TEXT);

CREATE POLICY "Users can update their own send counts"
  ON light_sends_today FOR UPDATE
  USING (auth.uid()::TEXT = user_id::TEXT);

-- Functions

-- Function to clean up expired lights (run this periodically)
CREATE OR REPLACE FUNCTION cleanup_expired_lights()
RETURNS void AS $$
BEGIN
  DELETE FROM lights
  WHERE expires_at < NOW() AND acknowledged = FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to increment send count
CREATE OR REPLACE FUNCTION increment_send_count(p_to_user_id UUID)
RETURNS void AS $$
BEGIN
  INSERT INTO light_sends_today (user_id, to_user_id, sent_date, count)
  VALUES (auth.uid(), p_to_user_id, CURRENT_DATE, 1)
  ON CONFLICT (user_id, to_user_id, sent_date)
  DO UPDATE SET count = light_sends_today.count + 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get send count for today
CREATE OR REPLACE FUNCTION get_send_count_today(p_to_user_id UUID)
RETURNS INTEGER AS $$
DECLARE
  v_count INTEGER;
BEGIN
  SELECT COALESCE(count, 0) INTO v_count
  FROM light_sends_today
  WHERE user_id = auth.uid()
    AND to_user_id = p_to_user_id
    AND sent_date = CURRENT_DATE;

  RETURN COALESCE(v_count, 0);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Triggers for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_friendships_updated_at
  BEFORE UPDATE ON friendships
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Create a scheduled job to clean up expired lights (if pg_cron is available)
-- Uncomment and adjust if using pg_cron extension:
-- SELECT cron.schedule('cleanup-expired-lights', '*/5 * * * *', 'SELECT cleanup_expired_lights()');
