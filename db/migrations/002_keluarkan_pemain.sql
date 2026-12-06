-- Bandar bisa mengeluarkan satu pemain. Baris pemain, putaran, dan isi saldonya dihapus, tapi agregat
-- meja (spins, bet_total, win_total, jackpot_*) tidak diubah: laba bandar dari pemain itu tetap tercatat
-- jujur. Supaya pembukuan tetap bisa dicek, jejak pemain yang dikeluarkan disimpan di kolom removed_*.
-- Saldo yang masih dia pegang dianggap keluar dari meja bersamanya (seperti tarik saldo).

alter table peluang.rooms
  add column if not exists removed_players     int    not null default 0,
  add column if not exists removed_funded      bigint not null default 0, -- modal + bonus + isi saldo mereka
  add column if not exists removed_balance     bigint not null default 0, -- saldo yang dibawa keluar
  add column if not exists removed_debt        bigint not null default 0, -- isi saldo (utang) mereka
  add column if not exists removed_topups      int    not null default 0, -- jumlah kali isi saldo
  add column if not exists removed_spins       bigint not null default 0,
  add column if not exists removed_bet         bigint not null default 0,
  add column if not exists removed_win         bigint not null default 0, -- kemenangan mesin (tanpa jackpot)
  add column if not exists removed_jackpot_win bigint not null default 0;
