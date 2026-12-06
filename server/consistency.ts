// [KODE INTI] Cek pembukuan meja: uang tidak boleh muncul atau hilang.
// Σ saldo pemain + laba bandar + pot jackpot = Σ (modal + bonus + isi saldo)
// dengan laba bandar = Σ taruhan − Σ kemenangan mesin − Σ kontribusi ke pot.
import type pg from 'pg';

export interface Consistency {
  ok: boolean;
  balanceTotal: number;
  houseProfit: number;
  pot: number;
  startTotal: number;
  bonusTotal: number;
  topupTotal: number;
  lhs: number;
  rhs: number;
  checks: { name: string; ok: boolean }[];
}

export async function checkConsistency(pool: pg.Pool, roomId: string): Promise<Consistency> {
  const r = await pool.query(
    `select
       (select row_to_json(x) from (select spins, bet_total, win_total, jackpot_in, jackpot_out, jackpot_pot from peluang.rooms where id = $1) x) as room,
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
    room: { spins: number; bet_total: number; win_total: number; jackpot_in: number; jackpot_out: number; jackpot_pot: number };
    players: { balance: number; start: number; bonus: number; debt: number; bet: number; win: number; jp: number; spins: number };
    spins: { n: number; bet: number; win: number; jin: number; jwin: number };
    topups: number;
  };
  const houseProfit = room.bet_total - room.win_total - room.jackpot_in;
  const lhs = p.balance + houseProfit + room.jackpot_pot;
  const rhs = p.start + p.bonus + Number(topups);
  const checks = [
    { name: 'jumlah putaran', ok: Number(s.n) === room.spins && Number(p.spins) === room.spins },
    { name: 'total taruhan', ok: Number(s.bet) === room.bet_total && Number(p.bet) === room.bet_total },
    { name: 'kemenangan', ok: Number(s.win) + Number(s.jwin) === Number(p.win) && Number(s.win) === room.win_total },
    { name: 'pot jackpot', ok: room.jackpot_in - room.jackpot_out === room.jackpot_pot && Number(s.jwin) === room.jackpot_out },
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
    lhs,
    rhs,
    checks,
  };
}
