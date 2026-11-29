PRAGMA defer_foreign_keys=TRUE;
CREATE TABLE IF NOT EXISTS "d1_migrations"(
		id         INTEGER PRIMARY KEY AUTOINCREMENT,
		name       TEXT UNIQUE,
		applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(1,'0001_create_admin.sql','2026-11-21 12:59:56');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(2,'0002_create_admin_sessions.sql','2026-11-21 13:03:13');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(3,'0003_create_members.sql','2026-11-21 13:50:10');
CREATE TABLE admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "admins" ("id","username","password_hash","created_at") VALUES(1,'ADMINUSA','93678ca9783523558a0936e397123459:04677d42d073b4b904dacfc7aced103743546eb26551d85be3dedd20776f109e','2026-11-21 13:37:15');
CREATE TABLE admin_sessions (
    id TEXT PRIMARY KEY,
    admin_id INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER DEFAULT (unixepoch()),
    FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('2451dd99722a35d2b9f4c2f1cef33c4b28c910d2c3f1a2871a7404671b6ca181',1,1795873035,1795268235);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('980a0331e45b77f27f80b48133b15335d5be14c6ac60a6cf306437bcb3152a50',1,1795881268,1795276468);
CREATE TABLE members (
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
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(2,'USA| JANE313','Usman Ali','09079898987','Aktif','members/547a3cf9-9b7e-4a87-a66e-b7e4546d289d.webp','2026-11-21 15:47:32','2026-11-21 15:47:32');
CREATE TABLE member_categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_id INTEGER NOT NULL,
    category TEXT NOT NULL
        CHECK (category IN ('Management', 'Compe', 'Casual')),
    FOREIGN KEY (member_id) REFERENCES members(id)
        ON DELETE CASCADE,
    UNIQUE (member_id, category)
);
INSERT INTO "member_categories" ("id","member_id","category") VALUES(3,2,'Management');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(4,2,'Compe');
CREATE TABLE member_management_roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_id INTEGER NOT NULL,
    role TEXT NOT NULL,
    FOREIGN KEY (member_id) REFERENCES members(id)
        ON DELETE CASCADE,
    UNIQUE (member_id, role)
);
INSERT INTO "member_management_roles" ("id","member_id","role") VALUES(2,2,'General Manager');
CREATE TABLE member_game_roles (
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
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(2,2,'Compe','All Role');
DELETE FROM sqlite_sequence;
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('d1_migrations',3);
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('admins',1);
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('members',2);
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('member_categories',4);
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('member_management_roles',2);
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('member_game_roles',2);
CREATE INDEX idx_admin_sessions_admin_id
ON admin_sessions(admin_id);
CREATE INDEX idx_members_uid
ON members(uid);
CREATE INDEX idx_members_name
ON members(full_name);
CREATE INDEX idx_members_status
ON members(status);
CREATE INDEX idx_member_categories_member
ON member_categories(member_id);