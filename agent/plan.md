# USA Squad (Clan USA) — Gambaran Project

Website resmi organisasi esports **USA Squad** ("Urang Sunda Asli", Delta Force / multi-game, est. 2026).
Terdiri dari **landing page publik** dan **panel admin** untuk mengelola konten.

## Stack

| Bagian | Teknologi |
|---|---|
| Runtime | Cloudflare Workers (`wrangler` ^4.166, satu-satunya dependency) |
| Backend | `src/index.js` (~2700 baris, vanilla JS, tanpa framework, routing manual) |
| Frontend | HTML statis di `public/` (vanilla JS + CSS inline, tanpa build step) |
| Database | Cloudflare D1 `clanusa_db` (binding `DB`) |
| Storage | Cloudflare R2 `clanusa-storage` (binding `BUCKET`) untuk foto/media |
| Aset statis | Binding `ASSETS`, `run_worker_first: true` (Worker memproses request dulu) |

Menjalankan lokal: `npm install` lalu `npx wrangler dev --local` → http://localhost:8787
(D1/R2 lokal tersimpan di `.wrangler/state`).

## Struktur folder

```
src/index.js          Seluruh API + auth + serving media
public/*.html         Halaman publik & admin
migrations/0001-0008  Schema D1
backup-clanusa.sql    Dump D1 (hanya sampai migrasi 0003 + 1 admin, 1 member)
members-data.sql      Data contoh 1 member (id 2, "USA| JANE313")
namecard-backup.webp  Backup gambar name card
wrangler.jsonc        Config Worker, D1, R2
```

## Struktur frontend (setelah redesign sesuai `agent/design.md`)

```
public/
  assets/    logo.webp, mascot.webp, favicon.png (dulu base64 di dalam CSS)
  styles/    tokens.css (token desain), base.css (reset, form, scrollbar, animasi reveal),
             public.css (landing), admin.css (panel admin), auth.css (login/setup)
  script/    <halaman>.js per halaman, plus script bersama:
             nav.js (menu mobile publik), admin-nav.js (sidebar admin bersama),
             reveal.js (animasi muncul saat scroll)
  *.html     hanya markup, memuat styles/ dan script/
```

Catatan: sidebar admin seragam di semua halaman admin; navbar publik tidak bergeser antar view;
footer publik selalu di dasar viewport; semua kontrol form native sudah distyling
(`alert()` bawaan browser di beberapa aksi admin belum diganti).

## Halaman

**Publik**
- `index.html` — landing page: hero, Kabar USA / Berita & Pengumuman, Susunan Tim (roster), Hasil & Status Pertandingan, Creative Work, Merchandise (masih placeholder), Tentang, form Join Us / ajukan scrim yang dikirim lewat **WhatsApp**. Link sosial: TikTok, YouTube (Instagram kosong).

**Admin** (perlu login)
- `setup.html` — pembuatan Super Admin pertama (butuh `SETUP_SECRET`)
- `login.html` — login admin
- `dashboard.html` — Recruitment Settings, statistik kategori anggota, overview admin
- `members.html` — CRUD anggota + upload foto name card
- `schedule.html` — CRUD jadwal pertandingan, logo lawan, input hasil
- `news.html` — CRUD berita + upload gambar
- `creative.html` — CRUD karya kreatif (gambar/audio/video)
- `admin-users.html` — manajemen akun admin (khusus Super Admin)

## Database

| Tabel | Isi |
|---|---|
| `admins` | username, password_hash (`salt:hash`), `role` (`super_admin` / `member_admin`) |
| `admin_sessions` | id = SHA-256 token, `expires_at` (unix) |
| `members` | game_nick, full_name, uid (unik), status (Aktif/Tidak Aktif), photo_url |
| `member_categories` | Management / Compe / Casual (banyak per member) |
| `member_management_roles` | jabatan management (mis. General Manager) |
| `member_game_roles` | role in-game: Assault, Recon, Medic / Support, Engineer, All Role |
| `matches` | opponent, match_type, scheduled_at, status (Upcoming/Completed/Cancelled), opponent_logo, usa_score, opponent_score, result |
| `match_results` | our_score, opponent_score, result_notes (tabel terpisah, 1:1 dengan match) |
| `news` | category, title, excerpt, content, image_key, status (Draft/Published/Archived), match_id opsional |
| `creative_works` | category, title, media_type, cover_key, media_key/media_url, credits, status, sort_order |
| `site_settings` | key/value, dipakai untuk `recruitment_status` — **lihat temuan di bawah** |

## API

**Publik (GET)**: `/api/public/members`, `/news`, `/next-match`, `/upcoming-matches`, `/match-results`, `/creative-works`, `/recruitment-status`; `/api/status` (cek DB); `/media/<key>` (file dari R2).

**Auth**: `POST /api/setup`, `/api/login`, `/api/logout`, `GET /api/me`.

**Admin** (`/api/admin/*`): `members`, `news`, `matches` (+ `PATCH` hasil), `creative-works`, `admins`, `settings/recruitment`, serta endpoint upload (`upload-photo`, `upload-news-image`, `upload-opponent-logo`, `upload-creative-media`).

## Auth & keamanan (yang sudah ada)

- Password: PBKDF2-SHA256, 100.000 iterasi, salt acak; perbandingan constant-time.
- Sesi: token acak 32 byte, hanya hash SHA-256 disimpan di DB; cookie `HttpOnly`, `SameSite=Strict`, `Secure` di HTTPS; masa berlaku 7 hari.
- Proteksi CSRF sederhana: request `/api/*` ditolak bila header `Origin` tidak sama.
- Seluruh `/api/admin/*` wajib sesi valid.
- Role `member_admin` hanya boleh akses members + upload-photo; sisanya 403.
- `/media/` memvalidasi pola nama file dan memastikan key terdaftar di DB sebelum menyajikan dari R2. Member hanya tampil bila status `Aktif`.
- Batas upload gambar 5 MB.
- Setup admin pertama hanya jalan bila belum ada admin dan `SETUP_SECRET` cocok.

## Temuan / catatan

1. **`site_settings` tidak punya migrasi.** Tabel ini dipakai `/api/public/recruitment-status` dan `/api/admin/settings/recruitment`, tapi tidak ada di `migrations/` maupun `backup-clanusa.sql`. Akibatnya endpoint itu **500** di lokal (terverifikasi). Kemungkinan tabelnya dibuat manual di DB produksi. Perlu migrasi `0009_create_site_settings.sql`.
2. **Dua tabel hasil pertandingan.** Skor ada di `matches` (migrasi 0008) dan juga di `match_results` (migrasi 0004). Perlu dipastikan mana yang jadi sumber kebenaran.
3. **Route `/api/public/next-match` terdaftar dua kali** di `src/index.js` (sekitar baris 2582 dan 2623); yang kedua tidak akan pernah dijalankan.
4. **Belum ada admin lokal yang bisa dipakai.** Dump punya 1 admin tapi password tidak diketahui; `SETUP_SECRET` belum diset (butuh `.dev.vars` untuk lokal), jadi `/api/setup` tidak bisa dipakai selama admin sudah ada.
5. **Foto member tidak ikut ter-restore** ke R2 lokal, jadi name card tidak muncul di localhost. `namecard-backup.webp` mungkin terkait.
6. **Data lokal hampir kosong**: 1 member, 0 berita, 0 jadwal, 0 hasil, 0 creative work.
7. Section **Merchandise** masih placeholder ("Katalog merchandise segera hadir"); link **Instagram** kosong.
8. Tidak ada rate limiting di `/api/login` (rentan brute force).
9. Tidak ada test (`npm test` placeholder), tidak ada linter, tidak ada skrip `dev`/`deploy` di `package.json`.
10. `src/index.js` satu file besar dengan indentasi tidak konsisten; layak dipecah per modul bila akan terus berkembang.

## Usulan langkah berikutnya

- [x] Tambah migrasi `site_settings` (`0009_create_site_settings.sql`, sudah diterapkan ke lokal; produksi belum)
- [ ] Putuskan sumber skor pertandingan (`matches` vs `match_results`), bersihkan duplikasi
- [ ] Hapus route `next-match` duplikat
- [ ] Buat `.dev.vars` (`SETUP_SECRET`) agar bisa membuat admin lokal
- [ ] Tambah script `dev` / `deploy` di `package.json`
- [ ] Rate limiting login
- [ ] Isi merchandise & link Instagram
