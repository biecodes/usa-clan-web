
-- Jadwal pertandingan Clan USA
CREATE TABLE IF NOT EXISTS matches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    opponent TEXT NOT NULL,
    match_type TEXT NOT NULL DEFAULT 'Scrim',
    scheduled_at TEXT NOT NULL,
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'Upcoming'
        CHECK (status IN ('Upcoming', 'Completed', 'Cancelled')),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Hasil pertandingan
CREATE TABLE IF NOT EXISTS match_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    match_id INTEGER NOT NULL UNIQUE,
    our_score INTEGER NOT NULL DEFAULT 0,
    opponent_score INTEGER NOT NULL DEFAULT 0,
    result_notes TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (match_id) REFERENCES matches(id)
        ON DELETE CASCADE
);

-- Berita Clan USA
CREATE TABLE IF NOT EXISTS news (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    match_id INTEGER,
    category TEXT NOT NULL DEFAULT 'Announcement',
    title TEXT NOT NULL,
    excerpt TEXT,
    content TEXT NOT NULL,
    image_key TEXT,
    status TEXT NOT NULL DEFAULT 'Draft'
        CHECK (status IN ('Draft', 'Published', 'Archived')),
    published_at TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (match_id) REFERENCES matches(id)
        ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_matches_schedule
ON matches(scheduled_at);

CREATE INDEX IF NOT EXISTS idx_matches_status
ON matches(status);

CREATE INDEX IF NOT EXISTS idx_news_status
ON news(status, published_at);
