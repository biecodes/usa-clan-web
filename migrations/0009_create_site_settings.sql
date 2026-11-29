-- Pengaturan situs (key/value), mis. status recruitment
CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO site_settings (key, value)
VALUES ('recruitment_status', 'CLOSED');
