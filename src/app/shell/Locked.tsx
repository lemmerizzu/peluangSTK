import { useEffect } from 'react';
import { PASS_SCORE, unlockAll } from '../progress';
import { fmtPct } from '../../lib/math';
import { Button } from '../ui/Button';
import { LockIcon } from '../ui/icons';
import { PageHeader } from './PageHeader';
import './shell.css';

const NAMES: Record<2 | 3, string> = { 2: 'Hitung', 3: 'Bongkar' };

/** Halaman untuk level yang masih terkunci: jujur menyebut syaratnya dan memberi jalan ke kuis. */
export function Locked({ level }: { level: 2 | 3 }) {
  const prev = level - 1;
  useEffect(() => {
    document.title = `Level ${level} terkunci · PeluangSTK`;
  }, [level]);
  return (
    <div className="sh-page">
      <PageHeader title={`Level ${level} · ${NAMES[level]}`} level={level} />
      <main className="sh-main">
        <div className="sh-center">
          <LockIcon size={36} label="Terkunci" />
          <h2>Level {level} masih terkunci</h2>
          <p>
            Selesaikan kuis Level {prev} dengan skor minimal {fmtPct(PASS_SCORE, 0)} untuk membukanya.
          </p>
          <a className="ui-btn ui-btn--primary" href={`/level/${prev}?tab=kuis`}>
            Buka kuis Level {prev}
          </a>
          <Button variant="ghost" size="small" onClick={() => unlockAll()}>
            Buka semua level (presentasi)
          </Button>
        </div>
      </main>
    </div>
  );
}

export function NotFound() {
  useEffect(() => {
    document.title = 'Halaman tidak ada · PeluangSTK';
  }, []);
  return (
    <div className="sh-page">
      <PageHeader title="Halaman tidak ada" />
      <main className="sh-main">
        <div className="sh-center">
          <h2>Alamat ini tidak ada di PeluangSTK</h2>
          <p>Cek lagi tautannya, atau kembali ke beranda untuk memilih level.</p>
          <a className="ui-btn ui-btn--primary" href="/">
            Ke beranda
          </a>
        </div>
      </main>
    </div>
  );
}

export function Level3Placeholder() {
  return (
    <div className="sh-page">
      <PageHeader title="Level 3 · Bongkar" level={3} />
      <main className="sh-main">
        <div className="sh-center">
          <h2>Level 3 sedang dibangun.</h2>
          <p>Sementara itu, ulangi simulasi togel di Level 2.</p>
          <a className="ui-btn ui-btn--primary" href="/level/2?tab=togel">
            Ke lab togel
          </a>
        </div>
      </main>
    </div>
  );
}
