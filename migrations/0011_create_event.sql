-- Migrasi: USA Road to Glory
-- Membuat tabel pengaturan event, tim, pemain, slot grup, pertandingan, indeks, dan pemicu.

-- Pengaturan event (hanya satu baris)
CREATE TABLE IF NOT EXISTS event_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  title TEXT NOT NULL DEFAULT 'USA Road to Glory',
  youtube_url TEXT,
  tiktok_url TEXT,
  draw_locked INTEGER NOT NULL DEFAULT 0 CHECK (draw_locked IN (0,1)),
  published INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0,1)),
  format_config TEXT NOT NULL DEFAULT '{"groups":["A","B","C","D","E","F","G","H"],"teams_per_group":4,"win_points":3,"draw_points":1,"loss_points":0,"advance_per_group":2,"r16_pairs":["A1-B2","C1-D2","E1-F2","G1-H2","B1-A2","D1-C2","F1-E2","H1-G2"]}',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO event_settings (id) VALUES (1);

-- Tim yang mengikuti event
CREATE TABLE IF NOT EXISTS event_teams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  logo_key TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS event_team_players (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  team_id INTEGER NOT NULL REFERENCES event_teams(id) ON DELETE CASCADE,
  player_type TEXT NOT NULL CHECK (player_type IN ('main','substitute')),
  slot INTEGER NOT NULL,
  nickname TEXT NOT NULL CHECK(length(TRIM(nickname)) BETWEEN 1 AND 40),
  role TEXT NOT NULL CHECK(length(TRIM(role)) BETWEEN 1 AND 40),
  CHECK ((player_type='main' AND slot BETWEEN 1 AND 20) OR (player_type='substitute' AND slot BETWEEN 1 AND 5)),
  UNIQUE(team_id, player_type, slot)
);

-- Penempatan tim ke dalam grup dan slot
CREATE TABLE IF NOT EXISTS event_group_slots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_code TEXT NOT NULL CHECK (group_code IN ('A','B','C','D','E','F','G','H')),
  slot INTEGER NOT NULL CHECK (slot BETWEEN 1 AND 4),
  team_id INTEGER NOT NULL UNIQUE REFERENCES event_teams(id) ON DELETE CASCADE,
  manual_rank INTEGER CHECK (manual_rank BETWEEN 1 AND 4),
  UNIQUE(group_code, slot),
  UNIQUE(group_code, manual_rank)
);

-- Jadwal dan hasil pertandingan
CREATE TABLE IF NOT EXISTS event_matches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  stage TEXT NOT NULL CHECK (stage IN ('group','round_of_16','quarterfinal','semifinal','final')),
  group_key TEXT NOT NULL DEFAULT '',
  group_code TEXT CHECK (group_code IS NULL OR group_code IN ('A','B','C','D','E','F','G','H')),
  sort_order INTEGER NOT NULL,
  round_number INTEGER,
  team1_slot TEXT,
  team2_slot TEXT,
  team1_id INTEGER REFERENCES event_teams(id) ON DELETE SET NULL,
  team2_id INTEGER REFERENCES event_teams(id) ON DELETE SET NULL,
  source1_match_id INTEGER REFERENCES event_matches(id) ON DELETE SET NULL,
  source2_match_id INTEGER REFERENCES event_matches(id) ON DELETE SET NULL,
  scheduled_at TEXT,
  status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started','ongoing','finished')),
  team1_score INTEGER CHECK (team1_score IS NULL OR team1_score >= 0),
  team2_score INTEGER CHECK (team2_score IS NULL OR team2_score >= 0),
  winner_team_id INTEGER REFERENCES event_teams(id) ON DELETE SET NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(stage, group_key, sort_order)
);

-- 48 pertandingan grup: enam pertandingan per grup A-H
INSERT INTO event_matches (stage, group_key, group_code, sort_order, round_number, team1_slot, team2_slot)
VALUES
  ('group','A','A',1,1,'A1','A4'),
  ('group','A','A',2,1,'A2','A3'),
  ('group','A','A',3,2,'A1','A3'),
  ('group','A','A',4,2,'A4','A2'),
  ('group','A','A',5,3,'A1','A2'),
  ('group','A','A',6,3,'A3','A4'),
  ('group','B','B',1,1,'B1','B4'),
  ('group','B','B',2,1,'B2','B3'),
  ('group','B','B',3,2,'B1','B3'),
  ('group','B','B',4,2,'B4','B2'),
  ('group','B','B',5,3,'B1','B2'),
  ('group','B','B',6,3,'B3','B4'),
  ('group','C','C',1,1,'C1','C4'),
  ('group','C','C',2,1,'C2','C3'),
  ('group','C','C',3,2,'C1','C3'),
  ('group','C','C',4,2,'C4','C2'),
  ('group','C','C',5,3,'C1','C2'),
  ('group','C','C',6,3,'C3','C4'),
  ('group','D','D',1,1,'D1','D4'),
  ('group','D','D',2,1,'D2','D3'),
  ('group','D','D',3,2,'D1','D3'),
  ('group','D','D',4,2,'D4','D2'),
  ('group','D','D',5,3,'D1','D2'),
  ('group','D','D',6,3,'D3','D4'),
  ('group','E','E',1,1,'E1','E4'),
  ('group','E','E',2,1,'E2','E3'),
  ('group','E','E',3,2,'E1','E3'),
  ('group','E','E',4,2,'E4','E2'),
  ('group','E','E',5,3,'E1','E2'),
  ('group','E','E',6,3,'E3','E4'),
  ('group','F','F',1,1,'F1','F4'),
  ('group','F','F',2,1,'F2','F3'),
  ('group','F','F',3,2,'F1','F3'),
  ('group','F','F',4,2,'F4','F2'),
  ('group','F','F',5,3,'F1','F2'),
  ('group','F','F',6,3,'F3','F4'),
  ('group','G','G',1,1,'G1','G4'),
  ('group','G','G',2,1,'G2','G3'),
  ('group','G','G',3,2,'G1','G3'),
  ('group','G','G',4,2,'G4','G2'),
  ('group','G','G',5,3,'G1','G2'),
  ('group','G','G',6,3,'G3','G4'),
  ('group','H','H',1,1,'H1','H4'),
  ('group','H','H',2,1,'H2','H3'),
  ('group','H','H',3,2,'H1','H3'),
  ('group','H','H',4,2,'H4','H2'),
  ('group','H','H',5,3,'H1','H2'),
  ('group','H','H',6,3,'H3','H4');

-- 8 pertandingan babak 16 besar
INSERT INTO event_matches (stage, group_key, sort_order, team1_slot, team2_slot)
VALUES
  ('round_of_16','',1,'A1','B2'),
  ('round_of_16','',2,'C1','D2'),
  ('round_of_16','',3,'E1','F2'),
  ('round_of_16','',4,'G1','H2'),
  ('round_of_16','',5,'B1','A2'),
  ('round_of_16','',6,'D1','C2'),
  ('round_of_16','',7,'F1','E2'),
  ('round_of_16','',8,'H1','G2');

-- 4 pertandingan perempat final
INSERT INTO event_matches (stage, group_key, sort_order, source1_match_id, source2_match_id)
VALUES
  ('quarterfinal','',1,
    (SELECT id FROM event_matches WHERE stage='round_of_16' AND sort_order=1),
    (SELECT id FROM event_matches WHERE stage='round_of_16' AND sort_order=2)),
  ('quarterfinal','',2,
    (SELECT id FROM event_matches WHERE stage='round_of_16' AND sort_order=3),
    (SELECT id FROM event_matches WHERE stage='round_of_16' AND sort_order=4)),
  ('quarterfinal','',3,
    (SELECT id FROM event_matches WHERE stage='round_of_16' AND sort_order=5),
    (SELECT id FROM event_matches WHERE stage='round_of_16' AND sort_order=6)),
  ('quarterfinal','',4,
    (SELECT id FROM event_matches WHERE stage='round_of_16' AND sort_order=7),
    (SELECT id FROM event_matches WHERE stage='round_of_16' AND sort_order=8));

-- 2 pertandingan semi final
INSERT INTO event_matches (stage, group_key, sort_order, source1_match_id, source2_match_id)
VALUES
  ('semifinal','',1,
    (SELECT id FROM event_matches WHERE stage='quarterfinal' AND sort_order=1),
    (SELECT id FROM event_matches WHERE stage='quarterfinal' AND sort_order=2)),
  ('semifinal','',2,
    (SELECT id FROM event_matches WHERE stage='quarterfinal' AND sort_order=3),
    (SELECT id FROM event_matches WHERE stage='quarterfinal' AND sort_order=4));

-- 1 pertandingan final
INSERT INTO event_matches (stage, group_key, sort_order, source1_match_id, source2_match_id)
VALUES
  ('final','',1,
    (SELECT id FROM event_matches WHERE stage='semifinal' AND sort_order=1),
    (SELECT id FROM event_matches WHERE stage='semifinal' AND sort_order=2));

-- Indeks untuk mempercepat pencarian
CREATE INDEX IF NOT EXISTS idx_event_slots_group ON event_group_slots(group_code, slot);
CREATE INDEX IF NOT EXISTS idx_event_players_team ON event_team_players(team_id, player_type, slot);
CREATE INDEX IF NOT EXISTS idx_event_matches_stage ON event_matches(stage, group_key, sort_order);
CREATE INDEX IF NOT EXISTS idx_event_matches_schedule ON event_matches(scheduled_at);

-- Pemicu: pertandingan knockout tidak boleh imbang
CREATE TRIGGER IF NOT EXISTS trg_event_matches_knockout_no_draw_insert
BEFORE INSERT ON event_matches
FOR EACH ROW
WHEN NEW.stage <> 'group'
  AND NEW.team1_score IS NOT NULL
  AND NEW.team2_score IS NOT NULL
  AND NEW.team1_score = NEW.team2_score
BEGIN
  SELECT RAISE(ABORT, 'Pertandingan knockout tidak boleh imbang');
END;

CREATE TRIGGER IF NOT EXISTS trg_event_matches_knockout_no_draw_update
BEFORE UPDATE OF team1_score, team2_score ON event_matches
FOR EACH ROW
WHEN NEW.stage <> 'group'
  AND NEW.team1_score IS NOT NULL
  AND NEW.team2_score IS NOT NULL
  AND NEW.team1_score = NEW.team2_score
BEGIN
  SELECT RAISE(ABORT, 'Pertandingan knockout tidak boleh imbang');
END;
