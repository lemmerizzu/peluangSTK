import { useState } from 'react';
import { ExplainCard } from '../ui/ExplainCard';
import { Button, Stepper } from '../ui/Button';
import { ChevronRight, PlusIcon } from '../ui/icons';
import { fmtBig } from '../../lib/math';
import { multiplyRule } from './logic';

interface Cell {
  label: string;
  n: number;
}

const PRESETS: { id: string; name: string; note: string; cells: Cell[] }[] = [
  {
    id: 'togel',
    name: 'Kode togel 4D',
    note: '4 sel, tiap sel angka 0–9.',
    cells: Array.from({ length: 4 }, (_, i) => ({ label: `Digit ${i + 1}`, n: 10 })),
  },
  {
    id: 'pin',
    name: 'PIN 6 digit',
    note: '6 sel, tiap sel angka 0–9.',
    cells: Array.from({ length: 6 }, (_, i) => ({ label: `Digit ${i + 1}`, n: 10 })),
  },
  {
    id: 'plat',
    name: 'Plat nomor',
    note: 'Disederhanakan: 4 angka lalu 2 huruf (A–Z), kode wilayah tetap.',
    cells: [
      ...Array.from({ length: 4 }, (_, i) => ({ label: `Angka ${i + 1}`, n: 10 })),
      { label: 'Huruf 1', n: 26 },
      { label: 'Huruf 2', n: 26 },
    ],
  },
];

const MAX_CELLS = 8;

export function Kaidah({ onNext }: { onNext: () => void }) {
  const [cells, setCells] = useState<Cell[]>([
    { label: 'Sel 1', n: 3 },
    { label: 'Sel 2', n: 2 },
  ]);
  const [preset, setPreset] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const total = multiplyRule(cells.map((c) => c.n));
  const expr = cells.map((c) => c.n).join(' × ');
  const current = PRESETS.find((p) => p.id === preset);

  function update(next: Cell[], keepPreset = false) {
    setCells(next);
    setTouched(true);
    if (!keepPreset) setPreset(null);
  }

  return (
    <div className="sh-split">
      <section className="sh-card" aria-label="Coba">
        <p className="sh-hint">
          Isi tiap sel satu per satu. Sel pertama bisa diisi n₁ cara, sel kedua n₂ cara, dan seterusnya. Pilih contoh atau atur sendiri
          banyak cara tiap sel.
        </p>
        <div className="l2-presets" role="group" aria-label="Contoh">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className="ui-choice ui-choice--cobalt"
              aria-pressed={preset === p.id}
              onClick={() => {
                update(p.cells.map((c) => ({ ...c })), true);
                setPreset(p.id);
              }}
            >
              {p.name}
            </button>
          ))}
        </div>
        {current ? <p className="sh-muted">{current.note}</p> : null}

        <ol className="l2-cells">
          {cells.map((c, i) => (
            <li key={i} className="l2-cellrow">
              <span className="l2-cellrow__name">
                <b>Sel {i + 1}</b>
                {c.label !== `Sel ${i + 1}` ? <span>{c.label}</span> : null}
              </span>
              <Stepper
                value={c.n}
                min={1}
                max={36}
                label={`banyak cara sel ${i + 1}`}
                onChange={(v) => update(cells.map((x, j) => (j === i ? { ...x, n: v } : x)))}
              />
            </li>
          ))}
        </ol>
        <div className="l2-cellactions">
          <Button
            variant="secondary"
            size="small"
            disabled={cells.length >= MAX_CELLS}
            onClick={() => update([...cells, { label: `Sel ${cells.length + 1}`, n: 10 }])}
          >
            <PlusIcon />
            Tambah sel
          </Button>
          <Button variant="secondary" size="small" disabled={cells.length <= 1} onClick={() => update(cells.slice(0, -1))}>
            Hapus sel terakhir
          </Button>
        </div>
        <p className="l2-total" aria-live="polite">
          <span className="l2-total__expr">{expr} =</span> <b>{fmtBig(total)}</b> <span>cara</span>
        </p>
      </section>

      <div className="sh-stack sh-aside">
        <ExplainCard
          unlocked={touched}
          lockText="Penjelasannya terbuka setelah kamu memilih contoh atau mengubah isi sel."
          result={`${cells.length} sel ini bisa diisi dengan ${fmtBig(total)} cara.`}
          tex={`\\begin{aligned} N &= n_1 \\times n_2 \\times \\cdots \\times n_k \\\\ &= ${fmtBig(total)} \\end{aligned}`}
          meaning="Kaidah penggandaan: kalau sel pertama bisa diisi n₁ cara, dan untuk tiap cara itu sel kedua bisa diisi n₂ cara, maka dua sel bisa diisi n₁ × n₂ cara. Tambah sel, kalikan lagi."
          judol="Kode togel 4D cuma 4 sel berisi angka 0–9, jadi ada 10 × 10 × 10 × 10 = 10.000 nomor. Bandar membayar ×3.000 kalau tembus (angka pasaran yang umum beredar), padahal peluangmu 1 dari 10.000. Selisih itu yang dibongkar di tab Togel."
          note="Ralat slide 33 (n₁ unsur di sel pertama, bukan sel kedua) dibahas di Permutasi, Dalil 5."
        />
        {touched ? (
          <Button block className="sh-next" onClick={onNext}>
            Lanjut: permutasi
            <ChevronRight />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
