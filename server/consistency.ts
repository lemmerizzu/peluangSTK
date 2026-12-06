// [KODE INTI] Cek pembukuan meja: uang tidak boleh muncul atau hilang.
// Σ saldo pemain + laba bandar + pot jackpot = Σ (modal + bonus + isi saldo)
// dengan laba bandar = Σ taruhan − Σ kemenangan mesin − Σ kontribusi ke pot.
// Pemain yang dikeluarkan bandar ikut dihitung lewat kolom removed_* di meja: saldo yang dia bawa keluar
// masuk ke sisi kiri, modal + bonus + isi saldonya ke sisi kanan, putaran/taruhan/menangnya ke cek tambahan.
import type pg from 'pg';

export interface Consistency {
  ok: boolean;
  balanceTotal: number;
  houseProfit: number;
  pot: number;
  startTotal: number;
  bonusTotal: number;
  topupTotal: number;
  removedPlayers: number;
  removedBalance: number;
  removedFunded: number;
  lhs: number;
  rhs: number;
  checks: { name: string; ok: boolean }[];
}

export async function checkConsistency(pool: pg.Pool, roomId: string): Promise<Consistency> {
  const r = await pool.query(
    `select
       (select row_to_json(x) from (select spins, bet_total, win_total, jackpot_in, jackpot_out, jackpot_pot,
                 removed_players, removed_funded, removed_balance, removed_debt, removed_spins, removed_bet,
                 removed_win, removed_jackpot_win from peluang.rooms where id = $1) x) as room,
       (select row_to_json(x) from (
          select coalesce(sum(balance),0)::bigint as balance, coalesce(sum(start_balance),0)::bigint as start,
                 coalesce(sum(bonus_balance),0)::bigint as bonus, coalesce(sum(debt),0)::bigint as debt,
                 coalesce(sum(bet_total),0)::bigint as bet, coalesce(sum(win_total),0)::bigint as win,
                 coalesce(sum(jackpot_total),0)::bigint as jp, coalesce(sum(spins),0)::bigint as spins
          from peluang.players where room_id = $1) x) as players,
       (select row_to_json(x) from (
          select count(*)::bigint as n, coalesce(sum(bet),0)::bigint as bet, coalesce(sum(win),0)::bigint as win,
                 coalesce(sum(jackpot_in),0)::bigint as jin, coalesce(sum(jackpot_win),0)::bigint as jwin
          from peluang.spins where room_id = $1) x) as spins,
       (select coalesce(sum(amount),0)::bigint from peluang.topups where room_id = $1) as topups`,
    [roomId],
  );
  const { room, players: p, spins: s, topups } = r.rows[0] as {
    room: {
      spins: number; bet_total: number; win_total: number; jackpot_in: number; jackpot_out: number; jackpot_pot: number;
      removed_players: number; removed_funded: number; removed_balance: number; removed_debt: number;
      removed_spins: number; removed_bet: number; removed_win: number; removed_jackpot_win: number;
    };
    players: { balance: number; start: number; bonus: number; debt: number; bet: number; win: number; jp: number; spins: number };
    spins: { n: number; bet: number; win: number; jin: number; jwin: number };
    topups: number;
  };
  const houseProfit = room.bet_total - room.win_total - room.jackpot_in;
  const rm = room;
  const lhs = Number(p.balance) + rm.removed_balance + houseProfit + room.jackpot_pot;
  const rhs = Number(p.start) + Number(p.bonus) + Number(topups) + rm.removed_funded;
  const checks = [
    { name: 'jumlah putaran', ok: Number(s.n) + rm.removed_spins === room.spins && Number(p.spins) + rm.removed_spins === room.spins },
    { name: 'total taruhan', ok: Number(s.bet) + rm.removed_bet === room.bet_total && Number(p.bet) + rm.removed_bet === room.bet_total },
    { name: 'kemenangan', ok: Number(s.win) + Number(s.jwin) === Number(p.win) && Number(s.win) + rm.removed_win === room.win_total },
    { name: 'pot jackpot', ok: room.jackpot_in - room.jackpot_out === room.jackpot_pot && Number(s.jwin) + rm.removed_jackpot_win === room.jackpot_out },
    { name: 'isi saldo = utang', ok: Number(topups) === Number(p.debt) },
  ];
  return {
    ok: lhs === rhs && checks.every((c) => c.ok),
    balanceTotal: Number(p.balance),
    houseProfit,
    pot: room.jackpot_pot,
    startTotal: Number(p.start),
    bonusTotal: Number(p.bonus),
    topupTotal: Number(topups),
    removedPlayers: rm.removed_players,
    removedBalance: rm.removed_balance,
    removedFunded: rm.removed_funded,
    lhs,
    rhs,
    checks,
  };
}
