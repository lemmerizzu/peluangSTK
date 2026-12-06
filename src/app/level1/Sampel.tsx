import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ExplainCard } from '../ui/ExplainCard';
import { Button } from '../ui/Button';
import { ChevronRight, PlusIcon } from '../ui/icons';
import { RalatNote } from '../shell/RalatNote';
import { MINI, SYMBOL_NAMES, fillSlot, isTwin, pairKey, sampleSpace, type FillSlot, type Pair, type SymbolId } from './logic';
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

const cellId = (a: SymbolId, b: SymbolId) => `l1s-t-${a}-${b}`;
const branchId = (a: SymbolId) => `l1s-p-${a}`;

/** Hasil yang sudah masuk S. Kembar diarsir stabilo setelah S lengkap. */
function FilledPair({ p, twinOn }: { p: Pair; twinOn: boolean }) {
  const twin = twinOn && isTwin(p);
  return (
    <span className={`l1-cell l1-cell--found${twin ? ' l1-cell--twin' : ''}`} role="img" aria-label={`${pairText(p)}${twin ? ', kembar' : ''}`}>
      <SymbolIcon id={p[0]} size={22} title={false} />
      <SymbolIcon id={p[1]} size={22} title={false} />
    </span>
  );
}

export function Sampel({ onNext }: { onNext: () => void }) {
  const [method, setMethod] = useState<Method>('daftar');
  const [found, setFound] = useState<string[]>([]);
  const [pick1, setPick1] = useState<SymbolId | null>(null);
  const [pick2, setPick2] = useState<SymbolId | null>(null);
  // Tempat kosong di pohon/tabel yang sedang diisi (pemilih simbol gulungan 2 terbuka).
  const [active, setActive] = useState<{ slot: FillSlot; from: string } | null>(null);
  const [msg, setMsg] = useState('');
  const pendingFocus = useRef<string | null>(null);
  const complete = found.length === N_S;
  const has = (p: Pair) => found.includes(pairKey(p));
  const listed = ALL.filter(has);
  const foundPairs = found.map((k) => ALL.find((p) => pairKey(p) === k)!);

  useEffect(() => {
    const id = pendingFocus.current;
    if (!id) return;
    pendingFocus.current = null;
    document.getElementById(id)?.focus();
  });

  /** Coba masukkan pasangan. `next` dihitung di luar updater supaya pesan dan state tidak saling menunggu. */
  function tryFill(slot: FillSlot, second: SymbolId): boolean {
    const r = fillSlot(slot, second, found);
    if (!r.ok) {
      if (r.reason === 'kolom' && slot.method === 'tabel') {
        setMsg(
          `Belum pas: sel ini ada di kolom ${SYMBOL_NAMES[slot.col]}, jadi gulungan 2-nya ${SYMBOL_NAMES[slot.col]}, bukan ${SYMBOL_NAMES[second]}.`,
        );
      } else if (slot.method === 'pohon') {
        setMsg(`${pairText(r.pair)} sudah ada di cabang ${SYMBOL_NAMES[slot.first]}. Tiap hasil cukup ditulis sekali; pilih simbol lain.`);
      } else {
        setMsg(`${pairText(r.pair)} sudah ada di S. Tiap hasil cukup ditulis sekali.`);
      }
      return false;
    }
    const next = [...found, pairKey(r.pair)];
    setFound(next);
    setMsg(next.length === N_S ? `Lengkap: n(S) = ${N_S}.` : `${pairText(r.pair)} masuk S. Sekarang n(S) = ${next.length}.`);
    return true;
  }

  function open(slot: FillSlot, from: string) {
    setActive({ slot, from });
    setMsg('');
    pendingFocus.current = 'l1s-pick-0';
  }

  function cancel() {
    if (active) pendingFocus.current = active.from;
    setActive(null);
  }

  function choose(second: SymbolId) {
    if (!active) return;
    if (!tryFill(active.slot, second)) return;
    setActive(null);
    // Fokus ke tempat kosong berikutnya (urutan baca), atau ke ringkasan S kalau sudah lengkap.
    const after = [...found, pairKey([active.slot.first, second] as const)];
    pendingFocus.current = nextEmptyId(method, after, active.slot.first) ?? 'l1s-summary';
  }

  function onPickerKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.preventDefault();
      cancel();
    }
  }

  const pickerLabel = active
    ? active.slot.method === 'tabel'
      ? `Sel baris ${SYMBOL_NAMES[active.slot.first]}, kolom ${SYMBOL_NAMES[active.slot.col]}: pilih simbol gulungan 2.`
      : `Cabang ${SYMBOL_NAMES[active.slot.first]}: pilih simbol gulungan 2.`
    : '';

  const picker = active ? (
    <div className="l1-picker" role="group" aria-labelledby="l1s-pick-label" onKeyDown={onPickerKey}>
      <p id="l1s-pick-label" className="l1-picker__label">
        {pickerLabel}
      </p>
      <div className="l1-picker__opts">
        {MINI.map((s, i) => (
          <button key={s} id={`l1s-pick-${i}`} type="button" className="ui-choice l1-symchoice" aria-label={SYMBOL_NAMES[s]} onClick={() => choose(s)}>
            <SymbolIcon id={s} size={24} title={false} />
          </button>
        ))}
        <Button variant="ghost" size="small" onClick={cancel}>
          Batal
        </Button>
      </div>
    </div>
  ) : null;

  return (
    <div className="sh-split">
      <section className="sh-card" aria-label="Coba">
        <p className="sh-hint">
          Slot mini ini punya 2 gulungan, tiap gulungan berisi Ceri, Lemon, dan Tujuh. Susun ruang sampel S: semua hasil yang mungkin.
          Pakai cara mana pun, ketiganya mengisi S yang sama.
        </p>
        <div className="l1-methods" role="group" aria-label="Cara menyusun">
          {METHODS.map((m) => (
            <button
              key={m.id}
              type="button"
              className="ui-choice"
              aria-pressed={method === m.id}
              onClick={() => {
                setMethod(m.id);
                setActive(null);
              }}
            >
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
              onClick={() => pick1 && pick2 && tryFill({ method: 'daftar', first: pick1 }, pick2)}
            >
              <PlusIcon />
              {pick1 && pick2 ? `Tambah ${pairText([pick1, pick2])}` : 'Pilih simbol tiap gulungan'}
            </Button>
            {foundPairs.length ? (
              <ul className="l1-daftar__list" aria-label="Hasil yang sudah kamu tulis">
                {foundPairs.map((p) => (
                  <li key={pairKey(p)}>
                    <FilledPair p={p} twinOn={complete} />
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {method === 'pohon' ? (
          <div className="l1-tree" role="group" aria-label="Diagram pohon: cabang pertama gulungan 1, ranting gulungan 2">
            <p className="l1-tree__root">Mulai</p>
            <ul>
              {MINI.map((a) => {
                const leaves = foundPairs.filter((p) => p[0] === a);
                const isActive = active?.slot.method === 'pohon' && active.slot.first === a;
                return (
                  <li key={a} className="l1-tree__branch">
                    <span className="l1-tree__node">
                      <SymbolIcon id={a} size={22} />
                    </span>
                    <ul>
                      {leaves.map((p) => (
                        <li key={pairKey(p)} className="l1-tree__leaf">
                          <FilledPair p={p} twinOn={complete} />
                        </li>
                      ))}
                      {leaves.length < MINI.length ? (
                        <li className="l1-tree__leaf">
                          <button
                            type="button"
                            id={branchId(a)}
                            data-empty="true"
                            className={`l1-cell${isActive ? ' l1-cell--active' : ''}`}
                            aria-expanded={isActive}
                            aria-label={`Tambah ranting gulungan 2 di cabang ${SYMBOL_NAMES[a]}`}
                            onClick={() => open({ method: 'pohon', first: a }, branchId(a))}
                          >
                            <PlusIcon size={16} />
                          </button>
                        </li>
                      ) : null}
                    </ul>
                  </li>
                );
              })}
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
                  if (has(p)) return <FilledPair key={b} p={p} twinOn={complete} />;
                  const isActive = active?.slot.method === 'tabel' && active.slot.first === a && active.slot.col === b;
                  return (
                    <button
                      key={b}
                      type="button"
                      id={cellId(a, b)}
                      data-empty="true"
                      className={`l1-cell${isActive ? ' l1-cell--active' : ''}`}
                      aria-expanded={isActive}
                      aria-label={`Isi sel baris ${SYMBOL_NAMES[a]}, kolom ${SYMBOL_NAMES[b]}`}
                      onClick={() => open({ method: 'tabel', first: a, col: b }, cellId(a, b))}
                    >
                      <PlusIcon size={16} />
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        ) : null}

        {picker}

        <p className="sh-muted l1-status" role="status">
          {msg}
        </p>
        <p className="sh-stabilo" id="l1s-summary" tabIndex={-1}>
          S = {'{'}
          {listed.length ? listed.map(pairText).join(', ') : ' '}
          {'}'} <span>· n(S) = {found.length}{complete ? ', lengkap' : ''}</span>
        </p>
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
            Peluang 1/2 untuk saham atau inflasi naik mengandaikan naik dan turun sama mungkin. Keduanya belum tentu sama mungkin, jadi
            peluangnya belum tentu 1/2.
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

/** Id tempat kosong pertama (urutan baca) di cara yang sedang dipakai, setelah S = `found`. */
function nextEmptyId(method: Method, found: readonly string[], branch: SymbolId): string | null {
  const space = (a: SymbolId) => found.filter((k) => k.startsWith(`${a}-`)).length < MINI.length;
  if (method === 'tabel') {
    for (const a of MINI) for (const b of MINI) if (!found.includes(pairKey([a, b]))) return cellId(a, b);
    return null;
  }
  if (method === 'pohon') {
    // Cabang yang sama dulu kalau masih ada ranting kosong.
    if (space(branch)) return branchId(branch);
    for (const a of MINI) if (space(a)) return branchId(a);
  }
  return null;
}
