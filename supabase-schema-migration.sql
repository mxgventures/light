-- Migration: Add soft return, ghost lights, and favorites features
-- Run this in your Supabase SQL Editor AFTER the main schema

-- 1. Add soft_return_at to lights table (auto-return after 6-8 hours)
ALTER TABLE lights
ADD COLUMN IF NOT EXISTS soft_return_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '6 hours');

-- 2. Add return_reason to track why light was returned
ALTER TABLE lights
ADD COLUMN IF NOT EXISTS return_reason TEXT CHECK (return_reason IN ('acknowledged', 'soft_return', 'expired'));

-- 3. Add tag to lights table (optional mood tag)
ALTER TABLE lights
ADD COLUMN IF NOT EXISTS tag TEXT CHECK (tag IN ('grateful', 'miss_you', 'proud', 'thinking', 'good_luck'));

-- 4. Create missed_lights table (ghost lights - show missed lights history)
CREATE TABLE IF NOT EXISTS missed_lights (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  from_user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  to_user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL,
  missed_at TIMESTAMPTZ DEFAULT NOW(),
  received_late BOOLEAN DEFAULT FALSE,
  received_at TIMESTAMPTZ,
  tag TEXT CHECK (tag IN ('grateful', 'miss_you', 'proud', 'thinking', 'good_luck')),
  -- Keep for 72 hours
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_missed_lights_to ON missed_lights(to_user_id, created_at);
CREATE INDEX idx_missed_lights_from ON missed_lights(from_user_id);

-- RLS for missed_lights
ALTER TABLE missed_lights ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own missed lights"
  ON missed_lights FOR SELECT
  USING (auth.uid()::TEXT = to_user_id::TEXT OR auth.uid()::TEXT = from_user_id::TEXT);

CREATE POLICY "System can insert missed lights"
  ON missed_lights FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Users can update missed lights they received"
  ON missed_lights FOR UPDATE
  USING (auth.uid()::TEXT = to_user_id::TEXT);

-- 4. Add last_light_sent_to to users (for empty state meaning residue)
ALTER TABLE users
ADD COLUMN last_light_sent_to UUID REFERENCES users(id) ON DELETE SET NULL,
ADD COLUMN last_light_sent_at TIMESTAMPTZ;

-- 5. Create favorites table (pinned friends for quick sending)
CREATE TABLE favorites (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  friend_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  position INTEGER NOT NULL DEFAULT 1, -- Order of favorites (1-5)
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, friend_id),
  CONSTRAINT max_five_favorites CHECK (position >= 1 AND position <= 5)
);

CREATE INDEX idx_favorites_user ON favorites(user_id, position);

-- RLS for favorites
ALTER TABLE favorites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own favorites"
  ON favorites FOR ALL
  USING (auth.uid()::TEXT = user_id::TEXT);

-- 6. Function to handle soft return (auto-return light after 6-8 hours)
CREATE OR REPLACE FUNCTION process_soft_returns()
RETURNS void AS $$
BEGIN
  -- Move lights to missed_lights when soft return time is reached
  INSERT INTO missed_lights (from_user_id, to_user_id, sent_at, missed_at)
  SELECT from_user_id, to_user_id, sent_at, NOW()
  FROM lights
  WHERE soft_return_at < NOW()
    AND acknowledged = FALSE
    AND expires_at > NOW();

  -- Delete lights that have soft-returned (but keep record in missed_lights)
  DELETE FROM lights
  WHERE soft_return_at < NOW()
    AND acknowledged = FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 7. Enhanced cleanup function (handle expired lights -> missed lights)
CREATE OR REPLACE FUNCTION cleanup_expired_lights()
RETURNS void AS $$
BEGIN
  -- Move truly expired lights (24h+) to missed_lights
  INSERT INTO missed_lights (from_user_id, to_user_id, sent_at, missed_at)
  SELECT from_user_id, to_user_id, sent_at, NOW()
  FROM lights
  WHERE expires_at < NOW() AND acknowledged = FALSE
  ON CONFLICT DO NOTHING;

  -- Delete expired lights
  DELETE FROM lights
  WHERE expires_at < NOW() AND acknowledged = FALSE;

  -- Clean up old missed lights (older than 72 hours)
  DELETE FROM missed_lights
  WHERE created_at < NOW() - INTERVAL '72 hours';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 8. Function to get missed lights for a user (last 72h)
CREATE OR REPLACE FUNCTION get_missed_lights(p_user_id UUID DEFAULT auth.uid())
RETURNS TABLE (
  from_username TEXT,
  from_user_id UUID,
  sent_at TIMESTAMPTZ,
  received_late BOOLEAN
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    u.username,
    ml.from_user_id,
    ml.sent_at,
    ml.received_late
  FROM missed_lights ml
  JOIN users u ON u.id = ml.from_user_id
  WHERE ml.to_user_id = p_user_id
    AND ml.created_at > NOW() - INTERVAL '72 hours'
    AND ml.received_late = FALSE
  ORDER BY ml.sent_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 9. Update last_light_sent_to when sending a light
CREATE OR REPLACE FUNCTION update_last_light_sent()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE users
  SET last_light_sent_to = NEW.to_user_id,
      last_light_sent_at = NEW.sent_at
  WHERE id = NEW.from_user_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER track_last_light_sent
  AFTER INSERT ON lights
  FOR EACH ROW
  EXECUTE FUNCTION update_last_light_sent();

-- 10. Schedule jobs (if pg_cron available - uncomment to use)
-- SELECT cron.schedule('process-soft-returns', '*/10 * * * *', 'SELECT process_soft_returns()');
-- SELECT cron.schedule('cleanup-expired-lights', '0 * * * *', 'SELECT cleanup_expired_lights()');

-- Notes:
-- - Soft return happens after 6 hours (configurable in code)
-- - Missed lights are stored for 72 hours for the receiver to see
-- - Favorites limited to 5 per user
-- - Run process_soft_returns() every 10 minutes via cron or edge function
-- - Run cleanup_expired_lights() hourly
