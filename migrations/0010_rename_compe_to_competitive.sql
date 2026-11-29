-- Migration number: 0010 	 2026-11-29T17:52:01.985Z

PRAGMA foreign_keys = OFF;

CREATE TABLE member_categories_new (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_id INTEGER NOT NULL,
    category TEXT NOT NULL
        CHECK (category IN ('Management', 'Competitive', 'Casual', 'Detonation', 'Operations')),
    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE,
    UNIQUE (member_id, category)
);

INSERT INTO member_categories_new (id, member_id, category)
SELECT id, member_id, CASE WHEN category = 'Compe' THEN 'Competitive' ELSE category END
FROM member_categories;

DROP TABLE member_categories;
ALTER TABLE member_categories_new RENAME TO member_categories;

CREATE TABLE member_game_roles_new (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_id INTEGER NOT NULL,
    category TEXT NOT NULL
        CHECK (category IN ('Competitive', 'Casual')),
    role TEXT NOT NULL
        CHECK (role IN (
            'Assault',
            'Recon',
            'Medic / Support',
            'Engineer',
            'All Role'
        )),
    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE,
    UNIQUE (member_id, category, role)
);

INSERT INTO member_game_roles_new (id, member_id, category, role)
SELECT id, member_id, CASE WHEN category = 'Compe' THEN 'Competitive' ELSE category END, role
FROM member_game_roles;

DROP TABLE member_game_roles;
ALTER TABLE member_game_roles_new RENAME TO member_game_roles;

PRAGMA foreign_keys = ON;