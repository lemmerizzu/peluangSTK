import { useState, type ReactNode } from 'react';
import { ExplainCard } from '../ui/ExplainCard';
import { Formula } from '../ui/Formula';
import { Button } from '../ui/Button';
import { ChevronRight } from '../ui/icons';
import { RalatNote } from '../shell/RalatNote';
import { SYMBOL_NAMES, applyOp, type SetOp } from './logic';

const ON = 'var(--stabilo)';
const OFF = 'var(--surface)';
const OUT = 'var(--paper)';

interface OpDef {
  label: ReactNode;
  name: string;
  setName: ReactNode;
  a: string;
  b: string;
  ab: string;
  out: string;
}

// Arsiran tiap operasi persis seperti mockup Level1: a = A saja, b = B saja, ab = irisan, out = di luar A ∪ B.
const OPS: Record<SetOp, OpDef> = {
  and: { label: '∩', name: 'Irisan', setName: 'A ∩ B', a: OFF, b: OFF, ab: ON, out: OUT },
  or: { label: '∪', name: 'Gabungan', setName: 'A ∪ B', a: ON, b: ON, ab: ON, out: OUT },
  min: { label: 'A−B', name: 'Selisih A dan B', setName: 'A − B', a: ON, b: OFF, ab: OFF, out: OUT },
  xor: { label: '⊕', name: 'Beda setangkup', setName: 'A ⊕ B', a: ON, b: ON, ab: OFF, out: OUT },
  comp: {
    label: (
      <>
        A<sup>c</sup>
      </>
    ),
    name: 'Komplemen A',
    setName: (
      <>
        A<sup>c</sup>
      </>
    ),
    a: OFF,
    b: ON,
    ab: OFF,
    out: ON,
  },
};
const ORDER: SetOp[] = ['and', 'or', 'min', 'xor', 'comp'];

export function Himpunan({ onNext }: { onNext: () => void }) {
  const [op, setOp] = useState<SetOp | null>(null);
  const [triedAnd, setTriedAnd] = useState(false);
  const cur = op ? OPS[op] : { a: OFF, b: OFF, ab: OFF, out: OUT };
  const members = op ? applyOp(op) : [];

  return (
    <div className="sh-split">
      <section className="sh-card" aria-label="Coba">
        <p className="sh-hint">
          S berisi 6 simbol gulungan slot. A = simbol buah, B = simbol merah. Tekan ∩ untuk mengarsir simbol yang buah dan merah
          sekaligus, lalu coba operasi lainnya.
        </p>
        <svg
          viewBox="0 0 330 178"
          className="l1-venn"
          role="img"
          aria-label="Diagram Venn: A berisi Lemon, Ceri, Semangka. B berisi Ceri, Semangka, Tujuh. Lonceng dan Bintang di luar keduanya."
        >
          <defs>
            <clipPath id="l1-clipA">
              <circle cx="128" cy="92" r="64" />
            </clipPath>
          </defs>
          <rect x="2" y="2" width="326" height="174" rx="12" fill={cur.out} stroke="var(--line-3)" strokeWidth="2" />
          <circle cx="128" cy="92" r="64" fill={cur.a} />
          <circle cx="202" cy="92" r="64" fill={cur.b} />
          <circle cx="202" cy="92" r="64" fill={cur.ab} clipPath="url(#l1-clipA)" />
          <circle cx="128" cy="92" r="64" fill="none" stroke="var(--ink)" strokeWidth="2" />
          <circle cx="202" cy="92" r="64" fill="none" stroke="var(--ink)" strokeWidth="2" />
          <g fontFamily="Poppins, sans-serif" fill="var(--ink)">
            <text x="16" y="24" fontSize="14" fontWeight="700">
              S
            </text>
            <text x="34" y="40" fontSize="13" fontWeight="700">
              A buah
            </text>
            <text x="244" y="40" fontSize="13" fontWeight="700">
              B merah
            </text>
          </g>
          <g fontFamily="Poppins, sans-serif" fontSize="13" fontWeight="600" fill="var(--ink)" textAnchor="middle">
            <text x="100" y="97">Lemon</text>
            {/* Halo sewarna arsiran irisan supaya label tidak tertabrak garis lingkaran. */}
            <g stroke={cur.ab === OFF ? 'var(--surface)' : cur.ab} strokeWidth="4" paintOrder="stroke" strokeLinejoin="round">
              <text x="165" y="84">Ceri</text>
              <text x="165" y="106" fontSize="12">
                Semangka
              </text>
            </g>
            <text x="232" y="97">Tujuh</text>
            <text x="40" y="160">Lonceng</text>
            <text x="290" y="160">Bintang</text>
          </g>
        </svg>
        <div className="l1-ops" role="group" aria-label="Operasi himpunan">
          {ORDER.map((k) => (
            <button
              key={k}
              type="button"
              className={k === 'min' || k === 'comp' ? 'ui-choice' : 'ui-choice l1-op--math'}
              aria-pressed={op === k}
              aria-label={OPS[k].name}
              onClick={() => {
                setOp(k);
                if (k === 'and') setTriedAnd(true);
              }}
            >
              {OPS[k].label}
            </button>
          ))}
        </div>
        {op ? (
          <p className="sh-stabilo" aria-live="polite">
            {OPS[op].setName} = {'{'}
            {members.map((m) => SYMBOL_NAMES[m]).join(', ')}
            {'}'} <span>· {members.length} dari 6</span>
          </p>
        ) : null}
      </section>

      <div className="sh-stack sh-aside">
        <ExplainCard
          unlocked={triedAnd}
          lockText="Penjelasannya terbuka setelah kamu menekan ∩."
          result="Peluang dapat simbol buah dan merah: 1/3"
          tex="P(A \cap B) = \frac{n(A \cap B)}{n(S)} = \frac{2}{6} = \frac{1}{3}"
          meaning={
            <>
              A ∩ B berisi simbol yang masuk A dan B sekaligus: Ceri dan Semangka, dua dari enam. Kalau irisannya kosong, A dan B{' '}
              <b>saling lepas</b> dan <Formula tex="P(A \cap B) = 0" />: satu dadu tidak bisa sekaligus menunjukkan 3 dan 4.
            </>
          }
          judol="Isi gulungan tidak ikut berubah dengan jam. Main jam 02.00 atau 14.00, S tetap berisi enam simbol yang sama, jadi “jam gacor” tidak menggeser peluangmu."
        >
          <RalatNote slide={40}>
            PDF menulis peluang 3 dan 4 pada sebuah dadu = 1/36. Untuk satu dadu peluangnya 0. Angka 1/36 berlaku untuk dua dadu: dadu
            pertama 3, dadu kedua 4.
          </RalatNote>
        </ExplainCard>
        {triedAnd ? (
          <Button block className="sh-next" onClick={onNext}>
            Lanjut: susun ruang sampel
            <ChevronRight />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
