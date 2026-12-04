PRAGMA defer_foreign_keys=TRUE;
CREATE TABLE IF NOT EXISTS "d1_migrations"(
		id         INTEGER PRIMARY KEY AUTOINCREMENT,
		name       TEXT UNIQUE,
		applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(1,'0001_create_admin.sql','2026-11-22 08:04:12');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(2,'0002_create_admin_sessions.sql','2026-11-22 08:04:13');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(3,'0003_create_members.sql','2026-11-22 08:04:13');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(4,'0004_create_schedule_news.sql','2026-11-22 10:04:38');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(5,'0005_add_opponent_logo.sql','2026-11-22 10:42:58');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(6,'0006_create_creative_works.sql','2026-11-22 17:33:09');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(7,'0007_add_admin_role.sql','2026-11-22 17:43:15');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(8,'0008_add_match_results.sql','2026-11-23 16:00:14');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(9,'0009_create_site_settings.sql','2026-11-29 15:43:04');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(10,'0010_rename_compe_to_competitive.sql','2026-11-29 17:52:25');
CREATE TABLE admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
, role TEXT NOT NULL DEFAULT 'super_admin');
INSERT INTO "admins" ("id","username","password_hash","created_at","role") VALUES(1,'ADMINUSA','ecdca599c1c1bf0c84bff91beb7b751d:7b1e804a8bd0c76127cfafa0f6c2772603ca27f0503b4ef41eed925bb6b88ed4','2026-11-22 09:02:45','super_admin');
INSERT INTO "admins" ("id","username","password_hash","created_at","role") VALUES(2,'ADMIN_JANE','de4993e41512617cad031829aed2e672:c44d3ec60ae204188bfa7c1acbe3d06c4624ab2baf5d6114d593409da5c154b3','2026-11-22 18:37:56','member_admin');
CREATE TABLE admin_sessions (
    id TEXT PRIMARY KEY,
    admin_id INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER DEFAULT (unixepoch()),
    FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('2cadffca21baa91dd561f7cbc3461195ca1b6500680eb28dcb4e0350bc9d6332',1,1795942965,1795338165);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('d61346a761edb12ac9885f04e33fdee89e54a70237ef50185e8b52ea3604e9d0',1,1795943115,1795338315);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('4fc2b308141e252de317e353e93c810b51b9880c1605cdda53e517f4d93e1152',1,1795947100,1795342300);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('3fbca0df616ecf6442e394608ee1c37b9244536bb91c008cd1fc3316f71a48d1',1,1795971572,1795366772);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('9a575b2ba42c99140a9bf40319d29cc63fa41e993c4a4e73999b6399adbec797',2,1795977495,1795372695);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('3292ce8852337474010930dc0643ea60c4df72d726b35b176db1d81a34954073',2,1795977593,1795372793);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('99fa9ed4f68ace451e0cb4522894b85c1efa805753071add0baff57471950d6c',1,1795978093,1795373293);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('a5cb25ce0566fe0ce609b3a9ad0108024f00ad856075e10b57f429f3d6c020b3',1,1796012597,1795407797);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('c2b47d71bf39806dfaab7cd32346856ca8130fd2b1cad4afcd8797773ebed335',1,1796050656,1795445856);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('0ab265ee3bc216ffb788dcbb6d1c38ad03c835b666ef67e726c9268e5fb55f38',1,1796053240,1795448440);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('e7d6c553045ba2fea310a6f12c827d605d6c7bc97f9237471ead059fac3a3149',1,1796084496,1795479696);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('c4f284a0d76614dee0a9bb3addc67da9b530982827fa9b8b17024620527d615e',1,1796127618,1795522818);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('38212dcfe47c88f986c3bfeadc8fa00c6391171fb71707d56f6480a16e9f824d',2,1796509161,1795904361);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('5747e058db8625f87399ff37d8abb53ceba6dc4035fc90a8f172de5845ba740b',1,1796584470,1795979670);
INSERT INTO "admin_sessions" ("id","admin_id","expires_at","created_at") VALUES('3d87eef1d14e751d8b4f20eb8e7a403bc95b68381aa37ce2bbb4348e6abd8bf0',1,1796631410,1796026610);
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
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(5,'USA | dheeeee','Dede','183875266882031429605','Aktif','members/71342fa4-d9c1-45ed-81b3-8038769f56b9.jpg','2026-11-23 14:56:53','2026-11-24 10:16:54');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(7,'USA | JANEE','Usman Ali','185874946676804024948','Aktif','members/7ba0411f-fbbb-42c1-9de2-86aeb7fcfed4.png','2026-11-23 14:58:45','2026-11-29 17:21:07');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(8,'USA | WazmyyyB3','Wahyo Jadmoko','36896200719102891448','Aktif','members/7fea3a71-14a2-4156-af95-7514cf75da46.jpg','2026-11-23 15:03:21','2026-11-29 19:10:14');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(9,'USA | Muru','Ian','63830000237201935446','Aktif','members/823cda30-2500-420f-81e7-683b8a2a82c6.png','2026-11-23 15:07:22','2026-11-29 18:45:10');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(10,'USA | Oliin','Oliin','81513291997052544404','Aktif','members/fcc9c841-d9df-4694-ae8d-48c968017590.jpg','2026-11-23 15:09:44','2026-11-23 15:09:44');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(11,'USA | MEDICONLY','Adam','72541164704815160553','Aktif','members/f4b87158-d9ff-42d4-853e-ff10f5384c7f.png','2026-11-23 15:51:33','2026-11-29 19:10:29');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(12,'USA | DONIOG','Dhoni','188837567531108424203','Aktif','members/3f6496a8-e165-4a1e-a1a6-108babd4aec3.png','2026-11-23 15:52:44','2026-11-29 19:10:45');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(13,'USA | BENK','Alvero','187776164021669729106','Aktif','members/139ca8b5-c527-4e88-a6e2-1de0d6cf56b4.png','2026-11-23 16:00:37','2026-11-29 19:10:59');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(14,'USA | EL','Prima','54573256077961194967','Aktif','members/fe1e235c-5847-45d5-934a-55daf0d31431.png','2026-11-23 16:08:14','2026-11-23 16:10:29');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(15,'USA | Giyu','Ramdan','182275907861243236194','Aktif','members/757d9aba-356e-47d1-a91c-a7fa1dcf0ed5.png','2026-11-23 16:09:37','2026-11-23 16:41:24');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(16,'USA | OWLIAA','Aulia','81513308500107168809','Aktif','members/6a357c26-ba2c-41bd-a375-26d35950b193.png','2026-11-23 16:17:15','2026-11-24 10:16:39');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(17,'USA | MIKAAXZ','Nazriel','187934799477305877080','Aktif','members/c57b37f1-1d17-4346-b56a-2646373090be.png','2026-11-23 16:46:42','2026-11-23 16:46:42');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(18,'USA | RAYBAND','AHMAD BANDAWASA','183966673010021226467','Aktif','members/8619a424-9995-4253-8446-47c7ec2bbea1.png','2026-11-23 19:11:25','2026-11-24 13:58:43');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(19,'USA | Spectre','Rhenka','81513249181392183345','Aktif','members/1e265ad6-813a-400c-bc95-8e7bfc7e10b0.png','2026-11-23 19:16:54','2026-11-23 19:16:54');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(20,'USA | All','Radit','81513412019394401893','Aktif','members/c63fc2fb-b4a4-4d72-a75f-8833efc2697d.png','2026-11-23 19:21:00','2026-11-24 10:16:15');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(21,'USA | KAZUMI','Rizki Nugraha','182009386714575300371','Aktif','members/14d65400-3432-42e3-abc0-14180eaffcd7.png','2026-11-23 19:33:05','2026-11-23 19:33:05');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(22,'USA | RERE','Regina','81513502712665817151','Aktif','members/1d199b18-2f62-4cdc-a661-413a03a3af85.png','2026-11-23 19:39:25','2026-11-23 19:39:25');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(23,'USA | JEK','Zarky','81513499213458000139','Aktif','members/f4addef7-2252-40ac-b8db-70478264bca7.png','2026-11-23 19:50:44','2026-11-24 13:36:32');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(24,'USA | CILOR','Rifkuy','186681437320362452517','Aktif','members/689e7b11-71c4-41e8-b8a4-f2d20cb403af.png','2026-11-24 04:50:53','2026-11-29 18:44:34');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(25,'USA | Wurri','Wurri','81513502990551280185','Aktif','members/f776dc3d-88a4-459f-a0bd-5129b3fd63c1.png','2026-11-24 07:49:29','2026-11-24 07:49:29');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(26,'USA | RexxaLA2s','Rafi','187430928131059262381','Aktif','members/f262717b-a6ec-442f-b5f0-a14d95940d6c.png','2026-11-24 07:51:44','2026-11-24 07:51:44');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(28,'USA | SIAROBERT','Antares','81513446691679500539','Aktif','members/7ac158a2-1c24-403a-b6dd-8c1b525e4587.png','2026-11-24 08:33:37','2026-11-24 08:41:23');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(29,'USA | WARLORD','Andri','36411824159497065286','Aktif','members/cc057608-be37-4a5f-9d3e-97fcf4dc90be.png','2026-11-24 08:35:57','2026-11-29 17:49:44');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(30,'USA | HOVERT313','Reza Aditya Putra','81513321034506018390','Aktif','members/ecd9764c-f1fd-4fde-acee-b68349921214.jpg','2026-11-24 09:49:35','2026-11-24 09:49:35');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(31,'USA | BALELOL','Ikbal','182135457816531402785','Aktif','members/ad65a855-a0a9-47b3-a966-20d913fd23dd.png','2026-11-24 09:53:19','2026-11-24 09:53:19');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(32,'USA | JeezyKW','Zee','7218840542745520549','Aktif','members/32cf4b1e-c97c-40dc-9910-401dad13fa4e.png','2026-11-24 10:06:06','2026-11-24 10:06:06');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(33,'USA | KDM','Jibril','81513393597822667019','Aktif','members/b3a4ded2-b416-441d-97a0-ac975c107b54.png','2026-11-24 10:14:25','2026-11-24 10:14:25');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(34,'USA | TUYUL','Khoirul Anam','81513258141707133557','Aktif','members/a643e676-56bf-4f73-9573-4ad8c458a785.jpg','2026-11-24 10:29:42','2026-11-24 10:29:42');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(35,'USA | 辛迪Dhyy','Sindy','81513372409470417456','Aktif','members/993b19d6-2ee3-4ade-a497-9749bf34e2cd.jpg','2026-11-24 13:27:12','2026-11-24 13:27:12');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(36,'USA | Exza','Reza','81513427836868630876','Aktif','members/c5b2b8da-0b99-47ef-bc0b-91a54dfb0e8b.png','2026-11-24 13:40:50','2026-11-24 13:46:12');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(37,'USA | KETLINN','Romeo','81513274152820633828','Aktif','members/a10e5b61-2580-4804-a17d-0d76c000c7d1.png','2026-11-24 13:46:07','2026-11-24 13:46:07');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(38,'USA | A7X','Farizi','183381408997007638160','Aktif','members/e6f710bd-b2ec-486a-81d9-4d54456920b5.png','2026-11-24 13:47:48','2026-11-24 13:47:48');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(39,'USA | R4ER1D','rafid','81513287710912469603','Aktif','members/dedb9693-3c1d-4694-9f7e-0c92a041caba.png','2026-11-24 13:55:00','2026-11-24 13:55:16');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(40,'USA | CrouZA','Budi Suteja','18711241907995085724','Aktif','members/2b607d22-a78b-4e51-9256-707e108ab0e2.jpg','2026-11-24 14:23:25','2026-11-29 18:40:40');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(41,'USA | Bee','Dendi','188781449650818269729','Aktif','members/db07aca4-3e12-4606-b6f7-e14903f94ab9.png','2026-11-24 18:05:29','2026-11-24 18:05:29');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(42,'USA | BORAXS','Snow','72355086255621105','Aktif','members/afa7fcda-8700-4c95-8aa8-c6024b43fb16.png','2026-11-24 18:09:44','2026-11-24 18:19:56');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(43,'USA | HIHU','Rasya','81513446999658575580','Aktif','members/f265cafd-1483-43c4-ac1c-fb1a720073ba.png','2026-11-24 18:11:55','2026-11-24 18:11:55');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(44,'USA | YEAGER','Iksan','81513436797026308758','Aktif','members/06478fe6-bec8-415d-9e84-63a685c3f4a8.jpg','2026-11-24 18:13:54','2026-11-27 11:33:48');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(45,'USA | Leo•san','leo','189524427581086306558','Aktif','members/9125af02-8059-4210-9302-f7631ac5846b.png','2026-11-24 18:15:29','2026-11-24 18:15:29');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(46,'USA | Dexterxio','Billy','186766826705246220475','Aktif','members/d1c26509-abbd-4cb0-aa21-1e0d31ab1b5e.webp','2026-11-25 02:41:00','2026-11-25 03:00:59');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(47,'USA | AJUN','Ari Miftahul Hadi','81513506170295225033','Aktif','members/29707ffe-9c9b-468b-8494-59e8b958fe24.webp','2026-11-26 01:52:33','2026-11-26 01:52:33');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(48,'USA | CORLEON','Aliandi','36752913875570125381','Aktif','members/eb2dcd20-5020-4c8d-bfac-a583ef01e276.png','2026-11-26 07:22:41','2026-11-26 07:22:41');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(49,'USA | ICHA','ica','81513394671502028988','Aktif','members/8eb17bc9-59c0-4baf-9f9e-801788be6d05.png','2026-11-26 07:25:08','2026-11-26 07:25:08');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(50,'USA | KIBOY','Kiboy','54219185992819101604','Aktif','members/041e812f-8d37-4a3a-bcf4-bb4fde6ed635.png','2026-11-26 07:27:16','2026-11-26 07:27:16');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(51,'USA | GoN§WB','Agus','185398532731427276562','Aktif','members/d2bcd6cf-738e-48e7-a083-c912c9020746.png','2026-11-26 07:31:12','2026-11-26 07:31:12');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(52,'USA | V4ANN','Rafli','81513471726449135484','Aktif','members/66f8e3c7-29f2-499c-b63e-bf4c6adbcd40.jpg','2026-11-26 10:45:12','2026-11-26 10:46:30');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(53,'USA | Moshimosh','Novan','81513367061707849605','Aktif','members/7eb7c1f5-47de-4538-b15c-6b334291852d.jpg','2026-11-26 11:10:25','2026-11-26 11:46:03');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(54,'USA | ENJOYKUY','Adit','184423202972516072356','Aktif','members/e607cda2-4582-41dd-bfca-97e62da81f89.jpg','2026-11-26 11:18:29','2026-11-26 11:23:40');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(55,'USA | PO''RSJ','Rafi Habibie','189466896608674248229','Aktif','members/744aac8f-c11e-4580-9a2a-031aa0de2fd3.jpg','2026-11-26 11:36:18','2026-11-26 11:36:18');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(56,'USA | MARCHO','Fahri','186486643453495955573','Aktif','members/7951afda-2215-4bb7-9453-1d98a7e5d610.jpg','2026-11-26 11:39:29','2026-11-26 11:39:29');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(57,'USA | Snail','Dhimas','90291510416511283676','Aktif','members/5e78ad30-e822-49be-982a-186e987102d0.jpg','2026-11-26 12:22:08','2026-11-26 12:22:08');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(58,'USA | PANDA4U','Naufal Aryafata Asadrian','72431813267987048237','Aktif','members/e9499b9b-a8d3-4670-830d-c1e6e495ece0.jpg','2026-11-26 15:52:39','2026-11-29 19:12:04');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(59,'USA | Zara','Zara','186753456886794085117','Aktif','members/3143fa64-99f1-4e38-80e8-62f4d6ca69a1.png','2026-11-26 17:18:58','2026-11-26 17:18:58');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(60,'USA | xJULEE','Daniel','81543089431234417237','Aktif','members/6dfdc07a-3e86-403c-a129-a888f868855a.png','2026-11-27 11:18:31','2026-11-28 00:07:06');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(61,'USA | SEGOTIWOL','Hasby Abdillah','184676862071459797693','Aktif','members/b48a9aa7-8d52-4503-a9e2-f2c9f0048bf3.jpg','2026-11-27 11:47:39','2026-11-27 11:47:39');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(62,'USA | JUNCERIT','Jujun','90834854390534355758','Aktif','members/dd2212a6-f34f-4671-8eb7-b6dc6aa8ed1d.webp','2026-11-28 02:53:58','2026-11-28 02:53:58');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(63,'USA | DETRI','SOFYAN','188297694351042026890','Aktif','members/6ed791a5-1fe1-4c4d-831d-829501f9d840.webp','2026-11-28 02:57:05','2026-11-28 02:57:05');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(64,'USA | COBRAA','Asep','81513281124036218124','Aktif','members/4f15f9aa-2ae6-414d-a3e2-1f93b105a287.jpg','2026-11-28 04:33:19','2026-11-28 04:33:19');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(65,'USA | INEXHEHE','Deny','18870427631641840357','Aktif','members/5984e477-49b1-481b-8122-cdb26a9041e6.webp','2026-11-28 04:43:32','2026-11-28 04:43:32');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(66,'USA | LOHN1DRSJ','Dapid','186795446610103383069','Aktif','members/a60efb82-9d00-48d6-a859-2f3ba1382385.webp','2026-11-28 04:45:44','2026-11-28 04:45:44');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(67,'USA丨Izz伟大的','Faiz','188020429092117058724','Aktif','members/0cb384e5-b29b-4936-98ca-d26f79a4caed.png','2026-11-28 05:41:25','2026-11-28 05:41:25');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(68,'USA | BLUBSGCR','ELVAN','81513330945274629215','Aktif','members/03545e7c-bd28-4c81-a004-93eda8e1c43b.png','2026-11-28 06:22:32','2026-11-28 06:22:32');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(69,'USA | XSENA','SENA','54594148066508875081','Aktif','members/16717d32-13fc-4d2c-b634-ce8b0a3e6619.png','2026-11-28 22:20:49','2026-11-28 22:20:49');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(70,'USA | JAPRA','Japra','63772618490534708507','Aktif','members/31401f32-8361-4fa0-aa6a-272b86446b6e.png','2026-11-28 22:22:39','2026-11-29 19:12:26');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(71,'USA | KyyAOS','Iky','81513323451568213606','Aktif','members/baa20d90-d95c-4837-93ab-a835e98b96aa.png','2026-11-28 22:30:25','2026-11-28 22:30:25');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(72,'USA | Asuna','asun','45244564987513647952','Aktif','members/0263a87e-2bb6-4626-b771-956997b173fa.png','2026-11-28 22:34:48','2026-11-28 22:34:48');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(75,'USA | UWATERE','Jumanzi','81513462935669329508','Aktif','members/03b7e5f5-1f28-4547-a4d3-bff638e771a1.webp','2026-11-29 17:05:44','2026-11-29 17:05:44');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(76,'USA | SlexVyuss','Muhammad Nurabimansyah','81513284688091973096','Aktif','members/d4b54de4-d2be-46b6-9d6f-2eb8c07ff4c9.webp','2026-11-29 17:08:54','2026-11-29 17:08:54');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(77,'USA 丨 RexyTTK','Albert Wijaya Utama Nick','36984896543675381405','Aktif','members/ba1bf406-7a12-4218-98ca-3294c1946f2b.png','2026-11-30 01:10:12','2026-11-30 04:32:10');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(78,'USA | POEL99','Muhammad Dika','188669162182404533077','Aktif','members/977b7781-eee2-4517-97d5-128541e4fa5e.png','2026-11-30 01:31:03','2026-11-30 01:31:03');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(79,'USA  |  RYZEEL','Muhammad Chairil Rafqi Alfarezel','90717054457445722040','Aktif','members/40b81257-4316-4327-8949-2dd53e4c028d.png','2026-11-30 04:27:55','2026-11-30 09:11:18');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(80,'USA | YAAUMRII','Umri','4596471600455394852','Aktif','members/52d3d78d-b4b5-4e33-a76d-5652e8ae3f78.png','2026-11-30 04:31:57','2026-11-30 09:10:44');
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(81,'USA | RUSXKY','Rudy Candra','81513384496733783215','Aktif','members/076c0049-027e-436d-aa0e-afa3ea6c7000.png','2026-11-30 09:09:56','2026-11-30 09:09:56');
CREATE TABLE member_management_roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_id INTEGER NOT NULL,
    role TEXT NOT NULL,
    FOREIGN KEY (member_id) REFERENCES members(id)
        ON DELETE CASCADE,
    UNIQUE (member_id, role)
);
INSERT INTO "member_management_roles" ("id","member_id","role") VALUES(13,33,'Founder');
INSERT INTO "member_management_roles" ("id","member_id","role") VALUES(14,20,'Casual Division Manager');
INSERT INTO "member_management_roles" ("id","member_id","role") VALUES(15,16,'Secretary');
INSERT INTO "member_management_roles" ("id","member_id","role") VALUES(16,5,'Business & Finance Manager');
INSERT INTO "member_management_roles" ("id","member_id","role") VALUES(18,36,'Server Operations Manager');
INSERT INTO "member_management_roles" ("id","member_id","role") VALUES(23,75,'Co-Founder');
INSERT INTO "member_management_roles" ("id","member_id","role") VALUES(25,76,'Casual Division Manager');
INSERT INTO "member_management_roles" ("id","member_id","role") VALUES(28,7,'General Manager');
INSERT INTO "member_management_roles" ("id","member_id","role") VALUES(29,29,'Co-Founder');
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
INSERT INTO "matches" ("id","opponent","match_type","scheduled_at","notes","status","created_at","updated_at","opponent_logo","usa_score","opponent_score","result") VALUES(2,'DE Clan','Scrim Luar','2026-11-23T16:00:00.000Z','BO3','Completed','2026-11-23 15:36:03','2026-11-23 16:01:00','opponents/9adcaefb-bd99-47bf-80de-1a5781cdf2e7.jpg',0,2,'LOSE');
INSERT INTO "matches" ("id","opponent","match_type","scheduled_at","notes","status","created_at","updated_at","opponent_logo","usa_score","opponent_score","result") VALUES(3,'MAVERICK ESPORT','Scrim Luar','2026-11-29T13:30:00.000Z','2 Match - Trench Lines','Completed','2026-11-24 07:15:47','2026-11-29 16:19:31','opponents/abac41d7-d298-46f6-90c4-9df89894df0e.jpg',1,1,'DRAW');
INSERT INTO "matches" ("id","opponent","match_type","scheduled_at","notes","status","created_at","updated_at","opponent_logo","usa_score","opponent_score","result") VALUES(4,'INFX','Scrim Luar','2026-11-26T13:30:00.000Z','BO 3 - Ascension - Final Map Fault','Completed','2026-11-24 13:01:52','2026-11-26 15:34:28','opponents/b7a516ac-b73d-408b-958c-4d0db40ffe6e.jpg',1,1,'DRAW');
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
INSERT INTO "news" ("id","match_id","category","title","excerpt","content","image_key","status","published_at","created_at","updated_at") VALUES(2,2,'Match Result','USA belum berhasil mengamankan kemenangan melawan DE Clan. Meski begitu, perjuangan tim patut diapresiasi dan jadi jadi  bahan evalualuasi.',NULL,replace('USA Squad harus mengakui keunggulan DE Clan dalam pertandingan yang digelar pada 23 November 2026 dengan skor [0 - 2].\n\nHasil ini memang belum sesuai harapan. Tapi seluruh anggota tim sudah memberikan yang terbaik di lapangan. Ada momen-momen bagus yang menunjukkan potensi besar kami, [sebutkan satu momen atau pemain yang menonjol, misalnya clutch round atau eksekusi strategi yang rapi].\n\nDi esports, kekalahan bukan akhir cerita. Setiap pertandingan adalah pelajaran. Dari laga ini kami mendapat banyak catatan berharga soal komunikasi, rotasi, dan pengambilan keputusan di momen krusial. Semua itu akan kami bawa ke sesi latihan berikutnya.\n\nSelamat kepada DE Clan atas kemenangannya. Permainan yang bagus dan sportif. Terima kasih juga kepada seluruh komunitas yang tetap mendukung USA Squad, menang maupun kalah.\n\nUntuk para pemain: kepala tegak, kita belum selesai. Kekalahan hari ini jadi alasan untuk kembali lebih kuat.\n\nUnited in Competition, Stronger in Community.','\n',char(10)),'news/27469bb7-2e27-4fd9-a7b6-79089140062c.jpg','Published','2026-11-23T16:51:38.915Z','2026-11-23 16:51:26','2026-11-29 18:13:45');
INSERT INTO "news" ("id","match_id","category","title","excerpt","content","image_key","status","published_at","created_at","updated_at") VALUES(3,3,'Match Result','USA SQUAD TUNJUKKAN PERKEMBANGAN, BERHASIL TAHAN IMBANG MAVERICK ESPORT',NULL,replace('USA Squad kembali menunjukkan perkembangan positif dalam pertandingan scrim melawan Maverick Esport. Pertandingan kali ini berakhir dengan hasil imbang (DRAW), menjadi sebuah pencapaian yang menunjukkan adanya peningkatan performa dibandingkan pertandingan sebelumnya.\n\nSetelah menerima kekalahan pada pertandingan terdahulu, USA Squad tidak tinggal diam. Evaluasi dilakukan untuk memperbaiki berbagai kekurangan, mulai dari koordinasi antar pemain, pengambilan keputusan, hingga strategi permainan.\n\nPerubahan tersebut mulai terlihat dalam pertandingan melawan Maverick Esport. Para pemain menunjukkan permainan yang lebih terorganisir, komunikasi yang semakin baik, serta kemampuan beradaptasi terhadap situasi pertandingan.\n\nPeningkatan ini tentu tidak terlepas dari kerja keras Coach dan Analyst dalam melakukan evaluasi, menyusun strategi, serta mempersiapkan tim menghadapi pertandingan berikutnya.\n\nHasil imbang ini bukan sekadar hasil pertandingan, melainkan bukti bahwa proses evaluasi dan kerja keras mulai membuahkan hasil.\n\nPerjalanan masih panjang. USA Squad akan terus berbenah, belajar dari setiap pertandingan, dan meningkatkan kualitas permainan untuk menghadapi tantangan selanjutnya.\n\nWe don''t stop after a defeat. We come back stronger.\n\nUSA SQUAD | WE''RE NOT THE TARGET. WE''RE THE THREAT.','\n',char(10)),'news/f08c9c5a-89c5-4504-a956-d35e6377bd7a.jpg','Published','2026-11-29T16:35:13.391Z','2026-11-29 16:35:06','2026-11-29 16:50:48');
INSERT INTO "news" ("id","match_id","category","title","excerpt","content","image_key","status","published_at","created_at","updated_at") VALUES(5,NULL,'Announcement','DUA SOSOK BERPENGALAMAN HADIR DI USA SQUAD! VOLDEMORT DAN ZENNPHiRE BAWA PENGALAMAN KOMPETITIF DAN PERUBAHAN POSITIF',NULL,replace('USA SQUAD – Perjalanan USA Squad dalam membangun kekuatan kompetitif di skena Delta Force kini memasuki babak baru. Kehadiran dua sosok berpengalaman, Voldemort dan Zennphire, dalam jajaran kepelatihan menjadi salah satu langkah penting dalam perkembangan tim.\n\nKeduanya bukan nama yang datang tanpa pengalaman. Memiliki perjalanan panjang di berbagai organisasi dan kompetisi Delta Force, Voldemort dan Zennphire membawa pengalaman bertanding, pemahaman strategi, serta wawasan kompetitif yang diharapkan mampu meningkatkan kualitas permainan USA Squad.\n\nSejak bergabung, perubahan positif mulai terlihat dalam pola permainan tim. Mulai dari koordinasi antarpemain, pengambilan keputusan, pengaturan strategi, hingga kedisiplinan dalam menjalankan peran masing-masing.\n\nVOLDEMORT – PERJALANAN DARI KOMUNITAS MENUJU PANGGUNG KOMPETITIF\n\nPerjalanan Voldemort di dunia Delta Force berawal dari sebuah komunitas bernama Family HEHE. Dari komunitas tersebut, ia mulai membangun karakter, identitas, dan image sebagai pemain yang memiliki ambisi untuk menembus dunia kompetitif dan menjadi seorang pro player.\n\nKesempatan besar datang ketika gelaran DFNC Season 1 berlangsung. Penampilan Voldemort membuat namanya masuk dalam kandidat bursa transfer untuk bergabung dengan tim RVR.\n\nBersama RVR, Voldemort berhasil menunjukkan kemampuan kompetitifnya dan membawa tim meraih posisi Juara 3 DFNC Season 1.\n\nSetelah kompetisi tersebut berakhir, RVR kemudian menjalin kolaborasi dengan ONIC Esports untuk mengembangkan kekuatan tim kompetitif. Kolaborasi ini menjadi salah satu fase penting dalam perjalanan kariernya.\n\nNamun, menjelang persiapan DFNC Season 2, kolaborasi ONIC Esports dengan RVR Mobile harus berakhir. Situasi tersebut kemudian membuka peluang baru ketika Toxido Esport mengambil langkah untuk mengakuisisi RVR Mobile.\n\nBersama Toxido Esport, Voldemort kembali membuktikan konsistensinya di panggung kompetitif. Ia berhasil membawa tim meraih posisi Juara 3 DFNC Season 2, mengulang pencapaian yang sebelumnya diraih pada musim pertama.\n\nTidak berhenti di kompetisi resmi, Voldemort juga melanjutkan kiprahnya di turnamen unofficial. Bersama IMV Impostor, ia berhasil membawa tim meraih posisi Juara 2 dalam turnamen SNS.\n\nKini, setelah melewati berbagai perjalanan bersama organisasi dan tim berbeda, Voldemort melanjutkan langkahnya bersama USA Squad, membawa pengalaman kompetitif yang diharapkan dapat menjadi bekal penting bagi perkembangan tim.\n\nRiwayat Tim Voldemort:\n- Family HEHE\n- RVR (RealmVsRealm)\n- RVR x ONIC Esports\n- Toxido Esport\n- IMV Impostor\n- USA Squad\n\nZENNPHIRE – BERAWAL DARI RASA BOSAN, BERUJUNG MENJADI BAGIAN DARI KOMPETITIF DELTA FORCE\n\nBerbeda dengan Voldemort, perjalanan Zennphire di Delta Force justru bermula dari rasa penasaran dan keinginan mencoba game FPS baru.\n\nBerawal dari kejenuhan memainkan berbagai game FPS, ia mencari pengalaman bermain yang berbeda. Hingga akhirnya menemukan Delta Force, sebuah game perang dengan mode pertempuran 20 vs 20 yang memberikan pengalaman baru dan membuatnya betah bermain tanpa merasa bosan.\n\nSeiring waktu, aktivitas bermain biasa mulai membawanya menuju dunia kompetitif.\n\nKesempatan itu datang ketika Zennphire bertemu dengan Clan RVR dalam sebuah pertandingan. Ia berhasil memenangkan pertandingan dengan perolehan poin tertinggi. Penampilan tersebut menarik perhatian pihak RVR hingga akhirnya ia mendapatkan pesan langsung melalui TikTok berisi tawaran untuk bergabung.\n\nTanpa melewatkan kesempatan tersebut, Zennphire menerima tawaran dan mengikuti proses trial. Hasilnya, ia berhasil lolos dan resmi menjadi bagian dari RVR.\n\nPerjalanan kompetitif pertamanya dimulai melalui DFNC Season 1. Bersama RVR, ia berhasil mencatatkan pencapaian dengan meraih Juara 3.\n\nSetelah DFNC S1, perjalanan tim berlanjut melalui kolaborasi dengan ONIC Esports. Kemudian, setelah kolaborasi tersebut berakhir, RVR Mobile diakuisisi oleh Toxido Esport.\n\nBersama Toxido Esport, Zennphire kembali merasakan pencapaian yang sama. Mereka berhasil mengamankan posisi Juara 3 DFNC Season 2.\n\nNamun, perjalanan tidak selalu berjalan mulus. Setelah Toxido Esport bubar, Zennphire kembali menjadi pemain publik. Tidak lama kemudian, teman-temannya mengajaknya untuk bergabung dengan IMV.\n\nIa pun menerima ajakan tersebut dan melanjutkan perjalanan kompetitif bersama IMV. Dalam turnamen SNS, Zennphire bersama rekan-rekannya berhasil membawa IMV meraih posisi Juara 2.\n\nSetelah IMV bubar, Zennphire kembali melanjutkan perjalanannya sebagai pemain publik hingga akhirnya mendapatkan tempat baru bersama USA Squad.\n\nDari yang awalnya hanya mencoba game FPS karena bosan, kini Zennphire telah melewati berbagai kompetisi, organisasi, dan pengalaman yang membentuk perjalanan kariernya di Delta Force.\n\nPERUBAHAN POSITIF DAN ERA BARU USA SQUAD\n\nBergabungnya Voldemort dan Zennphire menjadi tambahan kekuatan penting bagi USA Squad. Pengalaman keduanya di berbagai organisasi, mulai dari RVR, ONIC Esports, Toxido Esport, hingga IMV Impostor, memberikan perspektif baru dalam membangun tim yang lebih kompetitif.\n\nDampaknya mulai terlihat dari perkembangan permainan USA Squad saat ini.\n\nDari segi pertahanan, tim mulai memperlihatkan organisasi permainan yang lebih terstruktur, komunikasi yang semakin baik, serta kemampuan membaca situasi pertandingan dengan lebih matang.\n\nSementara dari sisi penyerangan, koordinasi dan pengambilan keputusan mulai menunjukkan perkembangan. Setiap pemain diharapkan mampu memahami perannya dengan lebih baik, sehingga strategi yang diterapkan dapat berjalan secara maksimal.\n\nMeski begitu, perjalanan masih panjang. Konsistensi, kedisiplinan, evaluasi, dan kerja sama seluruh elemen tim tetap menjadi kunci utama untuk mempertahankan perkembangan tersebut.\n\nKehadiran kedua sosok ini bukan sekadar penambahan nama dalam jajaran kepelatihan, melainkan bagian dari proses membangun fondasi baru bagi USA Squad.\n\nDengan pengalaman yang dimiliki Voldemort dan Zennphire, USA Squad berharap dapat terus berkembang, meningkatkan daya saing, dan memberikan performa terbaik di setiap kompetisi yang akan dihadapi.\n\nDua perjalanan berbeda, satu tujuan yang sama: membawa USA Squad menjadi lebih kuat.\n\nSelamat datang dan selamat berjuang bersama USA Squad, Voldemort dan Zennphire!\n\nUSA SQUAD | WE''RE NOT THE TARGET. WE''RE THE THREAT.','\n',char(10)),'news/b618408a-3407-472f-97e1-e61ab7b749ac.jpg','Published','2026-11-29T18:46:18.900Z','2026-11-29 18:46:18','2026-11-30 08:29:53');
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
CREATE TABLE site_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
INSERT INTO "site_settings" ("key","value","updated_at") VALUES('recruitment_status','CLOSED','2026-11-29 16:09:45');
CREATE TABLE IF NOT EXISTS "member_categories" (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_id INTEGER NOT NULL,
    category TEXT NOT NULL
        CHECK (category IN ('Management', 'Competitive', 'Casual', 'Detonation', 'Operations')),
    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE,
    UNIQUE (member_id, category)
);
INSERT INTO "member_categories" ("id","member_id","category") VALUES(18,10,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(26,14,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(36,15,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(37,17,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(39,19,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(42,21,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(43,22,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(47,25,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(48,26,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(52,28,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(53,30,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(54,31,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(55,32,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(56,33,'Management');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(57,20,'Management');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(58,16,'Management');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(59,5,'Management');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(60,34,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(61,35,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(62,35,'Operations');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(63,23,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(64,23,'Operations');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(66,37,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(67,36,'Management');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(68,38,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(71,39,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(72,18,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(73,18,'Detonation');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(75,41,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(77,43,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(79,45,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(80,42,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(84,46,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(85,46,'Operations');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(86,47,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(87,48,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(88,49,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(89,50,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(90,51,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(92,52,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(95,54,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(96,55,'Detonation');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(97,55,'Operations');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(98,56,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(99,53,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(100,57,'Operations');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(102,59,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(104,44,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(105,61,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(106,60,'Operations');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(107,62,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(108,63,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(109,64,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(110,65,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(111,66,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(112,67,'Operations');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(113,68,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(114,69,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(116,71,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(117,72,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(120,75,'Management');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(122,76,'Management');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(125,7,'Management');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(126,29,'Management');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(128,40,'Competitive');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(129,24,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(130,9,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(131,8,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(132,11,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(133,12,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(134,13,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(135,58,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(136,70,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(138,78,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(141,77,'Operations');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(142,81,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(143,80,'Casual');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(144,79,'Casual');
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
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(15,10,'Casual','Recon');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(23,14,'Casual','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(31,15,'Competitive','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(32,17,'Competitive','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(34,19,'Competitive','Assault');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(36,21,'Competitive','Engineer');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(37,22,'Casual','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(41,25,'Competitive','Recon');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(42,26,'Competitive','Recon');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(45,28,'Casual','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(46,30,'Competitive','Assault');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(47,31,'Competitive','Recon');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(48,32,'Competitive','Assault');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(49,34,'Casual','Assault');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(50,35,'Casual','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(51,23,'Casual','Assault');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(52,37,'Competitive','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(53,38,'Competitive','Recon');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(55,39,'Casual','Engineer');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(56,18,'Casual','Recon');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(58,41,'Competitive','Recon');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(60,43,'Competitive','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(62,45,'Casual','Assault');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(63,45,'Casual','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(64,42,'Competitive','Recon');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(66,46,'Casual','Recon');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(67,47,'Casual','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(68,48,'Casual','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(69,49,'Casual','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(70,50,'Competitive','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(71,51,'Competitive','Recon');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(73,52,'Competitive','Engineer');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(77,54,'Casual','Assault');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(78,54,'Casual','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(79,56,'Casual','Recon');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(80,56,'Casual','Engineer');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(81,53,'Competitive','Recon');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(83,59,'Casual','Recon');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(84,59,'Casual','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(86,44,'Competitive','Engineer');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(87,61,'Casual','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(88,62,'Casual','All Role');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(89,63,'Casual','Recon');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(90,64,'Casual','Assault');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(91,64,'Casual','Recon');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(92,65,'Casual','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(93,65,'Casual','Engineer');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(94,66,'Casual','All Role');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(95,68,'Casual','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(96,68,'Casual','Engineer');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(97,69,'Competitive','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(99,71,'Casual','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(100,72,'Casual','Assault');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(102,40,'Competitive','Engineer');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(103,24,'Casual','All Role');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(104,9,'Casual','All Role');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(105,8,'Casual','Engineer');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(106,11,'Casual','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(107,12,'Casual','Assault');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(108,13,'Casual','Assault');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(109,58,'Casual','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(110,70,'Casual','Recon');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(111,78,'Casual','Recon');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(112,78,'Casual','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(116,81,'Casual','Assault');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(117,81,'Casual','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(118,80,'Casual','Assault');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(119,80,'Casual','Medic / Support');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(120,79,'Casual','Medic / Support');
DELETE FROM sqlite_sequence;
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('d1_migrations',10);
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('members',81);
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('member_management_roles',29);
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('admins',2);
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('matches',5);
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('news',5);
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('member_categories',144);
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('member_game_roles',120);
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
