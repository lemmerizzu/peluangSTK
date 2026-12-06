// Layar bandar /bandar (proyektor 1280–1440): PIN, uang di meja, aturan mesin live, daftar pemain.
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { CONFIG_BAIT, CONFIG_STANDARD, CONFIG_TIGHT, analyze } from '../lib/slot';
import { api, HttpError, useLiveStream } from './api';
import { num, pct, rp } from './format';
import type { HostPlayerRow, HostSnapshot, MachineMode, RoomRules } from './protocol';
import { qrMatrix, qrPath } from './qr';
import { Icon } from './Symbols';

const RTP: Record<MachineMode, number> = {
  std: analyze(CONFIG_STANDARD).rtp,
  bait: analyze(CONFIG_BAIT).rtp,
  tight: analyze(CONFIG_TIGHT).rtp,
};

export default function HostApp() {
  const [snap, setSnap] = useState<HostSnapshot | null>(null);
  const [needPin, setNeedPin] = useState(false);
  const [streamKey, setStreamKey] = useState(0);

  const load = useCallback(async () => {
    try {
      setSnap(await api<HostSnapshot>('/api/host/state'));
      setNeedPin(false);
    } catch (e) {
      if ((e as HttpError).status === 401) setNeedPin(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const live = useLiveStream(
    snap && !needPin ? `/api/host/stream?k=${streamKey}` : null,
    {
      snapshot: (d) => setSnap(d as HostSnapshot),
      reset: () => {
        void load();
        setStreamKey((k) => k + 1);
      },
    },
    () => void load(),
  );

  if (needPin) return <PinGate onOk={() => void load()} />;
  if (!snap) return <div className="k-page k-center">Memuat meja…</div>;
  return (
    <Dashboard
      snap={snap}
      live={live}
      onSnap={setSnap}
      onReset={() => {
        void load();
        setStreamKey((k) => k + 1);
      }}
      onAuthLost={() => setNeedPin(true)}
    />
  );
}

function PinGate({ onOk }: { onOk: () => void }) {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await api('/api/host/login', { body: { pin } });
      onOk();
    } catch (er) {
      setErr((er as HttpError).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="k-page k-center">
      <form className="k-pin" onSubmit={submit}>
        <h1 className="k-h1">Meja bandar</h1>
        <p className="k-lead">Masukkan PIN bandar: yang tercetak di terminal saat server dinyalakan, atau HOST_PIN yang kamu pasang sendiri.</p>
        <div className="k-field">
          <label className="k-label" htmlFor="k-pin">
            PIN bandar
          </label>
          <input
            id="k-pin"
            className="k-input k-input-code"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 12))}
            inputMode="numeric"
            autoComplete="off"
            type="password"
            aria-invalid={Boolean(err)}
            aria-describedby={err ? 'pin-err' : undefined}
            autoFocus
          />
          {err && (
            <span id="pin-err" className="k-err">
              {err}
            </span>
          )}
        </div>
        <button className="k-btn-gold" type="submit" disabled={busy || pin.length < 4}>
          {busy ? 'Memeriksa…' : 'Buka meja bandar'}
        </button>
      </form>
    </div>
  );
}

function Dashboard({ snap, live, onSnap, onReset, onAuthLost }: { snap: HostSnapshot; live: boolean; onSnap: (s: HostSnapshot) => void; onReset: () => void; onAuthLost: () => void }) {
  const [err, setErr] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [kickTarget, setKickTarget] = useState<HostPlayerRow | null>(null);
  const [bigQr, setBigQr] = useState(false);
  const [busy, setBusy] = useState(false);
  const resetRef = useRef<HTMLDivElement>(null);
  const kickRef = useRef<HTMLDivElement>(null);
  /** tombol yang membuka dialog; fokus kembali ke sana setelah dialog ditutup */
  const openerRef = useRef<HTMLElement | null>(null);
  const dialogOpen = confirmReset || kickTarget !== null || bigQr;
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !dialogOpen) {
      const el = openerRef.current;
      if (el?.isConnected) el.focus();
    }
    wasOpen.current = dialogOpen;
  }, [dialogOpen]);

  // Fokus pindah ke dialog konfirmasi saat terbuka (pembaca layar langsung membacanya).
  useEffect(() => {
    if (confirmReset) resetRef.current?.focus();
  }, [confirmReset]);
  useEffect(() => {
    if (kickTarget) kickRef.current?.focus();
  }, [kickTarget]);

  const post = async (path: string, body: unknown) => {
    setErr(null);
    try {
      return await api<unknown>(path, { body });
    } catch (e) {
      if ((e as HttpError).status === 401) onAuthLost();
      else setErr((e as HttpError).message);
      return null;
    }
  };

  const setRules = async (patch: Partial<RoomRules>) => {
    onSnap({ ...snap, rules: { ...snap.rules, ...patch } }); // optimistis; snapshot SSE menyusul
    await post('/api/host/rules', patch);
  };

  const toggleReveal = () => {
    onSnap({ ...snap, revealed: !snap.revealed });
    void post('/api/host/reveal', { revealed: !snap.revealed });
  };

  const doReset = async () => {
    setBusy(true);
    const r = await post('/api/host/reset', {});
    setBusy(false);
    setConfirmReset(false);
    if (r) onReset();
  };

  const doKick = async () => {
    if (!kickTarget) return;
    setBusy(true);
    await post('/api/host/kick', { playerId: kickTarget.id });
    setBusy(false);
    setKickTarget(null);
  };

  const r = snap.rules;
  const nPlayers = snap.players.length;
  const rtpReal = snap.betTotal > 0 ? snap.paidTotal / snap.betTotal : NaN;
  const bankrupt = snap.players.filter((p) => p.bankrupt).length;
  const cashed = snap.players.filter((p) => p.cashedOut).length;
  const rigged = snap.players.find((p) => p.id === snap.riggedPlayerId) ?? null;
  const startFunds = r.startBalance + (r.bonusEnabled ? Math.floor((r.startBalance * r.bonusPct) / 100) : 0);
  const joinShown = snap.joinUrl.replace(/^https?:\/\//, '');

  const onModeKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const order: MachineMode[] = ['std', 'bait', 'tight'];
    const i = order.indexOf(r.mode);
    let next: MachineMode | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = order[(i + 1) % order.length];
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = order[(i + order.length - 1) % order.length];
    else if (e.key === 'Home') next = order[0];
    else if (e.key === 'End') next = order[order.length - 1];
    if (!next) return;
    e.preventDefault();
    const group = e.currentTarget;
    group.querySelector<HTMLButtonElement>(`[data-mode="${next}"]`)?.focus();
    void setRules({ mode: next });
  };

  return (
    <div className="k-host">
      <header className="k-hbar">
        <h1 className="k-sr">Meja bandar</h1>
        <button
          className="k-qrbtn"
          onClick={(e) => {
            openerRef.current = e.currentTarget;
            setBigQr(true);
          }}
          aria-label="Perbesar QR code untuk masuk meja"
        >
          <QrSvg text={snap.joinUrl} px={104} />
        </button>
        <div className="k-hjoin">
          <div className="k-hcode">
            <span className="k-hcode-label">Kode meja</span>
            <span className="k-hcode-val">{snap.code}</span>
          </div>
          <span className="k-hurl">{joinShown}</span>
        </div>
        <span className="k-hcount">{num(nPlayers)} pemain</span>
        {!live && (
          <span className="k-conn" role="status">
            Koneksi terputus, mencoba lagi…
          </span>
        )}
        <button
          className="k-btn-ghost"
          onClick={(e) => {
            openerRef.current = e.currentTarget;
            setConfirmReset(true);
          }}
          disabled={confirmReset}
        >
          <Icon name="refresh" />
          Buka meja baru
        </button>
        <button className={`k-reveal${snap.revealed ? ' is-on' : ''}`} aria-pressed={snap.revealed} onClick={toggleReveal}>
          <Icon name="eye" />
          {snap.revealed ? 'X-ray menyala di semua HP' : 'Bongkar ke semua HP'}
        </button>
      </header>

      {bigQr && <BigQr url={snap.joinUrl} shown={joinShown} code={snap.code} onClose={() => setBigQr(false)} />}

      {kickTarget && (
        <div className="k-hconfirm" role="alertdialog" aria-labelledby="kick-q" tabIndex={-1} ref={kickRef}>
          <p id="kick-q">
            Keluarkan <b>{kickTarget.nickname}</b> dari meja? Saldonya {rp(kickTarget.balance)} ikut keluar bersamanya dan{' '}
            {kickTarget.spins > 0 ? `${num(kickTarget.spins)} putarannya dihapus` : 'namanya dihapus'}. Laba bandar dari dia tetap
            tercatat di grafik.
          </p>
          <div className="k-row-gap">
            <button className="k-btn-ghost" onClick={() => setKickTarget(null)}>
              Batal
            </button>
            <button className="k-btn-danger" onClick={doKick} disabled={busy}>
              {busy ? 'Mengeluarkan…' : `Keluarkan ${kickTarget.nickname}`}
            </button>
          </div>
        </div>
      )}

      {confirmReset && (
        <div className="k-hconfirm" role="alertdialog" aria-labelledby="reset-q" tabIndex={-1} ref={resetRef}>
          <p id="reset-q">
            Hapus meja {snap.code} beserta <b>{num(nPlayers)} pemain</b> dan {num(snap.spins)} putarannya, lalu buka meja baru
            dengan kode baru? Data lama tidak bisa dikembalikan.
          </p>
          <div className="k-row-gap">
            <button className="k-btn-ghost" onClick={() => setConfirmReset(false)}>
              Batal
            </button>
            <button className="k-btn-danger" onClick={doReset} disabled={busy}>
              {busy ? 'Menghapus…' : `Hapus ${num(nPlayers)} pemain dan buka meja baru`}
            </button>
          </div>
        </div>
      )}
      {err && (
        <p className="k-alert k-hmsg" role="alert">
          {err}
        </p>
      )}
      {!/^https:/.test(snap.joinUrl) && (
        <p className="k-hnote">
          URL ini hanya bisa dibuka HP di Wi-Fi yang sama. Untuk internet, jalankan <code>scripts/funnel.sh</code>.
        </p>
      )}

      <div className="k-hgrid">
        <section className="k-hcol" aria-label="Uang di meja">
          <div className="k-panel k-stack-6">
            <p className="k-muted">Laba bandar sejauh ini</p>
            <p className={`k-profit${snap.houseProfit < 0 ? ' is-loss' : ''}`}>{rp(snap.houseProfit)}</p>
            <p className="k-muted">
              dari {rp(snap.betTotal)} total taruhan, {num(snap.spins)} putaran
            </p>
            <ProfitChart series={snap.series} />
          </div>
          <div className="k-two">
            <div className="k-panel">
              <p className="k-muted k-small">RTP asli meja</p>
              <p className="k-stat">{Number.isFinite(rtpReal) ? pct(rtpReal) : '–'}</p>
              <p className="k-muted k-sub16">pemain lihat &ldquo;RTP LIVE {pct(snap.fakeRtp / 100)}&rdquo;</p>
            </div>
            <div className="k-panel">
              <p className="k-muted k-small">Utang isi saldo</p>
              <p className="k-stat is-loss">{rp(snap.debtTotal)}</p>
              <p className="k-muted k-xsmall">
                {num(snap.topupCount)} kali isi ulang, {num(snap.topupPlayers)} pemain
              </p>
            </div>
            <div className="k-panel">
              <p className="k-muted k-small">Pot jackpot</p>
              <p className="k-stat is-gold">{rp(snap.jackpotPot)}</p>
              <p className="k-muted k-xsmall">sudah dibayar {rp(snap.jackpotOut)}</p>
            </div>
            <div className="k-panel">
              <p className="k-muted k-small">Total taruhan</p>
              <p className="k-stat">{rp(snap.betTotal)}</p>
              <p className="k-muted k-xsmall">{num(snap.spins)} putaran</p>
            </div>
          </div>
        </section>

        <section className="k-panel k-hcol k-rules" aria-label="Aturan mesin">
          <p className="k-h3">Aturan mesin</p>
          <div className="k-stack-8">
            <span className="k-muted k-small" id="mode-label">
              Mode
            </span>
            <div className="k-modes" role="radiogroup" aria-labelledby="mode-label" onKeyDown={onModeKey}>
              {(
                [
                  ['std', 'Standar', `RTP ${pct(RTP.std, 0)}`],
                  ['bait', 'Pancing lalu ketat', `${pct(RTP.bait, 0)} lalu ${pct(RTP.tight, 0)}`],
                  ['tight', 'Ketat', `RTP ${pct(RTP.tight, 0)}`],
                ] as const
              ).map(([k, label, sub]) => (
                <button
                  key={k}
                  role="radio"
                  data-mode={k}
                  aria-checked={r.mode === k}
                  tabIndex={r.mode === k ? 0 : -1}
                  className={`k-mode${r.mode === k ? ' is-on' : ''}`}
                  onClick={() => void setRules({ mode: k })}
                >
                  {label}
                  <span>{sub}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="k-rulegrid">
            <span>Pancing berlaku di putaran awal</span>
            <Stepper value={r.baitSpins} min={0} max={200} step={5} label="putaran pancing" onChange={(v) => void setRules({ baitSpins: v })} disabled={r.mode !== 'bait'} />

            <span>
              Bonus member baru
              <span className="k-muted k-xsmall k-block">
                {r.bonusPct}%, turnover ×{r.turnoverMult}, berlaku untuk pemain yang masuk berikutnya
              </span>
            </span>
            <Switch on={r.bonusEnabled} label="Bonus member baru" onChange={(v) => void setRules({ bonusEnabled: v })} />

            <span>
              Jackpot progresif
              <span className="k-muted k-xsmall k-block">peluang 1/{num(r.jackpotOdds)} per putaran</span>
            </span>
            <Stepper value={r.jackpotPct} min={0} max={5} step={1} suffix="%" label="kontribusi jackpot" onChange={(v) => void setRules({ jackpotPct: v })} />

            <span>
              Izinkan isi saldo lagi
              <span className="k-muted k-xsmall k-block">{rp(r.topupAmount)} per isi, dicatat sebagai utang</span>
            </span>
            <Switch on={r.topupEnabled} label="Izinkan isi saldo lagi" onChange={(v) => void setRules({ topupEnabled: v })} />

            <span>Terima pemain baru</span>
            <Switch on={r.joinOpen} label="Terima pemain baru" onChange={(v) => void setRules({ joinOpen: v })} />
          </div>
          <details className="k-secret">
            <summary>Pengaturan rahasia</summary>
            <label className="k-secret-row">
              <span>Jackpot jatuh ke</span>
              <select
                className="k-select"
                value={snap.riggedPlayerId ?? ''}
                onChange={(e) => {
                  onSnap({ ...snap, riggedPlayerId: e.target.value || null });
                  void post('/api/host/rig', { playerId: e.target.value || null });
                }}
              >
                <option value="">Tidak diatur (acak 1/{num(r.jackpotOdds)})</option>
                {snap.players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nickname}
                  </option>
                ))}
              </select>
            </label>
            <p className="k-muted k-xsmall">
              {rigged
                ? `Hanya ${rigged.nickname} yang bisa kena jackpot (1/${r.riggedOdds} per putaran). Pemain lain nol.`
                : 'Pemain lain tidak tahu.'}{' '}
              Tombol Bongkar membuka pengaturan ini ke semua HP.
            </p>
          </details>
        </section>

        <section className="k-panel k-hcol" aria-label="Pemain">
          <div className="k-row-between">
            <p className="k-h3">Pemain</p>
            <p className="k-muted k-small">urut saldo</p>
          </div>
          <PlayerTable
            players={snap.players}
            riggedId={snap.revealed ? snap.riggedPlayerId : null}
            startFunds={startFunds}
            onKick={(p, el) => {
              openerRef.current = el;
              setKickTarget(p);
            }}
          />
          <p className="k-muted k-small">
            {num(bankrupt)} bangkrut · {num(cashed)} tarik saldo
            {snap.removedPlayers > 0 ? ` · ${num(snap.removedPlayers)} dikeluarkan` : ''}
          </p>
          <BalanceHistogram players={snap.players} start={startFunds} />
        </section>
      </div>
      <p className="k-footnote k-hfoot">Simulasi kelas tanpa uang asli. Nama mesin, situs, dan semua angkanya rekaan.</p>
    </div>
  );
}

function Stepper({ value, min, max, step, label, suffix = '', onChange, disabled }: { value: number; min: number; max: number; step: number; label: string; suffix?: string; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <span className="k-stepper">
      <button className="k-sq" aria-label={`Kurangi ${label}`} disabled={disabled || value <= min} onClick={() => onChange(Math.max(min, value - step))}>
        <Icon name="minus" size={16} strokeWidth={2.6} />
      </button>
      <b aria-live="polite">
        {value}
        {suffix}
      </b>
      <button className="k-sq" aria-label={`Tambah ${label}`} disabled={disabled || value >= max} onClick={() => onChange(Math.min(max, value + step))}>
        <Icon name="plus" size={16} strokeWidth={2.6} />
      </button>
    </span>
  );
}

function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} className={`k-switch${on ? ' is-on' : ''}`} onClick={() => onChange(!on)}>
      <span className="k-switch-knob" />
      <span className="k-switch-text">{on ? 'Ya' : 'Tidak'}</span>
    </button>
  );
}

// Tag "jackpot" hanya tampil setelah Bongkar (riggedId null sebelum itu): proyektor dilihat seluruh kelas.
function PlayerTable({ players, riggedId, startFunds, onKick }: { players: HostPlayerRow[]; riggedId: string | null; startFunds: number; onKick: (p: HostPlayerRow, opener: HTMLElement) => void }) {
  if (players.length === 0) return <p className="k-muted k-h-empty">Belum ada pemain. Bagikan kode meja di atas.</p>;
  return (
    <div className="k-tablewrap">
      <table className="k-table">
        <thead>
          <tr>
            <th>Nama</th>
            <th className="num">Saldo</th>
            <th className="num">Putaran</th>
            <th className="num">RTP</th>
            <th className="k-th-act">
              <span className="k-sr">Keluarkan</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {players.map((p) => (
            <tr key={p.id}>
              <td>
                <span className="k-nick">{p.nickname}</span>
                {p.id === riggedId && <span className="k-tag is-xray">jackpot</span>}
                {p.cashedOut && <span className="k-tag">tarik</span>}
                {p.bankrupt && <span className="k-tag is-loss">bangkrut</span>}
              </td>
              <td className="num">
                <span className={`strong${p.bankrupt ? ' is-loss' : p.balance > startFunds ? ' is-gold' : ''}`}>{rp(p.balance)}</span>
                {p.debt > 0 && <span className="k-debt is-loss">utang {rp(p.debt)}</span>}
              </td>
              <td className="num k-muted">{num(p.spins)}</td>
              <td className="num">{p.betTotal > 0 ? pct(p.winTotal / p.betTotal, 0) : '–'}</td>
              <td className="k-td-act">
                <button className="k-kick" aria-label={`Keluarkan ${p.nickname}`} title={`Keluarkan ${p.nickname}`} onClick={(e) => onKick(p, e.currentTarget)}>
                  <Icon name="userX" size={18} strokeWidth={2.2} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function QrSvg({ text, px }: { text: string; px: number | string }) {
  const q = useMemo(() => {
    try {
      return qrPath(qrMatrix(text));
    } catch {
      return null;
    }
  }, [text]);
  if (!q) return null;
  return (
    <svg className="k-qr" width={px} height={px} viewBox={`0 0 ${q.size} ${q.size}`} shapeRendering="crispEdges" aria-hidden="true">
      <rect width={q.size} height={q.size} fill="var(--paper)" />
      <path d={q.d} fill="var(--ink)" />
    </svg>
  );
}

function BigQr({ url, shown, code, onClose }: { url: string; shown: string; code: string; onClose: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="k-bigqr" role="dialog" aria-modal="true" aria-labelledby="bigqr-t" onClick={onClose}>
      <div className="k-bigqr-box" onClick={(e) => e.stopPropagation()}>
        <p id="bigqr-t" className="k-bigqr-title">
          Pindai untuk masuk meja <span className="is-gold">{code}</span>
        </p>
        <QrSvg text={url} px="min(62vh, 80vw)" />
        <p className="k-bigqr-url">{shown}</p>
        <button ref={ref} className="k-btn-ghost" onClick={onClose}>
          <Icon name="close" />
          Tutup
        </button>
      </div>
    </div>
  );
}

function ProfitChart({ series }: { series: [number, number][] }) {
  const W = 400;
  const H = 130;
  const pad = 8;
  const maxN = Math.max(1, ...series.map((p) => p[0]));
  const ys = series.map((p) => p[1]);
  const lo = Math.min(0, ...ys);
  const hi = Math.max(1, ...ys);
  const y = (v: number) => pad + (H - 2 * pad) * (1 - (v - lo) / (hi - lo || 1));
  const x = (n: number) => (n / maxN) * W;
  const d = series.map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join(' ');
  const last = series[series.length - 1]?.[1] ?? 0;
  return (
    <div className="mm-dark k-chart">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} preserveAspectRatio="none" role="img" aria-label={`Grafik laba bandar kumulatif, sekarang ${rp(last)}`}>
        <line x1="0" y1={y(0)} x2={W} y2={y(0)} stroke="var(--chalk-2)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        {series.length > 1 && <path d={d} fill="none" stroke="var(--gold)" strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />}
      </svg>
    </div>
  );
}

const rb = (n: number) => `${num(Math.round(n / 1000))} rb`;
/** Batas kelas histogram dari aturan meja: <Rp1.000 (tidak bisa bertaruh lagi), lalu kelipatan saldo awal. */
function bins(start: number): [number, number, string][] {
  const half = Math.max(2000, Math.round(start / 2000) * 1000);
  return [
    [0, 1000, '<Rp1.000'],
    [1000, half, `1 rb–${rb(half)}`],
    [half, start, `${rb(half)}–${rb(start)}`],
    [start, start * 2, `${rb(start)}–${rb(start * 2)}`],
    [start * 2, start * 4, `${rb(start * 2)}–${rb(start * 4)}`],
    [start * 4, Infinity, `≥${rb(start * 4)}`],
  ];
}

function BalanceHistogram({ players, start }: { players: HostPlayerRow[]; start: number }) {
  if (players.length === 0) return null;
  const BINS = bins(Math.max(2000, start));
  const counts = BINS.map(([lo, hi]) => players.filter((p) => p.balance >= lo && p.balance < hi).length);
  const max = Math.max(1, ...counts);
  return (
    <figure className="k-hist" aria-label="Distribusi saldo pemain">
      <figcaption className="k-muted k-small">Distribusi saldo (saldo awal {rp(start)})</figcaption>
      <div className="k-hist-bars">
        {counts.map((c, i) => (
          <div key={BINS[i][2]} className="k-hist-col">
            <span className="k-hist-n">{c}</span>
            <span className={`k-hist-bar${i === 0 ? ' is-loss' : i >= 3 ? ' is-up' : ''}`} style={{ height: `${(c / max) * 100}%` }} />
            <span className="k-hist-label">{BINS[i][2]}</span>
          </div>
        ))}
      </div>
    </figure>
  );
}
