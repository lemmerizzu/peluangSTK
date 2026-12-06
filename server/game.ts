// Logika permainan Mode Kelas yang murni (tanpa database), supaya mudah diuji.
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { BETS, DEFAULT_RULES, type MachineMode, type RoomRules } from '../src/kelas/protocol';
import type { Rng } from '../src/lib/rng';
import {
  CONFIG_BAIT,
  CONFIG_STANDARD,
  CONFIG_TIGHT,
  buildStrips,
  playRound,
  type SlotConfig,
  type Sym,
} from '../src/lib/slot';

// [KODE INTI] RNG server dari crypto (bukan Math.random): 48 bit acak dibagi 2^48 → [0, 1).
export function cryptoRng(): Rng {
  return () => {
    const b = randomBytes(6);
    return b.readUIntBE(0, 6) / 2 ** 48;
  };
}

export const CONFIGS: Record<MachineMode, SlotConfig> = {
  std: CONFIG_STANDARD,
  bait: CONFIG_BAIT,
  tight: CONFIG_TIGHT,
};

const STRIPS: Record<MachineMode, Sym[][]> = {
  std: buildStrips(CONFIG_STANDARD),
  bait: buildStrips(CONFIG_BAIT),
  tight: buildStrips(CONFIG_TIGHT),
};

// [KODE INTI] Mode pancing: N putaran pertama tiap pemain memakai gulungan longgar (RTP > 100%),
// setelah itu otomatis diketatkan. Pemain tidak pernah diberi tahu kapan pergantiannya.
export function pickMode(rules: RoomRules, playerSpins: number): MachineMode {
  if (rules.mode === 'bait') return playerSpins < rules.baitSpins ? 'bait' : 'tight';
  return rules.mode;
}

// [KODE INTI] Jackpot progresif. Normal: tiap putaran peluang 1/jackpotOdds untuk semua pemain.
// Kalau bandar mengatur pemenang: hanya pemain itu yang bisa kena (1/riggedOdds), pemain lain 0.
export function jackpotChance(rules: RoomRules, riggedPlayerId: string | null, playerId: string): number {
  if (riggedPlayerId) return riggedPlayerId === playerId ? 1 / rules.riggedOdds : 0;
  return 1 / rules.jackpotOdds;
}

export function jackpotContribution(rules: RoomRules, bet: number): number {
  return Math.floor((bet * rules.jackpotPct) / 100);
}

export interface RoundOutcome {
  mode: MachineMode;
  grid: Sym[][];
  winLines: { line: number; count: number }[];
  scatterCount: number;
  bonusRound: boolean;
  win: number;
  freeWin: number;
  jackpotHit: boolean;
}

export function playKelasRound(
  rules: RoomRules,
  playerSpins: number,
  bet: number,
  riggedPlayerId: string | null,
  playerId: string,
  rng: Rng,
): RoundOutcome {
  const mode = pickMode(rules, playerSpins);
  const { base, total, free } = playRound(CONFIGS[mode], STRIPS[mode], bet, rng);
  const jackpotHit = rng() < jackpotChance(rules, riggedPlayerId, playerId);
  return {
    mode,
    grid: base.grid,
    winLines: base.lineWins.map((w) => ({ line: w.line, count: w.count })),
    scatterCount: base.scatterCount,
    bonusRound: base.triggered,
    win: Math.round(total),
    freeWin: Math.round(free),
    jackpotHit,
  };
}

export function isValidBet(bet: unknown): bet is number {
  return typeof bet === 'number' && (BETS as readonly number[]).includes(bet);
}

// Kode meja: 4 karakter tanpa yang mirip (tanpa 0/O/1/I).
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function randomRoomCode(): string {
  let s = '';
  for (let i = 0; i < 4; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return s;
}
export function normalizeCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().toUpperCase();
  return /^[A-HJ-NP-Z2-9]{4}$/.test(s) ? s : null;
}

/**
 * Nama samaran: 2–20 karakter, huruf/angka/spasi/_ . - saja (karakter HTML seperti < > & " ' ditolak).
 * Mengembalikan nama yang sudah dirapikan, atau pesan error.
 */
export function cleanNickname(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') return { ok: false, error: 'Isi nama samaran dulu.' };
  const v = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  // Hitung per code point (bukan per unit UTF-16) supaya sama dengan char_length() di Postgres.
  const len = [...v].length;
  if (len < 2) return { ok: false, error: 'Nama samaran minimal 2 karakter.' };
  if (len > 20) return { ok: false, error: 'Nama samaran maksimal 20 karakter.' };
  if (!/^[\p{L}\p{N} _.\-]+$/u.test(v)) {
    return { ok: false, error: 'Pakai huruf, angka, spasi, titik, minus, atau garis bawah saja.' };
  }
  return { ok: true, value: v };
}

export function newToken(): string {
  return randomBytes(24).toString('base64url');
}
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(v: unknown): v is string {
  return typeof v === 'string' && UUID_RE.test(v);
}

/** Gabungkan perubahan aturan dari bandar dengan batas yang masuk akal. */
export function mergeRules(cur: RoomRules, patch: Partial<RoomRules>): RoomRules {
  const out: RoomRules = { ...DEFAULT_RULES, ...cur };
  const clampInt = (v: unknown, lo: number, hi: number, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : fallback;
  if (patch.mode === 'std' || patch.mode === 'bait' || patch.mode === 'tight') out.mode = patch.mode;
  if (patch.baitSpins !== undefined) out.baitSpins = clampInt(patch.baitSpins, 0, 500, out.baitSpins);
  if (typeof patch.bonusEnabled === 'boolean') out.bonusEnabled = patch.bonusEnabled;
  if (patch.bonusPct !== undefined) out.bonusPct = clampInt(patch.bonusPct, 0, 300, out.bonusPct);
  if (patch.turnoverMult !== undefined) out.turnoverMult = clampInt(patch.turnoverMult, 0, 50, out.turnoverMult);
  if (patch.jackpotPct !== undefined) out.jackpotPct = clampInt(patch.jackpotPct, 0, 10, out.jackpotPct);
  if (patch.jackpotOdds !== undefined) out.jackpotOdds = clampInt(patch.jackpotOdds, 2, 1_000_000, out.jackpotOdds);
  if (patch.riggedOdds !== undefined) out.riggedOdds = clampInt(patch.riggedOdds, 1, 10_000, out.riggedOdds);
  if (typeof patch.topupEnabled === 'boolean') out.topupEnabled = patch.topupEnabled;
  if (patch.topupAmount !== undefined) out.topupAmount = clampInt(patch.topupAmount, 1000, 10_000_000, out.topupAmount);
  if (typeof patch.joinOpen === 'boolean') out.joinOpen = patch.joinOpen;
  return out;
}

// Ticker palsu: nama dan nominal acak. Sengaja TIDAK membaca data mesin sama sekali.
const NICK_HEADS = ['user', 'gacor', 'sultan', 'bos', 'raja', 'putri', 'hoki', 'maxwin', 'cuan', 'abang'];
export function fakeTicker(): { text: string; amount: string; rtpLive: number } {
  const head = NICK_HEADS[randomInt(NICK_HEADS.length)];
  const tail = String(randomInt(10, 100));
  // nominal Rp1,2 jt – Rp48,9 jt
  const tenths = randomInt(12, 490);
  const amount = `Rp${Math.floor(tenths / 10)},${tenths % 10} jt`;
  const rtpLive = randomInt(950, 990) / 10; // 95,0–98,9
  return { text: `${head}***${tail} menang`, amount, rtpLive };
}
