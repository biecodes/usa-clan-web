-- Migrasi 0012: detail hasil pertandingan event (format BO, game, statistik pemain, MOTM)
ALTER TABLE event_matches ADD COLUMN best_of INTEGER NOT NULL DEFAULT 1 CHECK (best_of IN (1,3,5));
ALTER TABLE event_matches ADD COLUMN youtube_url TEXT;
ALTER TABLE event_matches ADD COLUMN tiktok_url TEXT;
ALTER TABLE event_matches ADD COLUMN motm_team_id INTEGER REFERENCES event_teams(id) ON DELETE SET NULL;
ALTER TABLE event_matches ADD COLUMN motm_player_id INTEGER REFERENCES event_team_players(id) ON DELETE SET NULL;
ALTER TABLE event_matches ADD COLUMN motm_reason TEXT;

ALTER TABLE event_team_players ADD COLUMN is_commander INTEGER NOT NULL DEFAULT 0 CHECK (is_commander IN (0,1));

CREATE TABLE IF NOT EXISTS event_match_games (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL REFERENCES event_matches(id) ON DELETE CASCADE,
  game_number INTEGER NOT NULL CHECK (game_number BETWEEN 1 AND 5),
  map_name TEXT NOT NULL DEFAULT '',
  winner_team_id INTEGER REFERENCES event_teams(id) ON DELETE SET NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(match_id, game_number)
);

CREATE TABLE IF NOT EXISTS event_match_player_stats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL REFERENCES event_matches(id) ON DELETE CASCADE,
  game_number INTEGER NOT NULL CHECK (game_number BETWEEN 1 AND 5),
  team_id INTEGER NOT NULL REFERENCES event_teams(id) ON DELETE CASCADE,
  player_id INTEGER NOT NULL REFERENCES event_team_players(id) ON DELETE CASCADE,
  points INTEGER NOT NULL DEFAULT 0 CHECK (points >= 0),
  kills INTEGER NOT NULL DEFAULT 0 CHECK (kills >= 0),
  deaths INTEGER NOT NULL DEFAULT 0 CHECK (deaths >= 0),
  assists INTEGER NOT NULL DEFAULT 0 CHECK (assists >= 0),
  revives INTEGER NOT NULL DEFAULT 0 CHECK (revives >= 0),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(match_id, game_number, player_id)
);

CREATE INDEX IF NOT EXISTS idx_event_match_games_match ON event_match_games(match_id, game_number);
CREATE INDEX IF NOT EXISTS idx_event_match_player_stats_match ON event_match_player_stats(match_id, game_number);
CREATE INDEX IF NOT EXISTS idx_event_match_player_stats_team ON event_match_player_stats(match_id, team_id);
