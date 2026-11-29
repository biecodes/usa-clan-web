
-- Data utama anggota
CREATE TABLE IF NOT EXISTS members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    game_nick TEXT NOT NULL,
    full_name TEXT NOT NULL,
    uid TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'Aktif'
        CHECK (status IN ('Aktif', 'Tidak Aktif')),
    photo_url TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Kategori anggota
CREATE TABLE IF NOT EXISTS member_categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_id INTEGER NOT NULL,
    category TEXT NOT NULL
        CHECK (category IN ('Management', 'Compe', 'Casual')),
    FOREIGN KEY (member_id) REFERENCES members(id)
        ON DELETE CASCADE,
    UNIQUE (member_id, category)
);

-- Jabatan Management
CREATE TABLE IF NOT EXISTS member_management_roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_id INTEGER NOT NULL,
    role TEXT NOT NULL,
    FOREIGN KEY (member_id) REFERENCES members(id)
        ON DELETE CASCADE,
    UNIQUE (member_id, role)
);

-- Role in-game Compe dan Casual
CREATE TABLE IF NOT EXISTS member_game_roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_id INTEGER NOT NULL,
    category TEXT NOT NULL
        CHECK (category IN ('Compe', 'Casual')),
    role TEXT NOT NULL
        CHECK (role IN (
            'Assault',
            'Recon',
            'Medic / Support',
            'Engineer',
            'All Role'
        )),
    FOREIGN KEY (member_id) REFERENCES members(id)
        ON DELETE CASCADE,
    UNIQUE (member_id, category, role)
);

-- Index untuk pencarian
CREATE INDEX IF NOT EXISTS idx_members_uid
ON members(uid);

CREATE INDEX IF NOT EXISTS idx_members_name
ON members(full_name);

CREATE INDEX IF NOT EXISTS idx_members_status
ON members(status);

CREATE INDEX IF NOT EXISTS idx_member_categories_member
ON member_categories(member_id);
