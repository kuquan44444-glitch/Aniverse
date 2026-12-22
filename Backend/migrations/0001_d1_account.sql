PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  username_key TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  avatar TEXT NOT NULL DEFAULT '/anime-placeholder.svg',
  token_version INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS user_anime_lists (
  user_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  list_type TEXT NOT NULL CHECK (list_type IN ('favorites','watchlist')),
  anime_id TEXT NOT NULL,
  name TEXT NOT NULL,
  poster TEXT NOT NULL,
  episodes_json TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  PRIMARY KEY(user_id,list_type,anime_id)
);
CREATE INDEX IF NOT EXISTS user_anime_lists_order ON user_anime_lists(user_id,list_type,created_at);
CREATE TABLE IF NOT EXISTS user_watch_history (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  anime_id TEXT NOT NULL,
  episode_id TEXT NOT NULL,
  episode_number TEXT NOT NULL,
  anime_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('sub','dub')),
  server TEXT NOT NULL,
  image TEXT NOT NULL,
  watched_at INTEGER NOT NULL,
  UNIQUE(user_id,anime_id,episode_id,category,server)
);
CREATE INDEX IF NOT EXISTS user_watch_history_order ON user_watch_history(user_id,watched_at DESC);
CREATE TABLE IF NOT EXISTS user_chat_messages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK(role IN ('user','assistant')),
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS user_chat_messages_order ON user_chat_messages(user_id,created_at,id);
CREATE TABLE IF NOT EXISTS account_rate_limits (
  rate_key TEXT PRIMARY KEY,
  bucket INTEGER NOT NULL,
  count INTEGER NOT NULL CHECK(count >= 0)
);
CREATE INDEX IF NOT EXISTS account_rate_limits_bucket ON account_rate_limits(bucket);
