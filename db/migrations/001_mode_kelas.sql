-- Mode Kelas: meja, pemain, putaran, isi saldo. Semua di schema peluang, uang dalam rupiah bulat (bigint).

create table if not exists peluang.rooms (
  id               uuid primary key default gen_random_uuid(),
  code             text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{4}$'),
  -- 'kelas' = meja yang dipegang layar bandar, 'test' = meja uji (load test / test integrasi)
  kind             text not null default 'kelas' check (kind in ('kelas', 'test')),
  status           text not null default 'open' check (status in ('open', 'closed')),
  rules            jsonb not null,
  revealed         boolean not null default false,
  rigged_player_id uuid,
  jackpot_pot      bigint not null default 0 check (jackpot_pot >= 0),
  -- agregat meja (diperbarui di transaksi yang sama dengan tiap putaran)
  spins            bigint not null default 0,
  bet_total        bigint not null default 0,
  win_total        bigint not null default 0, -- kemenangan mesin (line + scatter + free spin), tanpa jackpot
  jackpot_in       bigint not null default 0, -- total kontribusi taruhan ke pot
  jackpot_out      bigint not null default 0, -- total jackpot yang dibayarkan
  created_at       timestamptz not null default now()
);

create table if not exists peluang.players (
  id                uuid primary key default gen_random_uuid(),
  room_id           uuid not null references peluang.rooms(id) on delete cascade,
  nickname          text not null check (char_length(nickname) between 2 and 20),
  token_hash        text not null unique,
  start_balance     bigint not null,           -- modal awal
  balance           bigint not null check (balance >= 0), -- saldo yang bisa dipakai (modal + bonus + isi ulang + menang − taruhan)
  bonus_balance     bigint not null default 0, -- bonus member baru yang diberikan saat masuk
  turnover_required bigint not null default 0,
  turnover_done     bigint not null default 0,
  debt              bigint not null default 0, -- total isi saldo lagi (dicatat sebagai utang)
  topup_count       int not null default 0,
  spins             int not null default 0,
  bet_total         bigint not null default 0,
  win_total         bigint not null default 0, -- termasuk jackpot
  jackpot_total     bigint not null default 0,
  win_count         int not null default 0,    -- "lampu MENANG" (menang > 0)
  profit_count      int not null default 0,    -- menang > taruhan (untung beneran)
  ldw_count         int not null default 0,    -- 0 < menang < taruhan
  near_miss_count   int not null default 0,    -- tepat 2 scatter
  bonus_round_count int not null default 0,    -- ≥ 3 scatter (free spin)
  bait_spins_used   int not null default 0,    -- putaran yang dimainkan dengan CONFIG_BAIT
  bankrupt_at       timestamptz,
  cashed_out_at     timestamptz,
  created_at        timestamptz not null default now()
);

create unique index if not exists players_room_nick_uq on peluang.players (room_id, lower(nickname));
create index if not exists players_room_idx on peluang.players (room_id);

alter table peluang.rooms
  drop constraint if exists rooms_rigged_player_fk;
alter table peluang.rooms
  add constraint rooms_rigged_player_fk foreign key (rigged_player_id)
  references peluang.players(id) on delete set null;

create table if not exists peluang.spins (
  id              bigserial primary key,
  room_id         uuid not null references peluang.rooms(id) on delete cascade,
  player_id       uuid not null references peluang.players(id) on delete cascade,
  bet             bigint not null check (bet > 0),
  win             bigint not null check (win >= 0), -- kemenangan mesin, termasuk free spin
  free_win        bigint not null default 0,
  jackpot_in      bigint not null default 0,
  jackpot_win     bigint not null default 0,
  mode_used       text not null check (mode_used in ('std', 'bait', 'tight')),
  grid            jsonb not null,
  scatter_count   smallint not null,
  is_ldw          boolean not null,
  is_near_miss    boolean not null,
  created_at      timestamptz not null default now()
);

create index if not exists spins_room_idx on peluang.spins (room_id, id);
create index if not exists spins_player_idx on peluang.spins (player_id);

create table if not exists peluang.topups (
  id         bigserial primary key,
  room_id    uuid not null references peluang.rooms(id) on delete cascade,
  player_id  uuid not null references peluang.players(id) on delete cascade,
  amount     bigint not null check (amount > 0),
  created_at timestamptz not null default now()
);

create index if not exists topups_room_idx on peluang.topups (room_id);
