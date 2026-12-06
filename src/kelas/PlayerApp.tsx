// Layar pemain /main (HP): masuk meja → mesin slot → X-ray setelah bandar menekan Bongkar.
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ALL_SYMS, PAYLINES, type Sym } from '../lib/slot';
import { api, HttpError, prefersReducedMotion, sleep, useLiveStream } from './api';
import { num, pct, rp, rpSigned } from './format';
import {
  BETS,
  DEFAULT_BET,
  MACHINE_NAME,
  MIN_SPIN_INTERVAL_MS,
  type MeResponse,
  type PlayerState,
  type RoomPublic,
  type SpinResponse,
  type TickerEvent,
} from './protocol';
import { Icon, SymIcon } from './Symbols';
import { XrayCards } from './Xray';

const STORE_KEY = 'peluangstk.kelas';
interface Saved {
  token: string;
  code: string;
}
const loadSaved = (): Saved | null => {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null') as Saved | null;
    return s && typeof s.token === 'string' ? s : null;
  } catch {
    return null;
  }
};

export default function PlayerApp() {
  const [saved, setSaved] = useState<Saved | null>(loadSaved);
  const [boot, setBoot] = useState<MeResponse & { ticker: TickerEvent | null } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!saved || boot) return;
    let alive = true;
    api<MeResponse & { ticker: TickerEvent | null }>('/api/me', { token: saved.token })
      .then((r) => alive && setBoot(r))
      .catch((e: HttpError) => {
        if (!alive) return;
        if (e.status === 401) {
          localStorage.removeItem(STORE_KEY);
          setSaved(null);
          setNotice(e.message);
        } else setNotice(e.message);
      });
    return () => {
      alive = false;
    };
  }, [saved, boot]);

  const leave = useCallback((msg: string | null) => {
    localStorage.removeItem(STORE_KEY);
    setSaved(null);
    setBoot(null);
    setNotice(msg);
  }, []);

  if (saved && boot) return <Machine token={saved.token} initial={boot} onLeave={leave} />;
  if (saved && !notice) return <div className="k-page k-center" aria-busy="true">Menyambung ke meja…</div>;
  return (
    <Join
      notice={notice}
      lastCode={saved?.code}
      onJoined={(s, me) => {
        localStorage.setItem(STORE_KEY, JSON.stringify(s));
        setNotice(null);
        setBoot(me);
        setSaved(s);
      }}
    />
  );
}

// ---------------------------------------------------------------- Join

function Join({ notice, lastCode, onJoined }: { notice: string | null; lastCode?: string; onJoined: (s: Saved, me: MeResponse & { ticker: TickerEvent | null }) => void }) {
  const initialCode = useMemo(() => {
    const q = new URLSearchParams(window.location.search).get('meja');
    return cleanCode(q ?? lastCode ?? '').code;
  }, [lastCode]);
  const [code, setCode] = useState(initialCode);
  const [nick, setNick] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ field: 'code' | 'nick' | 'form'; msg: string } | null>(null);
  const [room, setRoom] = useState<RoomPublic | null>(null);

  useEffect(() => {
    if (code.length !== 4) {
      setRoom(null);
      return;
    }
    let alive = true;
    api<{ room: RoomPublic }>(`/api/room/${encodeURIComponent(code)}`)
      .then((r) => alive && setRoom(r.room))
      .catch(() => alive && setRoom(null));
    return () => {
      alive = false;
    };
  }, [code]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (code.length !== 4) return setErr({ field: 'code', msg: 'Kode meja 4 karakter. Lihat di layar proyektor.' });
    if (nick.trim().length < 2) return setErr({ field: 'nick', msg: 'Nama samaran minimal 2 karakter.' });
    setBusy(true);
    setErr(null);
    try {
      const r = await api<MeResponse & { token: string; ticker: TickerEvent | null }>('/api/join', {
        body: { code, nickname: nick },
      });
      onJoined({ token: r.token, code: r.room.code }, r);
    } catch (e) {
      const he = e as HttpError;
      const field = he.status === 404 || (he.status === 400 && /kode/i.test(he.message)) ? 'code' : he.status === 409 || he.status === 400 ? 'nick' : 'form';
      setErr({ field, msg: he.message });
    } finally {
      setBusy(false);
    }
  };

  const bonusPct = room ? room.bonusPct : 100;
  const start = room ? room.startBalance : 100_000;
  const showBonus = room ? room.bonusEnabled && room.bonusPct > 0 : true;

  return (
    <div className="k-page k-join">
      <div className="k-join-top">
        <p className="k-brand">PeluangSTK · Mode Kelas</p>
        {code.length === 4 && <span className="k-muted k-small">Meja {code}</span>}
      </div>
      <div className="k-stack-8">
        <h1 className="k-h1">Masuk ke meja {MACHINE_NAME}</h1>
        <p className="k-lead">Bandarnya teman sekelasmu. Kamu dapat saldo virtual, dia yang mengatur mesinnya.</p>
      </div>

      {notice && (
        <p className="k-alert" role="status">
          {notice}
        </p>
      )}

      {showBonus && (
        <div className="k-bonus-banner">
          <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true" style={{ flex: 'none' }}>
            <path d="M13.5 2 4.5 14h6.6L9.8 22 19.5 9.5h-6.7z" fill="var(--on-gold)" />
          </svg>
          <div>
            <p className="k-bonus-title">Bonus member baru {bonusPct}%</p>
            <p className="k-bonus-sub">
              Saldo {rp(start)} jadi {rp(start + Math.floor((start * bonusPct) / 100))}. Syarat dan ketentuan berlaku.
            </p>
          </div>
        </div>
      )}

      <form className="k-form" onSubmit={submit} noValidate>
        <div className="k-field">
          <label className="k-label" htmlFor="k-kode">
            Kode meja
          </label>
          <input
            id="k-kode"
            className="k-input k-input-code"
            value={code}
            onChange={(e) => {
              const c = cleanCode(e.target.value);
              setCode(c.code);
              if (c.dropped) setErr({ field: 'code', msg: 'Kode meja tidak memakai 0, O, 1, atau I. Cek lagi hurufnya di layar proyektor.' });
              else if (err?.field === 'code') setErr(null);
            }}
            inputMode="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={err?.field === 'code'}
            aria-describedby={err?.field === 'code' ? 'err-code' : undefined}
          />
          {err?.field === 'code' && (
            <span id="err-code" className="k-err" role="alert">
              {err.msg}
            </span>
          )}
          {room && !room.open && (
            <span className="k-err" role="alert">
              Meja ini sedang ditutup bandar.
            </span>
          )}
        </div>
        <div className="k-field">
          <label className="k-label" htmlFor="k-nama">
            Nama samaran
          </label>
          <input
            id="k-nama"
            className="k-input"
            value={nick}
            maxLength={20}
            placeholder="misal: kancil88"
            onChange={(e) => {
              setNick(e.target.value);
              if (err?.field === 'nick') setErr(null);
            }}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={err?.field === 'nick'}
            aria-describedby="nick-help"
          />
          {err?.field === 'nick' ? (
            <span id="nick-help" className="k-err" role="alert">
              {err.msg}
            </span>
          ) : (
            <span id="nick-help" className="k-help">
              Nama ini muncul di layar proyektor. Jangan pakai nama asli.
            </span>
          )}
        </div>
        {err?.field === 'form' && (
          <p className="k-err" role="alert">
            {err.msg}
          </p>
        )}
        <button className="k-btn-gold" type="submit" disabled={busy}>
          {busy ? 'Masuk…' : 'Masuk meja'}
        </button>
      </form>

      <p className="k-footnote">Simulasi kelas tanpa uang asli. Data pemain dihapus setelah kelas selesai.</p>
    </div>
  );
}

// ---------------------------------------------------------------- Machine

/** Kode meja hanya memakai huruf/angka yang tidak mirip: tanpa 0, O, 1, I. */
function cleanCode(raw: string): { code: string; dropped: boolean } {
  const up = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const code = up.replace(/[01OI]/g, '').slice(0, 4);
  return { code, dropped: /[01OI]/.test(up) };
}

// Simbol acak HANYA untuk animasi gulungan yang masih berputar; hasil sebenarnya dari server.
const randomSym = (): Sym => ALL_SYMS[Math.floor(Math.random() * ALL_SYMS.length)];
const randomCol = (): Sym[] => [randomSym(), randomSym(), randomSym()];
const ALL_STOPPED = [true, true, true, true, true];
const NONE_STOPPED = [false, false, false, false, false];
const START_GRID: Sym[][] = [
  ['BOLT', 'CHERRY', 'LEMON'],
  ['GEM', 'CHERRY', 'BOLT'],
  ['CROWN', 'CHERRY', 'STAR'],
  ['STAR', 'SEVEN', 'CROWN'],
  ['LEMON', 'GEM', 'BELL'],
];

interface WinFlash {
  amount: number;
  jackpot: number;
  bonusRound: boolean;
}

function Machine({ token, initial, onLeave }: { token: string; initial: MeResponse & { ticker: TickerEvent | null }; onLeave: (msg: string | null) => void }) {
  const [player, setPlayer] = useState<PlayerState>(initial.player);
  const [room, setRoom] = useState<RoomPublic>(initial.room);
  const [ticker, setTicker] = useState<TickerEvent | null>(initial.ticker);
  const [bet, setBet] = useState<number>(DEFAULT_BET);
  const [grid, setGrid] = useState<Sym[][]>(START_GRID);
  const [stopped, setStoppedState] = useState<boolean[]>(ALL_STOPPED);
  const [tease, setTease] = useState(false);
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [flash, setFlash] = useState<WinFlash | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [auto, setAuto] = useState(false);
  const [autoLeft, setAutoLeft] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmCashout, setConfirmCashout] = useState(false);
  const autoRef = useRef(false);
  const stoppedRef = useRef<boolean[]>(ALL_STOPPED);
  const lastStartRef = useRef(0);
  const setStopped = (v: boolean[]) => {
    stoppedRef.current = v;
    setStoppedState(v);
  };
  const revealedRef = useRef(room.revealed);
  const balanceRef = useRef(player.balance);
  const betRef = useRef(bet);
  revealedRef.current = room.revealed;
  balanceRef.current = player.balance;
  betRef.current = bet;

  const refreshMe = useCallback(async () => {
    try {
      const r = await api<MeResponse>('/api/me', { token });
      setPlayer(r.player);
      setRoom(r.room);
    } catch (e) {
      if ((e as HttpError).status === 401) onLeave((e as HttpError).message);
    }
  }, [token, onLeave]);

  const onRoom = useCallback(
    (data: unknown) => {
      const r = data as RoomPublic;
      setRoom((prev) => {
        // Bongkar baru menyala atau padam: ambil data pribadi (X-ray) dari server.
        if (prev.revealed !== r.revealed) void refreshMe();
        return { ...r, secret: r.secret ?? (r.revealed ? prev.secret : undefined) };
      });
      if (r.revealed) {
        autoRef.current = false;
        setAuto(false);
      }
    },
    [refreshMe],
  );

  const live = useLiveStream(
    `/api/stream?room=${encodeURIComponent(room.code)}`,
    {
      room: onRoom,
      ticker: (d) => setTicker(d as TickerEvent),
      reset: () => onLeave('Bandar membuka meja baru. Masuk lagi dengan kode yang baru.'),
      kicked: (d) => {
        if ((d as { playerId?: string } | null)?.playerId === player.id) {
          autoRef.current = false;
          onLeave('Bandar mengeluarkanmu dari meja. Saldo dan putaranmu sudah dihapus.');
        }
      },
    },
    () => {
      api<{ room: RoomPublic; ticker: TickerEvent }>(`/api/room/${room.code}`)
        .then((r) => {
          onRoom(r.room);
          setTicker(r.ticker);
        })
        .catch((e: HttpError) => {
          if (e.status === 404) onLeave('Bandar membuka meja baru. Masuk lagi dengan kode yang baru.');
        });
    },
  );

  // X-ray butuh angka pribadi; ambil sekali saat halaman dibuka dalam keadaan terbongkar.
  useEffect(() => {
    if (room.revealed && !player.xray) void refreshMe();
  }, [room.revealed, player.xray, refreshMe]);

  // [KODE INTI] Satu putaran di HP: minta hasil ke server (server yang mengacak), lalu animasikan
  // gulungan berhenti berurutan dari kiri. HP tidak pernah menentukan hasil. Gulungan yang sudah berhenti
  // langsung memakai simbol akhirnya; hanya gulungan yang masih berputar yang diacak untuk animasi.
  const spinOnce = useCallback(
    async (fast: boolean): Promise<boolean> => {
      setMsg(null);
      setFlash(null);
      setWinCells(new Set());
      const reduce = prefersReducedMotion();
      setSpinning(true);
      let anim: number | null = null;
      const stopAnim = () => {
        if (anim !== null) window.clearInterval(anim);
        anim = null;
      };
      if (!reduce) {
        setStopped(NONE_STOPPED);
        anim = window.setInterval(() => setGrid((g) => g.map((col, r) => (stoppedRef.current[r] ? col : randomCol()))), 70);
      }
      const t0 = performance.now();
      let res: SpinResponse | null = null;
      // Server membatasi 1 putaran per 250 ms per pemain. HP menjaga jarak antar-awal permintaan
      // ≥ 260 ms (penting saat animasi dimatikan), dan kalau tetap kena 429, menunggu lalu mencoba lagi.
      for (let attempt = 0; attempt < 4 && !res; attempt++) {
        const gap = MIN_SPIN_INTERVAL_MS + 10 - (performance.now() - lastStartRef.current);
        if (gap > 0) await sleep(gap);
        lastStartRef.current = performance.now();
        try {
          res = await api<SpinResponse>('/api/spin', { token, body: { bet: betRef.current } });
        } catch (e) {
          const he = e as HttpError;
          if (he.status === 429 && attempt < 3) continue;
          stopAnim();
          setStopped(ALL_STOPPED);
          setSpinning(false);
          if (he.status === 401) onLeave(he.message);
          else setMsg(he.message);
          if (he.status === 409) void refreshMe();
          return false;
        }
      }
      if (!res) return false;
      if (!reduce) {
        const base = fast ? 160 : 420;
        const step = fast ? 70 : 180;
        // Near miss: kalau dua gulungan berpetir sudah berhenti, gulungan sisanya berputar lebih lama.
        // Jeda tambahan ini meniru trik mesin sungguhan; X-ray menjelaskannya setelah Bongkar.
        const teaseMs = fast ? 260 : 700;
        const finalGrid = res.grid;
        let extra = 0;
        let boltReels = 0;
        let teased = false;
        for (let i = 0; i < 5; i++) {
          const wait = base + i * step + extra - (performance.now() - t0);
          if (wait > 0) await sleep(wait);
          const col = finalGrid[i];
          setGrid((g) => g.map((c, r) => (r === i ? col : c)));
          setStopped(stoppedRef.current.map((v, r) => v || r === i));
          if (col.includes('BOLT')) boltReels++;
          if (!teased && boltReels === 2 && i < 4) {
            teased = true;
            extra += teaseMs;
            setTease(true);
          }
        }
        stopAnim();
        setTease(false);
      }
      setGrid(res.grid);
      setStopped(ALL_STOPPED);
      setPlayer(res.player);
      const pot = res.jackpotPot;
      setRoom((r) => ({ ...r, jackpotPot: pot }));
      const cells = new Set<string>();
      for (const w of res.winLines) for (let i = 0; i < w.count; i++) cells.add(`${i}:${PAYLINES[w.line][i]}`);
      setWinCells(cells);
      const total = res.win + res.jackpotWin;
      // Lampu MENANG menyala untuk semua kemenangan, termasuk yang di bawah taruhan (LDW).
      if (total > 0) setFlash({ amount: total, jackpot: res.jackpotWin, bonusRound: res.bonusRound });
      setSpinning(false);
      if (total > 0) await sleep(fast ? 650 : 1200);
      else await sleep(fast ? 120 : 250);
      setFlash(null);
      return true;
    },
    [token, onLeave, refreshMe],
  );

  const runAuto = useCallback(async () => {
    autoRef.current = true;
    setAuto(true);
    for (let i = 0; i < 100; i++) {
      if (!autoRef.current || revealedRef.current || balanceRef.current < betRef.current) break;
      setAutoLeft(100 - i);
      const ok = await spinOnce(true);
      if (!ok) break;
    }
    autoRef.current = false;
    setAuto(false);
    setAutoLeft(0);
  }, [spinOnce]);

  const toggleAuto = () => {
    if (auto) {
      autoRef.current = false;
      setAuto(false);
    } else void runAuto();
  };

  const topup = async () => {
    setMsg(null);
    try {
      const r = await api<{ player: PlayerState }>('/api/topup', { token, body: { bet } });
      setPlayer(r.player);
    } catch (e) {
      setMsg((e as HttpError).message);
    }
  };

  const cashout = async () => {
    setMsg(null);
    setConfirmCashout(false);
    try {
      const r = await api<{ player: PlayerState }>('/api/cashout', { token, body: {} });
      setPlayer(r.player);
    } catch (e) {
      setMsg((e as HttpError).message);
    }
  };

  const revealed = room.revealed;
  const canTopup = room.topupEnabled && !revealed && !player.cashedOut && player.balance < bet;
  const turnoverMet = player.turnoverDone >= player.turnoverRequired;
  const funded = player.startBalance + player.bonus + player.debt;
  const net = player.balance - funded;
  const betIdx = BETS.indexOf(bet as (typeof BETS)[number]);
  const controlsOff = revealed || player.cashedOut;

  return (
    <div className="k-page k-machine">
      <header className="k-mhead">
        <div className="k-mtitle">
          <h1 className="k-h2">Mesin {MACHINE_NAME}</h1>
          <p className="k-muted k-small">
            {player.nickname} · Meja {room.code}
          </p>
        </div>
        <div className="k-saldo" aria-live={auto ? 'off' : 'polite'}>
          <p className="k-saldo-label">Saldo</p>
          <p className="k-saldo-val">{rp(player.balance)}</p>
        </div>
      </header>

      {!live && (
        <p className="k-conn" role="status">
          Koneksi terputus, mencoba lagi…
        </p>
      )}

      <div className={`k-tickrow${revealed ? ' is-struck' : ''}`}>
        <div className="k-ticker" role="marquee" aria-label={revealed ? 'Ticker pemenang palsu' : 'Ticker pemenang'}>
          {ticker ? (
            <>
              {ticker.text} <b>{ticker.amount}</b>
            </>
          ) : (
            'Memuat…'
          )}
        </div>
        <div className="k-rtplive">RTP LIVE {ticker ? pct(ticker.rtpLive / 100) : '97,8%'}</div>
      </div>
      <p className="k-jackpot">
        Jackpot <b>{rp(room.jackpotPot)}</b>
      </p>

      <div className="k-frame">
        <div className={`k-grid${revealed ? ' mm-dark is-xray' : ''}${tease ? ' is-tease' : ''}`} role="img" aria-label={spinning ? 'Gulungan berputar' : gridLabel(grid)}>
          {[0, 1, 2].map((row) =>
            grid.map((col, reel) => {
              const s = col[row];
              const isWin = !revealed && stopped[reel] && winCells.has(`${reel}:${row}`);
              const isScatterX = revealed && s === 'BOLT';
              return (
                <div
                  key={`${reel}-${row}`}
                  className={`k-cell${isWin ? ' is-win' : ''}${isScatterX ? ' is-scatter' : ''}${!stopped[reel] ? ' is-spin' : ''}`}
                >
                  <SymIcon sym={s} decorative />
                </div>
              );
            }),
          )}
        </div>
        {flash && (
          <div className="k-winflash" role="status">
            <p className="k-winflash-big">{flash.jackpot > 0 ? 'JACKPOT!' : 'MENANG!'}</p>
            <p className="k-winflash-amt">{rp(flash.amount)}</p>
            {flash.bonusRound && <p className="k-winflash-sub">Bonus 10 putaran gratis ×2</p>}
          </div>
        )}
      </div>

      <div className="k-mid">
        {player.cashedOut && (
          <p className="k-alert" role="status">
            Kamu sudah tarik saldo dan keluar dengan {rp(player.balance)}.
          </p>
        )}
        {msg && (
          <p className="k-alert" role="alert">
            {msg}
          </p>
        )}

        {player.bonus > 0 && player.turnoverRequired > 0 && !revealed && (
          <section className="k-bonusinfo" aria-label="Bonus member baru">
            <div className="k-row-between">
              <p className="k-small">
                Bonus <b>{rp(player.bonus)}</b> terkunci sampai turnover terpenuhi
              </p>
            </div>
            <div className="k-progress" role="progressbar" aria-valuemin={0} aria-valuemax={player.turnoverRequired} aria-valuenow={Math.min(player.turnoverDone, player.turnoverRequired)} aria-label="Progres turnover">
              <span style={{ width: `${Math.min(100, (player.turnoverDone / player.turnoverRequired) * 100)}%` }} />
            </div>
            <p className="k-small k-muted">
              Turnover {rp(player.turnoverDone)} dari {rp(player.turnoverRequired)}
            </p>
          </section>
        )}

        <div className="k-actions">
          {canTopup && (
            <button className="k-btn-gold k-btn-md" onClick={topup}>
              <Icon name="wallet" />
              Isi saldo lagi {rp(room.topupAmount)}
            </button>
          )}
          {!player.cashedOut && !revealed && (
            confirmCashout ? (
              <div className="k-confirm">
                <p className="k-small">Tarik {rp(player.balance)} dan keluar dari meja?</p>
                <div className="k-row-gap">
                  <button className="k-btn-ghost" onClick={() => setConfirmCashout(false)}>
                    Batal
                  </button>
                  <button className="k-btn-gold k-btn-md" onClick={cashout}>
                    Ya, tarik saldo
                  </button>
                </div>
              </div>
            ) : (
              <button
                className="k-btn-ghost"
                aria-disabled={!turnoverMet}
                onClick={() => (turnoverMet ? setConfirmCashout(true) : setMsg(`Tarik saldo terkunci. Penuhi turnover ${rp(player.turnoverRequired)} dulu.`))}
              >
                <Icon name={turnoverMet ? 'unlock' : 'lock'} />
                Tarik saldo
              </button>
            )
          )}
        </div>

        {revealed ? (
          player.xray && room.secret ? (
            <XrayCards player={player} room={room} />
          ) : (
            <p className="k-muted">Membuka isi mesin…</p>
          )
        ) : (
          <section className="k-locked" aria-label="Penjelasan">
            <Icon name="lock" size={22} strokeWidth={2.2} />
            <p>
              Putar sesukamu. Saat bandar menekan <b className="k-xray-word">Bongkar</b>, layar ini berubah jadi X-ray dan
              penjelasannya terbuka dengan angka dari putaranmu sendiri.
            </p>
          </section>
        )}
      </div>

      <div className={`k-controls${controlsOff ? ' is-static' : ''}`}>
        {!controlsOff && (
        <div className="k-ctlrow">
          <button className="k-round" aria-label="Kurangi taruhan" disabled={controlsOff || auto || betIdx <= 0} onClick={() => setBet(BETS[Math.max(0, betIdx - 1)])}>
            <Icon name="minus" size={18} strokeWidth={2.6} />
          </button>
          <div className="k-bet">
            <p className="k-saldo-label">Taruhan</p>
            <p className="k-bet-val">{rp(bet)}</p>
          </div>
          <button className="k-round" aria-label="Tambah taruhan" disabled={controlsOff || auto || betIdx >= BETS.length - 1} onClick={() => setBet(BETS[Math.min(BETS.length - 1, betIdx + 1)])}>
            <Icon name="plus" size={18} strokeWidth={2.6} />
          </button>
          <button className="k-spin" disabled={controlsOff || spinning || auto || player.balance < bet} onClick={() => void spinOnce(false)}>
            PUTAR
          </button>
          <button className="k-auto" aria-pressed={auto} disabled={controlsOff || (!auto && player.balance < bet)} onClick={toggleAuto}>
            {auto ? (
              <>
                Stop
                <span className="k-auto-sub">{autoLeft} lagi</span>
              </>
            ) : (
              <>
                Auto
                <span className="k-auto-sub">100×</span>
              </>
            )}
          </button>
        </div>
        )}
        <div className="k-summary">
          <div>
            <p className="k-saldo-label">{num(player.spins)} putaran</p>
            <p className={`k-sum-val${net < 0 ? ' is-loss' : ''}`}>{rpSigned(net)}</p>
          </div>
          <div>
            <p className="k-saldo-label">Lampu menang</p>
            <p className="k-sum-val">{num(player.winCount)} kali</p>
          </div>
          <div>
            <p className="k-saldo-label">Untung beneran</p>
            <p className="k-sum-val is-gold">{revealed && player.xray ? `${num(player.xray.profitCount)} kali` : '?'}</p>
          </div>
        </div>
      </div>
      <p className="k-footnote">Simulasi kelas tanpa uang asli. Nama mesin, situs, dan semua angkanya rekaan.</p>
    </div>
  );
}

function gridLabel(grid: Sym[][]): string {
  const names: Record<Sym, string> = {
    SEVEN: 'tujuh',
    GEM: 'berlian',
    CROWN: 'mahkota',
    BELL: 'lonceng',
    STAR: 'bintang',
    LEMON: 'lemon',
    CHERRY: 'ceri',
    BOLT: 'petir',
  };
  return `Gulungan: ${[0, 1, 2].map((row) => grid.map((c) => names[c[row]]).join(', ')).join('; ')}`;
}
