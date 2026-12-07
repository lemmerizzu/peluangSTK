// Kontrak data antara server Mode Kelas (server/**) dan layar /main + /bandar.
// Hanya tipe dan konstanta; tidak ada kode yang bergantung pada Node atau browser.
import type { Sym } from '../lib/slot';

export type MachineMode = 'std' | 'bait' | 'tight';

export interface RoomRules {
  /** std = RTP ~96%, bait = pancing N putaran lalu ketat, tight = RTP ~85% */
  mode: MachineMode;
  /** jumlah putaran pertama tiap pemain yang memakai CONFIG_BAIT (mode bait) */
  baitSpins: number;
  bonusEnabled: boolean;
  /** persen bonus dari modal awal (100 = Rp100.000 jadi Rp200.000) */
  bonusPct: number;
  /** syarat turnover = turnoverMult × (modal + bonus) */
  turnoverMult: number;
  /** persen tiap taruhan yang masuk pot jackpot (diambil dari bagian bandar) */
  jackpotPct: number;
  /** peluang jackpot normal: 1 / jackpotOdds per putaran */
  jackpotOdds: number;
  /** peluang jackpot pemain yang diatur bandar: 1 / riggedOdds per putaran */
  riggedOdds: number;
  topupEnabled: boolean;
  topupAmount: number;
  startBalance: number;
  /** pemain baru masih boleh masuk */
  joinOpen: boolean;
}

export const DEFAULT_RULES: RoomRules = {
  mode: 'bait',
  baitSpins: 30,
  bonusEnabled: true,
  bonusPct: 100,
  turnoverMult: 10,
  jackpotPct: 1,
  jackpotOdds: 1500,
  riggedOdds: 40,
  topupEnabled: true,
  topupAmount: 100_000,
  startBalance: 100_000,
  joinOpen: true,
};

export const BETS = [1000, 2000, 5000, 10000, 20000, 50000, 100000] as const;
export const DEFAULT_BET = 2000;
export const MIN_SPIN_INTERVAL_MS = 250;
export const MACHINE_NAME = 'Petir Emas';

/** Info meja yang boleh dilihat siapa saja yang tahu kodenya. */
export interface RoomPublic {
  code: string;
  machineName: string;
  open: boolean;
  revealed: boolean;
  jackpotPot: number;
  bonusEnabled: boolean;
  bonusPct: number;
  turnoverMult: number;
  startBalance: number;
  topupEnabled: boolean;
  topupAmount: number;
  /** hanya diisi setelah Bongkar */
  secret?: RevealSecret;
}

export interface RevealSecret {
  mode: MachineMode;
  baitSpins: number;
  jackpotOdds: number;
  riggedOdds: number;
  jackpotPct: number;
  /** nama pemain yang diatur jadi pemenang jackpot, atau null kalau tidak diatur */
  riggedNickname: string | null;
}

export interface PlayerState {
  id: string;
  nickname: string;
  balance: number;
  startBalance: number;
  bonus: number;
  turnoverRequired: number;
  turnoverDone: number;
  debt: number;
  topupCount: number;
  spins: number;
  winCount: number;
  cashedOut: boolean;
  bankrupt: boolean;
  /** angka di bawah ini hanya dikirim setelah Bongkar */
  xray?: PlayerXray;
}

export interface PlayerXray {
  betTotal: number;
  winTotal: number;
  jackpotTotal: number;
  profitCount: number;
  ldwCount: number;
  nearMissCount: number;
  bonusRoundCount: number;
  baitSpinsUsed: number;
  /** berapa putaran dia mainkan di tiap mode mesin (untuk RTP mesin campuran) */
  modeCounts: Record<MachineMode, number>;
  /** contoh LDW nyata dari riwayatnya: kemenangan terkecil di bawah taruhan */
  ldwExample: { bet: number; win: number } | null;
  isRiggedWinner: boolean;
}

export interface MeResponse {
  player: PlayerState;
  room: RoomPublic;
}

export interface SpinResponse {
  grid: Sym[][]; // grid[reel][row]
  winLines: { line: number; count: number }[];
  scatterCount: number;
  bonusRound: boolean;
  bet: number;
  /** kemenangan mesin (termasuk free spin), belum termasuk jackpot */
  win: number;
  freeWin: number;
  jackpotWin: number;
  player: PlayerState;
  jackpotPot: number;
}

export interface TickerEvent {
  text: string;
  amount: string;
  rtpLive: number;
}

export interface HostPlayerRow {
  id: string;
  nickname: string;
  balance: number;
  spins: number;
  betTotal: number;
  winTotal: number;
  debt: number;
  topupCount: number;
  bankrupt: boolean;
  cashedOut: boolean;
}

export interface HostSnapshot {
  code: string;
  joinUrl: string;
  rules: RoomRules;
  revealed: boolean;
  riggedPlayerId: string | null;
  jackpotPot: number;
  jackpotOut: number;
  spins: number;
  betTotal: number;
  /** kemenangan mesin + jackpot yang sudah dibayar */
  paidTotal: number;
  houseProfit: number;
  fakeRtp: number;
  debtTotal: number;
  topupCount: number;
  topupPlayers: number;
  /** modal + bonus + isi saldo semua pemain, termasuk yang dikeluarkan (untuk cek konsistensi) */
  fundedTotal: number;
  balanceTotal: number;
  /** pemain yang dikeluarkan bandar (datanya sudah dihapus, jejak uangnya tetap dihitung) */
  removedPlayers: number;
  players: HostPlayerRow[];
  /** laba bandar kumulatif: [nomor putaran, laba] */
  series: [number, number][];
}

export type ApiError = { error: string };
