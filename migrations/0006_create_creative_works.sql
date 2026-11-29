
CREATE TABLE IF NOT EXISTS creative_works (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    cover_key TEXT,
    media_type TEXT NOT NULL,
    media_key TEXT,
    media_url TEXT,
    credits TEXT,
    status TEXT NOT NULL DEFAULT 'Draft',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_creative_works_status
ON creative_works(status);

CREATE INDEX IF NOT EXISTS idx_creative_works_category
ON creative_works(category);
