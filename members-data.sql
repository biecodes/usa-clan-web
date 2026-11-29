PRAGMA defer_foreign_keys=TRUE;
INSERT INTO "members" ("id","game_nick","full_name","uid","status","photo_url","created_at","updated_at") VALUES(2,'USA| JANE313','Usman Ali','09079898987','Aktif','members/547a3cf9-9b7e-4a87-a66e-b7e4546d289d.webp','2026-11-21 15:47:32','2026-11-21 15:47:32');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(3,2,'Management');
INSERT INTO "member_categories" ("id","member_id","category") VALUES(4,2,'Compe');
INSERT INTO "member_management_roles" ("id","member_id","role") VALUES(2,2,'General Manager');
INSERT INTO "member_game_roles" ("id","member_id","category","role") VALUES(2,2,'Compe','All Role');