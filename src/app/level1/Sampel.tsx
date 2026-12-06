import { useState } from 'react';
import { ExplainCard } from '../ui/ExplainCard';
import { Button } from '../ui/Button';
import { ChevronRight, PlusIcon } from '../ui/icons';
import { RalatNote } from '../shell/RalatNote';
import { MINI, SYMBOL_NAMES, isTwin, pairKey, sampleSpace, type Pair, type SymbolId } from './logic';
import { SymbolIcon } from './Symbol';

type Method = 'daftar' | 'pohon' | 'tabel';
const METHODS: { id: Method; label: string }[] = [
  { id: 'daftar', label: 'Daftar' },
  { id: 'pohon', label: 'Pohon' },
  { id: 'tabel', label: 'Tabel' },
];
const ALL = sampleSpace();
const N_S = ALL.length;

function pairText(p: Pair): string {
  return `(${SYMBOL_NAMES[p[0]]}, ${SYMBOL_NAMES[p[1]]})`;
}

function PairCell({ p, found, twinOn, onAdd }: { p: Pair; found: boolean; twinOn: boolean; onAdd: (p: Pair) => void }) {
  const twin = twinOn && isTwin(p);
  return (
    <button
      type="button"
      className={`l1-cell${found ? ' l1-cell--found' : ''}${twin ? ' l1-cell--twin' : ''}`}
      aria-pressed={found}
      aria-label={found ? `${pairText(p)} sudah di S` : `Tambahkan ${pairText(p)} ke S`}
      onClick={() => onAdd(p)}
    >
      {found ? (
        <>
          <SymbolIcon id={p[0]} size={22} title={false} />
          <SymbolIcon id={p[1]} size={22} title={false} />
        </>
      ) : (
        <PlusIcon size={16} />
      )}
    </button>
  );
}

export function Sampel({ onNext }: { onNext: () => void }) {
  const [method, setMethod] = useState<Method>('tabel');
  const [found, setFound] = useState<string[]>([]);
  const [pick1, setPick1] = useState<SymbolId | null>(null);
  const [pick2, setPick2] = useState<SymbolId | null>(null);
  const [msg, setMsg] = useState('');
  const complete = found.length === N_S;
  const has = (p: Pair) => found.includes(pairKey(p));

  function add(p: Pair) {
    const key = pairKey(p);
    // Update fungsional: klik cepat beruntun tidak saling menimpa.
    setFound((prev) => {
      if (prev.includes(key)) {
        setMsg(`${pairText(p)} sudah ada di S. Tiap hasil cukup ditulis sekali.`);
        return prev;
      }
      const next = [...prev, key];
      setMsg(next.length === N_S ? `Lengkap: n(S) = ${N_S}.` : `${pairText(p)} masuk S.`);
      return next;
    });
  }

  const listed = ALL.filter(has);

  return (
    <div className="sh-split">
      <section className="sh-card" aria-label="Coba">
        <p className="sh-hint">
          Slot mini ini punya 2 gulungan, tiap gulungan berisi Ceri, Lemon, dan Tujuh. Susun ruang sampel S: semua hasil yang mungkin.
          Pakai cara mana pun, ketiganya mengisi S yang sama.
        </p>
        <div className="l1-methods" role="group" aria-label="Cara menyusun">
          {METHODS.map((m) => (
            <button key={m.id} type="button" className="ui-choice" aria-pressed={method === m.id} onClick={() => setMethod(m.id)}>
              {m.label}
            </button>
          ))}
        </div>

        {method === 'daftar' ? (
          <div className="l1-daftar">
            {([1, 2] as const).map((reel) => {
              const val = reel === 1 ? pick1 : pick2;
              const set = reel === 1 ? setPick1 : setPick2;
              return (
                <div key={reel} className="l1-pickrow" role="group" aria-label={`Gulungan ${reel}`}>
                  <span className="l1-pickrow__label">Gulungan {reel}</span>
                  <div className="l1-pickrow__opts">
                    {MINI.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className="ui-choice l1-symchoice"
                        aria-pressed={val === s}
                        aria-label={SYMBOL_NAMES[s]}
                        onClick={() => set(s)}
                      >
                        <SymbolIcon id={s} size={24} title={false} />
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            <Button
              variant="secondary"
              disabled={!pick1 || !pick2}
              onClick={() => pick1 && pick2 && add([pick1, pick2] as const)}
            >
              <PlusIcon />
              {pick1 && pick2 ? `Tambah ${pairText([pick1, pick2])}` : 'Pilih simbol tiap gulungan'}
            </Button>
          </div>
        ) : null}

        {method === 'pohon' ? (
          <div className="l1-tree" role="group" aria-label="Diagram pohon">
            <p className="l1-tree__root">Mulai</p>
            <ul>
              {MINI.map((a) => (
                <li key={a} className="l1-tree__branch">
                  <span className="l1-tree__node">
                    <SymbolIcon id={a} size={22} />
                  </span>
                  <ul>
                    {MINI.map((b) => {
                      const p = [a, b] as const;
                      return (
                        <li key={b} className="l1-tree__leaf">
                          <PairCell p={p} found={has(p)} twinOn={complete} onAdd={add} />
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {method === 'tabel' ? (
          <div className="l1-table" role="group" aria-label="Tabel ruang sampel: baris gulungan 1, kolom gulungan 2">
            <span className="l1-table__corner">
              baris: gul. 1<br />
              kolom: gul. 2
            </span>
            {MINI.map((b) => (
              <span key={`h${b}`} className="l1-table__head">
                <SymbolIcon id={b} size={24} />
              </span>
            ))}
            {MINI.map((a) => (
              <div key={a} className="l1-table__row">
                <span className="l1-table__head">
                  <SymbolIcon id={a} size={24} />
                </span>
                {MINI.map((b) => {
                  const p = [a, b] as const;
                  return <PairCell key={b} p={p} found={has(p)} twinOn={complete} onAdd={add} />;
                })}
              </div>
            ))}
          </div>
        ) : null}

        <p className="sh-stabilo" aria-live="polite">
          S = {'{'}
          {listed.length ? listed.map(pairText).join(', ') : ' '}
          {'}'} <span>· n(S) = {found.length}{complete ? ', lengkap' : ''}</span>
        </p>
        {msg ? <p className="sh-muted">{msg}</p> : null}
      </section>

      <div className="sh-stack sh-aside">
        <ExplainCard
          unlocked={complete}
          lockText={`Penjelasannya terbuka setelah S lengkap. Sekarang n(S) = ${found.length}.`}
          result="Peluang dapat dua simbol kembar: 3/9 = 1/3"
          tex="\begin{aligned} P(A) &= \frac{n(A)}{n(S)} = \frac{3}{9} = \frac{1}{3} \\[4pt] 0 &\le P(A) \le 1 \end{aligned}"
          meaning={
            <>
              Tiap gulungan punya 3 kemungkinan, jadi S berisi 3 × 3 = 9 pasangan. A = dua simbol kembar = {'{'}(Ceri, Ceri), (Lemon,
              Lemon), (Tujuh, Tujuh){'}'}, ditandai stabilo. Rumus ini sah karena kesembilan hasil sama mungkin.
            </>
          }
          judol="Mesin judol tidak wajib memakai gulungan seimbang. Pembuatnya bisa menaruh satu simbol lebih banyak di gulungan, jadi hasil tidak lagi sama mungkin dan n(A)/n(S) tidak bisa dipakai mentah-mentah. Di Level 3 kamu membongkar mesin seperti itu."
        >
          <RalatNote slide={36}>
            PDF menulis 0 ≥ P(A) ≤ 1. Yang benar 0 ≤ P(A) ≤ 1: peluang tidak pernah negatif dan tidak lebih dari 1.
          </RalatNote>
          <RalatNote slide={37}>
            Peluang 1/2 untuk saham naik atau turun mengandaikan dua hasil itu sama mungkin. Dua kemungkinan tidak otomatis berarti
            masing-masing 1/2.
          </RalatNote>
        </ExplainCard>
        {complete ? (
          <Button block className="sh-next" onClick={onNext}>
            Lanjut: putar slot mini
            <ChevronRight />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
