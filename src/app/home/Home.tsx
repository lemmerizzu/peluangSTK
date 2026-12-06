import { useEffect, useRef, useState } from 'react';
import { PASS_SCORE, curvePosition, isUnlockedIn, resetProgress, resetSummary, unlockAll, useProgress, type Level } from '../progress';
import { fmtPct } from '../../lib/math';
import { ChevronRight, ExternalIcon, LockIcon } from '../ui/icons';
import { Button } from '../ui/Button';
import { LevelBadge } from '../shell/PageHeader';
import './home.css';

export const PPATK_URL =
  'https://www.idntimes.com/business/finance/ppatk-transaksi-judi-online-2025-turun-20-persen-jadi-rp286-84-t-c1c2-01-dz73p-ck573m';

const DOTS: Record<Level, { cx: number; cy: number }> = {
  1: { cx: 64, cy: 95 },
  2: { cx: 170, cy: 82 },
  3: { cx: 292, cy: 4 },
};

function Curve({ position }: { position: Level }) {
  const d = DOTS[position];
  return (
    <div className="home-curve mm">
      <div className="home-curve__head">
        <p className="home-curve__title">Kurva kesulitan</p>
        <p className="home-curve__pos">Posisimu: Level {position}</p>
      </div>
      <svg
        viewBox="-6 -12 336 124"
        className="home-curve__svg"
        role="img"
        aria-label={`Kurva kesulitan: Level 1 dan 2 naik landai, Level 3 melonjak tegak. Posisimu di Level ${position}.`}
      >
        <path
          d="M8 98 C 60 96, 90 92, 120 88 C 150 84, 180 80, 214 74 C 232 70, 246 60, 252 30 C 256 12, 258 6, 262 4 L 318 4"
          fill="none"
          stroke="var(--cobalt)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <circle cx={d.cx} cy={d.cy} r="14" fill="none" stroke="var(--ink)" strokeWidth="2" strokeDasharray="3 3" />
        <circle cx="64" cy="95" r="8" fill="var(--pencil)" stroke="var(--ink)" strokeWidth="2" />
        <circle cx="170" cy="82" r="8" fill="var(--cobalt)" stroke="var(--ink)" strokeWidth="2" />
        <circle cx="292" cy="4" r="8" fill="var(--felt)" stroke="var(--gold)" strokeWidth="2.5" />
        <text x="64" y="74" fill="var(--ink)" fontSize="13" fontWeight="700" textAnchor="middle" fontFamily="Poppins, sans-serif">
          1
        </text>
        <text x="170" y="61" fill="var(--ink)" fontSize="13" fontWeight="700" textAnchor="middle" fontFamily="Poppins, sans-serif">
          2
        </text>
        <text x="268" y="38" fill="var(--red-pen)" fontSize="14" fontWeight="800" fontFamily="Poppins, sans-serif">
          3 ?!
        </text>
      </svg>
    </div>
  );
}

function Pips({ level }: { level: 1 | 2 }) {
  return (
    <span className="home-pips" role="img" aria-label={`Kesulitan ${level} dari 5`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className={i < level ? `home-pip home-pip--on${level}` : 'home-pip'} />
      ))}
    </span>
  );
}

function Status({ level, open, score, casino }: { level: Level; open: boolean; score?: number; casino?: boolean }) {
  if (!open) {
    return (
      <span className={casino ? 'home-status home-status--locked home-status--casino' : 'home-status home-status--locked'}>
        <LockIcon size={18} label="Terkunci" />
        <span>
          Lulus kuis {level - 1}
          <br />
          dengan ≥ {fmtPct(PASS_SCORE, 0)}
        </span>
      </span>
    );
  }
  return (
    <span className={casino ? 'home-status home-status--open home-status--casino' : 'home-status home-status--open'}>
      <span className="home-status__go">
        {score === undefined ? 'Mulai' : 'Lanjut'}
        <ChevronRight />
      </span>
      {score !== undefined ? <span className="home-status__score">Kuis {fmtPct(score, 0)}</span> : null}
    </span>
  );
}

export default function Home() {
  const p = useProgress();
  const open2 = isUnlockedIn(p, 2);
  const open3 = isUnlockedIn(p, 3);
  // Posisi di kurva dari kuis yang sudah LULUS, bukan dari status terbuka (mode presentasi tidak memindahkannya).
  const position: Level = curvePosition(p);
  const anyProgress = p.all || Object.keys(p.quiz).length > 0;
  const [confirming, setConfirming] = useState(false);
  // Tombol yang diganti teks/hilang: pindahkan fokus ke penggantinya supaya tidak jatuh ke <body>.
  const pendingFocus = useRef<'note' | 'confirm' | 'reset' | 'unlock' | null>(null);
  const noteRef = useRef<HTMLParagraphElement>(null);
  const confirmRef = useRef<HTMLParagraphElement>(null);
  const resetBtnRef = useRef<HTMLButtonElement>(null);
  const unlockBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    const el = { note: noteRef, confirm: confirmRef, reset: resetBtnRef, unlock: unlockBtnRef }[target].current;
    el?.focus();
  });

  function onUnlockAll() {
    pendingFocus.current = 'note';
    unlockAll();
  }
  function askReset() {
    pendingFocus.current = 'confirm';
    setConfirming(true);
  }
  function cancelReset() {
    pendingFocus.current = 'reset';
    setConfirming(false);
  }
  function doReset() {
    pendingFocus.current = 'unlock';
    setConfirming(false);
    resetProgress();
  }

  return (
    <div className="sh-page home">
      <main className="home-sheet">
        <div className="home-col home-col--intro">
          <p className="home-brand">PeluangSTK</p>
          <h1 className="home-title">Belajar peluang dari mesin judi online</h1>
          <p className="home-lead">
            Materi Peluang kuliah Statistik &amp; Probabilitas. Tiap rumus kamu pakai untuk membongkar satu trik judol.
          </p>
          <Curve position={position} />
          <p className="home-fact home-fact--wide">
            PPATK mencatat perputaran dana judi online di Indonesia sepanjang 2025:{' '}
            <b>Rp286,84 triliun</b>.{' '}
            <a href={PPATK_URL} target="_blank" rel="noopener noreferrer external">
              Sumber: IDN Times
              <ExternalIcon />
            </a>
          </p>
        </div>

        <nav className="home-col home-col--levels" aria-label="Daftar level">
          <h2 className="home-h2">Pilih level</h2>
          <div className="home-list">
            <a href="/level/1" className="home-level">
              <LevelBadge level={1} />
              <span className="home-level__body">
                <span className="home-level__name">Kenali</span>
                <span className="home-level__desc">Himpunan, ruang sampel, P(A)</span>
                <Pips level={1} />
              </span>
              <Status level={1} open score={p.quiz[1]} />
            </a>
            <a href="/level/2" className="home-level" aria-label={open2 ? undefined : 'Level 2 Hitung, terkunci'}>
              <LevelBadge level={2} />
              <span className="home-level__body">
                <span className="home-level__name">Hitung</span>
                <span className="home-level__desc">Kaidah penggandaan, permutasi, kombinasi</span>
                <Pips level={2} />
              </span>
              <Status level={2} open={open2} score={p.quiz[2]} />
            </a>
          </div>

          <a href="/level/3" className="home-level home-level--casino" aria-label={open3 ? undefined : 'Level 3 Bongkar, terkunci'}>
            <LevelBadge level={3} />
            <span className="home-level__body">
              <span className="home-level__name">Bongkar</span>
              <span className="home-level__desc">Peluang bersyarat, Bayes, nilai harapan, simulasi 1.000 pemain</span>
              <span className="home-pips" role="img" aria-label="Kesulitan melewati skala, plus 99">
                {[0, 1, 2, 3, 4].map((i) => (
                  <span key={i} className="home-pip home-pip--loss" />
                ))}
                <span className="home-pip home-pip--gold" />
                <span className="home-pips__plus">+99</span>
              </span>
            </span>
            <Status level={3} open={open3} casino />
          </a>

          <p className="home-fact home-fact--narrow">
            PPATK mencatat perputaran dana judi online di Indonesia sepanjang 2025:{' '}
            <b>Rp286,84 triliun</b>.{' '}
            <a href={PPATK_URL} target="_blank" rel="noopener noreferrer external">
              Sumber: IDN Times
              <ExternalIcon />
            </a>
          </p>

          <div className="home-foot">
            <a href="/ralat" className="home-ralat">
              6 ralat di PDF kuliah
              <ChevronRight size={16} />
            </a>
            <div className="home-admin">
              {open3 ? (
                <p className="home-admin__note" ref={noteRef} tabIndex={-1}>
                  {p.all ? 'Semua level terbuka (mode presentasi).' : 'Semua level sudah terbuka.'}
                </p>
              ) : (
                <Button ref={unlockBtnRef} variant="secondary" size="small" onClick={onUnlockAll}>
                  Buka semua level (presentasi)
                </Button>
              )}
            </div>
            {anyProgress ? (
              <div className="home-reset">
                {confirming ? (
                  <div className="home-reset__confirm" role="group" aria-label="Konfirmasi hapus kemajuan">
                    <p ref={confirmRef} tabIndex={-1}>
                      {resetSummary(p)}
                    </p>
                    <div className="home-reset__actions">
                      <Button variant="secondary" size="small" className="home-reset__yes" onClick={doReset}>
                        Ya, hapus dan kunci lagi
                      </Button>
                      <Button variant="ghost" size="small" onClick={cancelReset}>
                        Batal
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button ref={resetBtnRef} variant="ghost" size="small" onClick={askReset}>
                    Kunci lagi dan hapus skor
                  </Button>
                )}
              </div>
            ) : null}
          </div>
        </nav>
      </main>
    </div>
  );
}
