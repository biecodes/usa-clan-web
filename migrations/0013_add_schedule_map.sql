-- Migrasi 0013: pilihan map pada jadwal pertandingan umum.
ALTER TABLE matches ADD COLUMN map_name TEXT;
