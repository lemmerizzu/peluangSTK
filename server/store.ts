// Semua operasi database Mode Kelas. Tiap putaran = satu transaksi (lihat spin()).
import type pg from 'pg';
import {
  BETS,
  DEFAULT_RULES,
  MACHINE_NAME,
  type HostSnapshot,
  type MachineMode,
  type PlayerState,
  type PlayerXray,
  type RoomPublic,
  type RoomRules,
  type SpinResponse,
} from '../src/kelas/protocol';
import { rp } from '../src/kelas/format';
import type { Rng } from '../src/lib/rng';
import { withTx } from './db';
import {
  cleanNickname,
  hashToken,
  isValidBet,
  jackpotContribution,
  mergeRules,
  newToken,
  normalizeCode,
  playKelasRound,
  randomRoomCode,
} from './game';

export class ApiError extends Error {
  constructor(
    public status: 400 | 401 | 403 | 404 | 409 | 429,
    message: string,
  ) {
    super(message);
  }
}

export interface RoomRow {
  id: string;
  code: string;
  kind: 'kelas' | 'test';
  status: 'open' | 'closed';
  rules: RoomRules;
  revealed: boolean;
  rigged_player_id: string | null;
  jackpot_pot: number;
  spins: number;
  bet_total: number;
  win_total: number;
  jackpot_in: number;
  jackpot_out: number;
  removed_players: number;
  removed_funded: number;
  removed_balance: number;
  removed_debt: number;
  removed_topups: number;
  removed_spins: number;
  removed_bet: number;
  removed_win: number;
  removed_jackpot_win: number;
  created_at: Date;
}

export interface PlayerRow {
  id: string;
  room_id: string;
  nickname: string;
  start_balance: number;
  balance: number;
  bonus_balance: number;
  turnover_required: number;
  turnover_done: number;
  debt: number;
  topup_count: number;
  spins: number;
  bet_total: number;
  win_total: number;
  jackpot_total: number;
  win_count: number;
  profit_count: number;
  ldw_count: number;
  near_miss_count: number;
  bonus_round_count: number;
  bait_spins_used: number;
  bankrupt_at: Date | null;
  cashed_out_at: Date | null;
}

const MIN_BET = BETS[0];
/** "Taruhan harus Rp1.000, Rp2.000, …, atau Rp100.000." — selalu ikut daftar BETS. */
const INVALID_BET_MSG = `Taruhan harus ${BETS.slice(0, -1).map(rp).join(', ')}, atau ${rp(BETS[BETS.length - 1])}.`;
const MAX_PLAYERS_PER_ROOM = 200;
/** titik grafik laba yang disimpan di memori per meja; lebih dari ini → dijarangkan separuh */
const SERIES_CAP = 4000;
/** entri batas laju putaran di memori; lebih dari ini → entri lama dibuang */
const LAST_SPIN_CAP = 2000;
const SESSION_GONE = 'Sesimu sudah tidak berlaku: meja direset atau bandar mengeluarkanmu. Masuk lagi dengan kode meja.';

/*
 * [KODE INTI] Urutan kunci baris yang SAMA di semua transaksi supaya tidak pernah deadlock:
 *   1. baris meja (peluang.rooms)   2. baris pemain (peluang.players)
 * Putaran, isi saldo, tarik saldo, keluarkan pemain, atur pemenang, dan masuk meja semuanya mengunci
 * meja dulu. Hapus/reset meja juga mengunci meja dulu (DELETE pada rooms), lalu cascade ke pemain.
 * Baris pemain dikunci FOR NO KEY UPDATE supaya tidak bentrok dengan cek FK rigged_player_id (KEY SHARE).
 */

export type ChangeKind = 'spin' | 'players' | 'rules' | 'reveal' | 'reset' | 'kicked';
export type ChangeListener = (roomId: string, kind: ChangeKind, detail?: { playerId?: string }) => void;

/** Titik grafik laba bandar: [nomor putaran meja, laba kumulatif]. */
type Point = [number, number];

export class KelasStore {
  private listeners: ChangeListener[] = [];
  private series = new Map<string, Point[]>();
  /** waktu putaran terakhir per pemain (id), diisi hanya setelah token terbukti sah */
  private lastSpinAt = new Map<string, number>();

  constructor(public readonly pool: pg.Pool) {}

  onChange(fn: ChangeListener): void {
    this.listeners.push(fn);
  }
  private emit(roomId: string, kind: ChangeKind, detail?: { playerId?: string }): void {
    for (const fn of this.listeners) fn(roomId, kind, detail);
  }

  /** Kunci baris meja lalu baris pemain (urutan tetap, lihat komentar di atas). */
  private async lockPlayer(tx: pg.PoolClient, token: unknown): Promise<{ room: RoomRow; p: PlayerRow }> {
    if (typeof token !== 'string' || token.length < 10) throw new ApiError(401, 'Sesi tidak dikenal. Masuk meja dulu.');
    const th = hashToken(token);
    const f = await tx.query<{ room_id: string }>('select room_id from peluang.players where token_hash = $1', [th]);
    const roomId = f.rows[0]?.room_id;
    if (!roomId) throw new ApiError(401, SESSION_GONE);
    const rr = await tx.query<RoomRow>('select * from peluang.rooms where id = $1 for no key update', [roomId]);
    const room = rr.rows[0];
    if (!room) throw new ApiError(401, SESSION_GONE);
    const pr = await tx.query<PlayerRow>(
      'select * from peluang.players where token_hash = $1 and room_id = $2 for no key update',
      [th, roomId],
    );
    const p = pr.rows[0];
    if (!p) throw new ApiError(401, SESSION_GONE);
    return { room, p };
  }

  private noteSpin(playerId: string, minIntervalMs: number): void {
    if (minIntervalMs <= 0) return;
    const now = Date.now();
    const last = this.lastSpinAt.get(playerId) ?? 0;
    if (now - last < minIntervalMs) throw new ApiError(429, 'Pelan-pelan, satu putaran tiap seperempat detik.');
    this.lastSpinAt.delete(playerId); // sisip ulang supaya urutan Map = urutan waktu
    this.lastSpinAt.set(playerId, now);
    if (this.lastSpinAt.size > LAST_SPIN_CAP) {
      for (const [k, t] of this.lastSpinAt) {
        if (this.lastSpinAt.size <= LAST_SPIN_CAP / 2 && now - t < 5000) break;
        this.lastSpinAt.delete(k);
      }
    }
  }

  // ---------- meja ----------

  async createRoom(kind: 'kelas' | 'test', rules: RoomRules = DEFAULT_RULES, db: pg.Pool | pg.PoolClient = this.pool): Promise<RoomRow> {
    for (let i = 0; i < 20; i++) {
      try {
        const r = await db.query<RoomRow>(
          `insert into peluang.rooms (code, kind, rules) values ($1, $2, $3) returning *`,
          [randomRoomCode(), kind, JSON.stringify(rules)],
        );
        this.series.set(r.rows[0].id, [[0, 0]]);
        return r.rows[0];
      } catch (e) {
        if ((e as { code?: string }).code !== '23505') throw e; // kode bentrok: coba kode lain
      }
    }
    throw new Error('gagal membuat kode meja unik');
  }

  async roomById(id: string): Promise<RoomRow | null> {
    const r = await this.pool.query<RoomRow>('select * from peluang.rooms where id = $1', [id]);
    return r.rows[0] ?? null;
  }

  async roomByCode(raw: unknown): Promise<RoomRow | null> {
    const code = normalizeCode(raw);
    if (!code) return null;
    const r = await this.pool.query<RoomRow>('select * from peluang.rooms where code = $1', [code]);
    return r.rows[0] ?? null;
  }

  /** Meja kelas yang aktif (terbaru). Dibuat kalau belum ada. */
  async ensureKelasRoom(): Promise<RoomRow> {
    const r = await this.pool.query<RoomRow>(
      `select * from peluang.rooms where kind = 'kelas' order by created_at desc limit 1`,
    );
    if (r.rows[0]) return r.rows[0];
    return this.createRoom('kelas');
  }

  /** Hapus semua meja kelas lama (beserta pemain, putaran, isi saldo), lalu buka meja baru. */
  async resetKelas(oldRoomId: string): Promise<{ room: RoomRow; deletedPlayers: number }> {
    const out = await withTx(this.pool, async (tx) => {
      // Kunci meja dulu (urut id), sama seperti putaran; cascade ke pemain menunggu putaran yang sedang jalan.
      const old = await tx.query<RoomRow>(`select * from peluang.rooms where kind = 'kelas' order by id for update`);
      const prev = old.rows.find((r) => r.id === oldRoomId) ?? old.rows[0];
      const cnt = await tx.query<{ n: number }>(
        `select count(*)::int as n from peluang.players where room_id = any($1::uuid[])`,
        [old.rows.map((r) => r.id)],
      );
      await tx.query(`delete from peluang.rooms where kind = 'kelas'`);
      // Aturan meja lama dibawa (kecuali pendaftaran selalu dibuka lagi); pengaturan rahasia dikosongkan.
      const rules = prev ? mergeRules(prev.rules, { joinOpen: true }) : DEFAULT_RULES;
      const room = await this.createRoom('kelas', rules, tx);
      return { room, deletedPlayers: cnt.rows[0].n, oldIds: old.rows.map((r) => r.id) };
    });
    for (const id of out.oldIds) {
      this.series.delete(id);
      this.emit(id, 'reset');
    }
    this.lastSpinAt.clear();
    return { room: out.room, deletedPlayers: out.deletedPlayers };
  }

  async deleteRoom(id: string): Promise<void> {
    await this.pool.query('delete from peluang.rooms where id = $1', [id]);
    this.series.delete(id);
    this.emit(id, 'reset');
  }

  async updateRules(roomId: string, patch: Partial<RoomRules>): Promise<RoomRules> {
    const out = await withTx(this.pool, async (tx) => {
      const r = await tx.query<RoomRow>('select * from peluang.rooms where id = $1 for no key update', [roomId]);
      if (!r.rows[0]) throw new ApiError(404, 'Meja tidak ditemukan.');
      const rules = mergeRules(r.rows[0].rules, patch);
      await tx.query('update peluang.rooms set rules = $2 where id = $1', [roomId, JSON.stringify(rules)]);
      return rules;
    });
    this.emit(roomId, 'rules');
    return out;
  }

  async setRevealed(roomId: string, revealed: boolean): Promise<void> {
    await this.pool.query('update peluang.rooms set revealed = $2 where id = $1', [roomId, revealed]);
    this.emit(roomId, 'reveal');
  }

  async setRigged(roomId: string, playerId: string | null): Promise<void> {
    await withTx(this.pool, async (tx) => {
      const r = await tx.query('select 1 from peluang.rooms where id = $1 for no key update', [roomId]);
      if (!r.rows[0]) throw new ApiError(404, 'Meja tidak ditemukan.');
      if (playerId) {
        const p = await tx.query('select 1 from peluang.players where id = $1 and room_id = $2', [playerId, roomId]);
        if (!p.rows[0]) throw new ApiError(404, 'Pemain tidak ada di meja ini.');
      }
      await tx.query('update peluang.rooms set rigged_player_id = $2 where id = $1', [roomId, playerId]);
    });
    this.emit(roomId, 'rules');
  }

  /**
   * Bandar mengeluarkan satu pemain: baris pemain, putaran, dan isi saldonya dihapus. Agregat meja tidak
   * diubah, jadi laba bandar dari pemain itu tetap tercatat; jejak uangnya dipindah ke kolom removed_*
   * (saldo yang dia pegang dianggap dibawa keluar, seperti tarik saldo).
   */
  async kickPlayer(roomId: string, playerId: string): Promise<{ nickname: string }> {
    const nick = await withTx(this.pool, async (tx) => {
      const r = await tx.query('select 1 from peluang.rooms where id = $1 for no key update', [roomId]);
      if (!r.rows[0]) throw new ApiError(404, 'Meja tidak ditemukan.');
      const pr = await tx.query<PlayerRow>(
        'select * from peluang.players where id = $1 and room_id = $2 for update',
        [playerId, roomId],
      );
      const p = pr.rows[0];
      if (!p) throw new ApiError(404, 'Pemain tidak ada di meja ini.');
      await tx.query(
        `update peluang.rooms set
           removed_players = removed_players + 1,
           removed_funded = removed_funded + $2::bigint,
           removed_balance = removed_balance + $3::bigint,
           removed_debt = removed_debt + $4::bigint,
           removed_topups = removed_topups + $5::int,
           removed_spins = removed_spins + $6::bigint,
           removed_bet = removed_bet + $7::bigint,
           removed_win = removed_win + $8::bigint,
           removed_jackpot_win = removed_jackpot_win + $9::bigint
         where id = $1`,
        [roomId, p.start_balance + p.bonus_balance + p.debt, p.balance, p.debt, p.topup_count, p.spins, p.bet_total, p.win_total - p.jackpot_total, p.jackpot_total],
      );
      await tx.query('delete from peluang.players where id = $1', [playerId]);
      return p.nickname;
    });
    this.lastSpinAt.delete(playerId);
    this.emit(roomId, 'kicked', { playerId });
    return { nickname: nick };
  }

  // ---------- pemain ----------

  async join(rawCode: unknown, rawNick: unknown): Promise<{ token: string; player: PlayerRow; room: RoomRow }> {
    const code = normalizeCode(rawCode);
    if (!code) throw new ApiError(400, 'Kode meja 4 karakter, huruf dan angka (tanpa 0, O, 1, I). Cek lagi di layar proyektor.');
    const nick = cleanNickname(rawNick);
    if (!nick.ok) throw new ApiError(400, nick.error);
    const token = newToken();
    try {
      const res = await withTx(this.pool, async (tx) => {
        // Kunci meja dulu, lalu hitung kapasitas: dua pemain yang masuk bersamaan tidak bisa melewati batas.
        const rr = await tx.query<RoomRow>('select * from peluang.rooms where code = $1 for no key update', [code]);
        const room = rr.rows[0];
        if (!room) throw new ApiError(404, 'Kode meja tidak ditemukan. Cek lagi di layar proyektor.');
        const rules = mergeRules(room.rules, {});
        if (room.status !== 'open' || !rules.joinOpen) throw new ApiError(403, 'Meja ini sedang ditutup bandar.');
        const cnt = await tx.query<{ n: number }>('select count(*)::int as n from peluang.players where room_id = $1', [room.id]);
        if (cnt.rows[0].n >= MAX_PLAYERS_PER_ROOM) throw new ApiError(403, 'Meja sudah penuh.');
        const start = rules.startBalance;
        const bonus = rules.bonusEnabled ? Math.floor((start * rules.bonusPct) / 100) : 0;
        const turnover = rules.bonusEnabled && bonus > 0 ? rules.turnoverMult * (start + bonus) : 0;
        const r = await tx.query<PlayerRow>(
          `insert into peluang.players (room_id, nickname, token_hash, start_balance, balance, bonus_balance, turnover_required)
           values ($1, $2, $3, $4, $5, $6, $7) returning *`,
          [room.id, nick.value, hashToken(token), start, start + bonus, bonus, turnover],
        );
        return { player: r.rows[0], room };
      });
      this.emit(res.room.id, 'players');
      return { token, ...res };
    } catch (e) {
      if ((e as { code?: string }).code === '23505') {
        throw new ApiError(409, 'Nama itu sudah dipakai di meja ini. Coba nama lain.');
      }
      throw e;
    }
  }

  async playerByToken(token: unknown): Promise<{ player: PlayerRow; room: RoomRow }> {
    if (typeof token !== 'string' || token.length < 10) throw new ApiError(401, 'Sesi tidak dikenal. Masuk meja dulu.');
    const r = await this.pool.query<PlayerRow & { r: RoomRow }>(
      `select p.*, to_jsonb(r.*) as r from peluang.players p join peluang.rooms r on r.id = p.room_id where p.token_hash = $1`,
      [hashToken(token)],
    );
    const row = r.rows[0];
    if (!row) throw new ApiError(401, SESSION_GONE);
    const { r: room, ...player } = row;
    return { player: player as PlayerRow, room };
  }

  // [KODE INTI] Satu putaran = satu transaksi: kunci baris meja lalu baris pemain, cek saldo, hitung
  // hasil mesin di server, perbarui pot jackpot dan agregat meja, catat putaran, perbarui agregat pemain.
  // minIntervalMs: batas laju per pemain (dicek di bawah kunci pemain, jadi tidak bisa diakali paralel).
  async spin(token: unknown, bet: unknown, rng: Rng, minIntervalMs = 0): Promise<SpinResponse> {
    if (!isValidBet(bet)) throw new ApiError(400, INVALID_BET_MSG);
    const res = await withTx(this.pool, async (tx) => {
      const { room, p } = await this.lockPlayer(tx, token);
      this.noteSpin(p.id, minIntervalMs);
      if (room.revealed) throw new ApiError(409, 'Mesin sedang dibongkar bandar. Putaran dihentikan.');
      if (p.cashed_out_at) throw new ApiError(409, 'Kamu sudah tarik saldo dan keluar dari meja.');
      if (p.balance < bet) throw new ApiError(409, 'Saldo tidak cukup untuk taruhan ini.');

      const rules = mergeRules(room.rules, {});
      const out = playKelasRound(rules, p.spins, bet, room.rigged_player_id, p.id, rng);
      const contrib = jackpotContribution(rules, bet);
      // Pot dibaca di bawah kunci meja, jadi dua putaran paralel tidak bisa memenangkan pot yang sama.
      const jackpotWin = out.jackpotHit ? room.jackpot_pot + contrib : 0;
      const newPot = out.jackpotHit ? 0 : room.jackpot_pot + contrib;

      const rr = await tx.query<{ pot: number; spins: number; bet_total: number; win_total: number; jackpot_in: number }>(
        `update peluang.rooms set
           jackpot_pot = $2::bigint,
           jackpot_in  = jackpot_in + $3::bigint,
           jackpot_out = jackpot_out + $4::bigint,
           spins       = spins + 1,
           bet_total   = bet_total + $5::bigint,
           win_total   = win_total + $6::bigint
         where id = $1
         returning jackpot_pot as pot, spins, bet_total, win_total, jackpot_in`,
        [room.id, newPot, contrib, jackpotWin, bet, out.win],
      );
      const agg = rr.rows[0];
      const total = out.win + jackpotWin;
      const isLdw = total > 0 && total < bet;
      const isNearMiss = out.scatterCount === 2;

      await tx.query(
        `insert into peluang.spins (room_id, player_id, bet, win, free_win, jackpot_in, jackpot_win, mode_used, grid, scatter_count, is_ldw, is_near_miss)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [room.id, p.id, bet, out.win, out.freeWin, contrib, jackpotWin, out.mode, JSON.stringify(out.grid), out.scatterCount, isLdw, isNearMiss],
      );

      const balance = p.balance - bet + total;
      const up = await tx.query<PlayerRow>(
        `update peluang.players set
           balance = $2::bigint, spins = spins + 1, bet_total = bet_total + $3::bigint, win_total = win_total + $4::bigint,
           jackpot_total = jackpot_total + $5, turnover_done = turnover_done + $3,
           win_count = win_count + $6, profit_count = profit_count + $7, ldw_count = ldw_count + $8,
           near_miss_count = near_miss_count + $9, bonus_round_count = bonus_round_count + $10,
           bait_spins_used = bait_spins_used + $11,
           bankrupt_at = case when $2::bigint < $12::bigint then coalesce(bankrupt_at, now()) else bankrupt_at end
         where id = $1 returning *`,
        [p.id, balance, bet, total, jackpotWin, total > 0 ? 1 : 0, total > bet ? 1 : 0, isLdw ? 1 : 0, isNearMiss ? 1 : 0, out.bonusRound ? 1 : 0, out.mode === 'bait' ? 1 : 0, MIN_BET],
      );
      return { out, jackpotWin, agg, player: up.rows[0], room };
    });

    this.pushPoint(res.room.id, [res.agg.spins, res.agg.bet_total - res.agg.win_total - res.agg.jackpot_in]);
    this.emit(res.room.id, 'spin');
    return {
      grid: res.out.grid,
      winLines: res.out.winLines,
      scatterCount: res.out.scatterCount,
      bonusRound: res.out.bonusRound,
      bet: bet as number,
      win: res.out.win,
      freeWin: res.out.freeWin,
      jackpotWin: res.jackpotWin,
      player: toPlayerState(res.player),
      jackpotPot: res.agg.pot,
    };
  }

  /**
   * Isi saldo lagi. Hanya boleh kalau saldo sudah kurang dari taruhan yang dipilih pemain
   * (taruhan tidak sah → taruhan terkecil Rp1.000), sesuai aturan "tombol muncul kalau saldo < taruhan".
   */
  async topup(token: unknown, bet?: unknown): Promise<PlayerState> {
    const need = isValidBet(bet) ? bet : MIN_BET;
    const res = await withTx(this.pool, async (tx) => {
      const { room, p } = await this.lockPlayer(tx, token);
      const rules = mergeRules(room.rules, {});
      if (!rules.topupEnabled) throw new ApiError(403, 'Bandar menutup isi saldo.');
      if (room.revealed) throw new ApiError(409, 'Mesin sedang dibongkar bandar.');
      if (p.cashed_out_at) throw new ApiError(409, 'Kamu sudah tarik saldo dan keluar dari meja.');
      if (p.balance >= need) throw new ApiError(409, 'Saldomu masih cukup untuk taruhan ini.');
      const amt = rules.topupAmount;
      await tx.query('insert into peluang.topups (room_id, player_id, amount) values ($1, $2, $3)', [room.id, p.id, amt]);
      const up = await tx.query<PlayerRow>(
        `update peluang.players set balance = balance + $2, debt = debt + $2, topup_count = topup_count + 1
         where id = $1 returning *`,
        [p.id, amt],
      );
      return { player: up.rows[0], roomId: room.id };
    });
    this.emit(res.roomId, 'players');
    return toPlayerState(res.player);
  }

  async cashout(token: unknown): Promise<PlayerState> {
    const res = await withTx(this.pool, async (tx) => {
      const { p } = await this.lockPlayer(tx, token);
      if (p.cashed_out_at) throw new ApiError(409, 'Kamu sudah tarik saldo.');
      if (p.turnover_done < p.turnover_required) {
        throw new ApiError(409, 'Syarat turnover belum terpenuhi. Saldo belum bisa ditarik.');
      }
      const up = await tx.query<PlayerRow>(
        'update peluang.players set cashed_out_at = now() where id = $1 returning *',
        [p.id],
      );
      return up.rows[0];
    });
    this.emit(res.room_id, 'players');
    return toPlayerState(res);
  }

  // ---------- tampilan ----------

  async me(token: unknown): Promise<{ player: PlayerState; room: RoomPublic }> {
    const { player, room } = await this.playerByToken(token);
    const state = toPlayerState(player);
    if (room.revealed) state.xray = await this.xrayFor(player, room);
    return { player: state, room: await this.roomPublic(room) };
  }

  private async xrayFor(p: PlayerRow, room: RoomRow): Promise<PlayerXray> {
    // Contoh LDW = kemenangan LDW terkecil (paling jelas "menang tapi rugi").
    const ex = await this.pool.query<{ bet: number; win: number }>(
      `select bet, win + jackpot_win as win from peluang.spins where player_id = $1 and is_ldw
       order by win + jackpot_win asc, id desc limit 1`,
      [p.id],
    );
    const mc = await this.pool.query<{ mode_used: MachineMode; n: number }>(
      'select mode_used, count(*)::int as n from peluang.spins where player_id = $1 group by mode_used',
      [p.id],
    );
    const modeCounts: Record<MachineMode, number> = { std: 0, bait: 0, tight: 0 };
    for (const row of mc.rows) modeCounts[row.mode_used] = row.n;
    return {
      betTotal: p.bet_total,
      winTotal: p.win_total,
      jackpotTotal: p.jackpot_total,
      profitCount: p.profit_count,
      ldwCount: p.ldw_count,
      nearMissCount: p.near_miss_count,
      bonusRoundCount: p.bonus_round_count,
      baitSpinsUsed: p.bait_spins_used,
      modeCounts,
      ldwExample: ex.rows[0] ?? null,
      isRiggedWinner: room.rigged_player_id === p.id,
    };
  }

  async roomPublic(room: RoomRow): Promise<RoomPublic> {
    const rules = mergeRules(room.rules, {});
    const out: RoomPublic = {
      code: room.code,
      machineName: MACHINE_NAME,
      open: room.status === 'open' && rules.joinOpen,
      revealed: room.revealed,
      jackpotPot: room.jackpot_pot,
      bonusEnabled: rules.bonusEnabled,
      bonusPct: rules.bonusPct,
      turnoverMult: rules.turnoverMult,
      startBalance: rules.startBalance,
      topupEnabled: rules.topupEnabled,
      topupAmount: rules.topupAmount,
    };
    if (room.revealed) {
      let riggedNickname: string | null = null;
      if (room.rigged_player_id) {
        const r = await this.pool.query<{ nickname: string }>('select nickname from peluang.players where id = $1', [room.rigged_player_id]);
        riggedNickname = r.rows[0]?.nickname ?? null;
      }
      out.secret = {
        mode: rules.mode,
        baitSpins: rules.baitSpins,
        jackpotOdds: rules.jackpotOdds,
        riggedOdds: rules.riggedOdds,
        jackpotPct: rules.jackpotPct,
        riggedNickname,
      };
    }
    return out;
  }

  async hostSnapshot(roomId: string, joinUrl: string, fakeRtp: number): Promise<HostSnapshot | null> {
    const room = await this.roomById(roomId);
    if (!room) return null;
    const pr = await this.pool.query<PlayerRow>(
      `select * from peluang.players where room_id = $1 order by balance desc, lower(nickname)`,
      [roomId],
    );
    const players = pr.rows;
    let debtTotal = room.removed_debt;
    let topupCount = room.removed_topups;
    let topupPlayers = 0;
    let fundedTotal = room.removed_funded;
    let balanceTotal = room.removed_balance;
    for (const p of players) {
      debtTotal += p.debt;
      topupCount += p.topup_count;
      if (p.topup_count > 0) topupPlayers++;
      fundedTotal += p.start_balance + p.bonus_balance + p.debt;
      balanceTotal += p.balance;
    }
    return {
      code: room.code,
      joinUrl: `${joinUrl}?meja=${room.code}`,
      rules: mergeRules(room.rules, {}),
      revealed: room.revealed,
      riggedPlayerId: room.rigged_player_id,
      jackpotPot: room.jackpot_pot,
      jackpotOut: room.jackpot_out,
      spins: room.spins,
      betTotal: room.bet_total,
      paidTotal: room.win_total + room.jackpot_out,
      houseProfit: room.bet_total - room.win_total - room.jackpot_in,
      fakeRtp,
      debtTotal,
      topupCount,
      topupPlayers,
      fundedTotal,
      balanceTotal,
      removedPlayers: room.removed_players,
      players: players.map((p) => ({
        id: p.id,
        nickname: p.nickname,
        balance: p.balance,
        spins: p.spins,
        betTotal: p.bet_total,
        winTotal: p.win_total,
        debt: p.debt,
        topupCount: p.topup_count,
        bankrupt: p.balance < MIN_BET && !p.cashed_out_at,
        cashedOut: Boolean(p.cashed_out_at),
      })),
      series: await this.seriesFor(roomId),
    };
  }

  // ---------- grafik laba bandar ----------

  private pushPoint(roomId: string, pt: Point): void {
    const s = this.series.get(roomId);
    if (!s) return; // kalau belum dimuat, seriesFor() akan membangunnya dari tabel spins
    s.push(pt);
    if (s.length > SERIES_CAP) this.series.set(roomId, thin(s));
  }

  async seriesFor(roomId: string, maxPoints = 240): Promise<Point[]> {
    let s = this.series.get(roomId);
    if (!s) {
      const r = await this.pool.query<{ n: number; profit: number }>(
        `select row_number() over (order by id) as n,
                sum(bet - win - jackpot_in) over (order by id) as profit
         from peluang.spins where room_id = $1 order by id`,
        [roomId],
      );
      s = [[0, 0], ...r.rows.map((x) => [x.n, x.profit] as Point)];
      while (s.length > SERIES_CAP) s = thin(s);
      this.series.set(roomId, s);
    }
    // Putaran paralel bisa selesai tidak berurutan; urutkan menurut nomor putaran meja.
    s.sort((a, b) => a[0] - b[0]);
    if (s.length <= maxPoints) return s.slice();
    const step = (s.length - 1) / (maxPoints - 1);
    const out: Point[] = [];
    for (let i = 0; i < maxPoints; i++) out.push(s[Math.round(i * step)]);
    return out;
  }
}

/** Jarangkan titik grafik jadi separuh (urut nomor putaran; titik pertama dan terakhir dipertahankan). */
function thin(s: Point[]): Point[] {
  s.sort((a, b) => a[0] - b[0]);
  const out = s.filter((_, i) => i % 2 === 0);
  if (out[out.length - 1] !== s[s.length - 1]) out.push(s[s.length - 1]);
  return out;
}

export function toPlayerState(p: PlayerRow): PlayerState {
  return {
    id: p.id,
    nickname: p.nickname,
    balance: p.balance,
    startBalance: p.start_balance,
    bonus: p.bonus_balance,
    turnoverRequired: p.turnover_required,
    turnoverDone: p.turnover_done,
    debt: p.debt,
    topupCount: p.topup_count,
    spins: p.spins,
    winCount: p.win_count,
    cashedOut: Boolean(p.cashed_out_at),
    bankrupt: p.balance < MIN_BET,
  };
}

export type { MachineMode };
