PRAGMA defer_foreign_keys=TRUE;
CREATE TABLE IF NOT EXISTS "d1_migrations"(
		id         INTEGER PRIMARY KEY AUTOINCREMENT,
		name       TEXT UNIQUE,
		applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(1,'0001_create_admin.sql','2026-11-21 12:59:56');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(2,'0002_create_admin_sessions.sql','2026-11-21 13:03:13');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(3,'0003_create_members.sql','2026-11-21 13:50:10');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(4,'0004_create_schedule_news.sql','2026-11-22 12:07:47');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(5,'0005_add_opponent_logo.sql','2026-11-22 12:07:48');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(6,'0006_create_creative_works.sql','2026-11-22 16:03:24');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(7,'0007_add_admin_role.sql','2026-11-22 17:42:54');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(8,'0008_add_match_results.sql','2026-11-23 15:51:14');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(9,'0009_create_site_settings.sql','2026-11-29 17:52:31');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(10,'0010_rename_compe_to_competitive.sql','2026-11-29 17:52:31');
CREATE TABLE admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
, role TEXT NOT NULL DEFAULT 'super_admin');
INSERT INTO "admins" ("id","username","password_hash","created_at","role") VALUES(2,'ADMINUSA','1444076bf05a1bf41934ccabf0b2664e:2e3925983577b6f5cc3af723c58c1aff9030ee5bdd69fd0391e540752b26cea7','2026-11-22 17:07:20','super_admin');
INSERT INTO "admins" ("id","username","password_hash","created_at","role") VALUES(3,'ADMIN_JANE','58087bb3c28b92d1ca01fc2510474ea1:1019c73e29239bdd828835da17a17eb1b7a9e9cab34fd96361b3b5aef9739955','2026-11-22 18:16:19','member_admin');
CREATE TABLE admin_sessions (
    id TEXT PRIMARY KEY,
    admin_id INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER DEFAULT (unixepoch()),
    FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('dcde465ea522ffcda2a92d7f516f6b538cb4e521273733c4aa4b7f7251ad2dec',2,1795972040,1795367240);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('4b8edb95ca8c9d4ede2f64101fda470717785952402e305ba8c54d08602c4116',2,1795972096,1795367296);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('a7c90a159fed4bbd92d97205ac9828af9d634da2ee30808684f934d88bfbb5d8',2,1795975403,1795370603);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('c3413c2908d56744233ce2a757762f17bfa2abfcb639991835c31b31104d1c62',3,1795976484,1795371684);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('6665d3226cf81f3a82e8e84b54c11a39067b0e65089058da995ec80605747f3b',3,1795976506,1795371706);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('334789ecd0de40c7f43a71946dca2e89b9be94e5c0d86a169ebfa24460e84226',3,1795976520,1795371720);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('47b4c1d698c7331bfe573f9b6872a926f8b621162fc24ba2791b539faad6b8c6',2,1795977186,1795372386);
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
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(8,'USA | WOWO','WOWO','4523532795073','Aktif','members/5a36c545-8e8a-467e-bc59-75d7fe58bc20.png','2026-11-24 12:07:21','2026-11-24 12:17:12');
CREATE TABLE member_management_roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_id INTEGER NOT NULL,
    role TEXT NOT NULL,
    FOREIGN KEY (member_id) REFERENCES members(id)
        ON DELETE CASCADE,
    UNIQUE (member_id, role)
);
INSERT INTO "member_management_roles" ("id","member_id","role") VALUES(2,2,'Admin Utama');
CREATE TABLE matches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    opponent TEXT NOT NULL,
    match_type TEXT NOT NULL DEFAULT 'Scrim',
    scheduled_at TEXT NOT NULL,
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'Upcoming'
        CHECK (status IN ('Upcoming', 'Completed', 'Cancelled')),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
, opponent_logo TEXT, usa_score INTEGER, opponent_score INTEGER, result TEXT);
INSERT INTO "matches" ("id","opponent","match_type","scheduled_at","notes","status","created_at","updated_at","opponent_logo","usa_score","opponent_score","result") VALUES(2,'DE Clan','Scrim Luar','2026-11-23T16:00:00.000Z','BO3','Completed','2026-11-23 15:58:38','2026-11-23 15:58:57','opponents/877806a7-5141-490c-b5a4-24ecc493fdd6.jpg',0,2,'LOSE');
CREATE TABLE match_results (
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
CREATE TABLE news (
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
INSERT INTO "news" ("id","match_id","category","title","excerpt","content","image_key","status","published_at","created_at","updated_at") VALUES(2,NULL,'Announcement','USA Squad Thumbnail Test','dsafas','asfasfs','news/524f1590-714b-49b9-976a-d19ff9ce01bd.png','Published','2026-11-22T15:20:27.922Z','2026-11-22 15:20:10','2026-11-22 15:20:27');
CREATE TABLE creative_works (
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
INSERT INTO "creative_works" ("id","category","title","description","cover_key","media_type","media_key","media_url","credits","status","sort_order","created_at","updated_at") VALUES('96d427c6-5720-489d-91fc-b3c16e930ce2','Mascot','maskot','asdasdas',NULL,'image','creative/images/23a09f75-8545-43af-a334-1aec3f0ecb98.png',NULL,'USA | JANE313','Published',1,'2026-11-22 17:10:39','2026-11-22 17:10:39');
CREATE TABLE site_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
INSERT INTO "site_settings" ("key","value","updated_at") VALUES('recruitment_status','CLOSED','2026-11-28 11:49:33');
CREATE TABLE IF NOT EXISTS "member_categories" (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_id INTEGER NOT NULL,
    category TEXT NOT NULL
        CHECK (category IN ('Management', 'Competitive', 'Casual', 'Detonation', 'Operations')),
    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE,
    UNIQUE (member_id, category)
);
INSERT INTO "member_categories" ("id","member_id","category") VALUES(3,2,'Management');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(4,2,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(7,8,'Detonation');
CREATE TABLE IF NOT EXISTS "member_game_roles" (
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
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(2,2,'Competitive','All Role');
DELETE FROM sqlite_sequence;
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('d1_migrations',10);
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('admins',3);
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('members',8);
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('member_management_roles',3);
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('news',2);
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('matches',2);
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('member_categories',7);
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('member_game_roles',2);
CREATE INDEX idx_admin_sessions_admin_id
ON admin_sessions(admin_id);
CREATE INDEX idx_members_uid
ON members(uid);
CREATE INDEX idx_members_name
ON members(full_name);
CREATE INDEX idx_members_status
ON members(status);
CREATE INDEX idx_matches_schedule
ON matches(scheduled_at);
CREATE INDEX idx_matches_status
ON matches(status);
CREATE INDEX idx_news_status
ON news(status, published_at);
CREATE INDEX idx_creative_works_status
ON creative_works(status);
CREATE INDEX idx_creative_works_category
ON creative_works(category);