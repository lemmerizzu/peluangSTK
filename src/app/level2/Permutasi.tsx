import { useEffect, useState } from 'react';
import { ExplainCard } from '../ui/ExplainCard';
import { Button, Stepper } from '../ui/Button';
import { ChevronRight, RefreshIcon } from '../ui/icons';
import { RalatNote } from '../shell/RalatNote';
import { getParam, useLocation } from '../shell/router';
import { circular, factorial, fmtBig, fmtPct, fmtRp, multinomial, nCr, nPr } from '../../lib/math';
import { mulberry32, randomSeed, shuffle } from '../../lib/rng';
import { TICKET_PRICE, TOGEL, bolakBalik, distinctPermutations } from './logic';

type Part = '1' | '2' | '3' | '4' | '5' | 'c';
const PARTS: { id: Part; label: string; title: string }[] = [
  { id: '1', label: 'Dalil 1', title: 'n benda berbeda' },
  { id: '2', label: 'Dalil 2', title: 'ambil r dari n, urutan penting' },
  { id: '3', label: 'Dalil 3', title: 'melingkar' },
  { id: '4', label: 'Dalil 4', title: 'unsur sama (bolak-balik)' },
  { id: '5', label: 'Dalil 5', title: 'menyekat ke sel' },
  { id: 'c', label: 'Kombinasi', title: 'urutan tidak penting' },
];

const LETTERS = 'ABCDEFGH'.split('');

/* ---------- Dalil 1: n! ---------- */
function Dalil1() {
  const [n, setN] = useState(4);
  const [order, setOrder] = useState<number[]>([1, 2, 3, 4]);
  const [tried, setTried] = useState(false);
  const total = factorial(n);
  const prod = Array.from({ length: n }, (_, i) => n - i).join(' \\times ');
  return (
    <div className="sh-split">
      <section className="sh-card" aria-label="Coba Dalil 1">
        <p className="sh-hint">Ada n kartu angka berbeda. Berapa cara menjajarkan semuanya? Acak beberapa kali, lalu ubah n.</p>
        <div className="l2-row">
          <span className="l2-row__label">n kartu</span>
          <Stepper
            value={n}
            min={1}
            max={8}
            label="n"
            onChange={(v) => {
              setN(v);
              setOrder(Array.from({ length: v }, (_, i) => i + 1));
              setTried(true);
            }}
          />
        </div>
        <div className="l2-tiles" aria-live="polite" aria-label={`Susunan: ${order.join(' ')}`}>
          {order.map((d) => (
            <span key={d} className="l2-tile">
              {d}
            </span>
          ))}
        </div>
        <Button
          variant="secondary"
          onClick={() => {
            setOrder(shuffle(order, mulberry32(randomSeed())));
            setTried(true);
          }}
        >
          <RefreshIcon />
          Acak susunan
        </Button>
        <p className="l2-total">
          <span className="l2-total__expr">{n}! =</span> <b>{fmtBig(total)}</b> <span>susunan</span>
        </p>
      </section>
      <div className="sh-stack sh-aside">
        <ExplainCard
          unlocked={tried}
          lockText="Penjelasannya terbuka setelah kamu mengacak atau mengubah n."
          result={`${n} kartu berbeda bisa dijajarkan dengan ${fmtBig(total)} cara.`}
          tex={`\\begin{aligned} ${n}! &= ${n > 1 ? prod : '1'} \\\\ &= ${fmtBig(total)} \\end{aligned}`}
          meaning={`Posisi pertama bisa diisi ${n} kartu, posisi kedua tinggal ${Math.max(n - 1, 1)}, dan seterusnya sampai sisa satu. Kaidah penggandaan memberi n × (n − 1) × … × 1 = n!.`}
          judol="Nomor 4D dengan empat digit berbeda, misalnya 1234, bisa diacak jadi 4! = 24 nomor. Bandar menjual 24 nomor itu sekaligus sebagai tiket “bolak-balik” (lihat Dalil 4)."
        />
      </div>
    </div>
  );
}

/* ---------- Dalil 2: nPr ---------- */
function Dalil2() {
  const [n, setN] = useState(10);
  const [r, setR] = useState(3);
  const [tried, setTried] = useState(false);
  const total = nPr(n, r);
  return (
    <div className="sh-split">
      <section className="sh-card" aria-label="Coba Dalil 2">
        <p className="sh-hint">
          Mesin undian berisi n bola bernomor. Mesin mengambil r bola satu per satu secara acak, tanpa dikembalikan. Kamu menebak urutan
          keluarnya. Berapa urutan yang mungkin?
        </p>
        <div className="l2-row">
          <span className="l2-row__label">n bola</span>
          <Stepper
            value={n}
            min={2}
            max={20}
            label="n"
            onChange={(v) => {
              setN(v);
              setR(Math.min(r, v));
              setTried(true);
            }}
          />
        </div>
        <div className="l2-row">
          <span className="l2-row__label">r diambil</span>
          <Stepper
            value={r}
            min={1}
            max={n}
            label="r"
            onChange={(v) => {
              setR(v);
              setTried(true);
            }}
          />
        </div>
        <p className="l2-total">
          <span className="l2-total__expr">
            {Array.from({ length: r }, (_, i) => n - i).join(' × ')} =
          </span>{' '}
          <b>{fmtBig(total)}</b> <span>urutan</span>
        </p>
      </section>
      <div className="sh-stack sh-aside">
        <ExplainCard
          unlocked={tried}
          lockText="Penjelasannya terbuka setelah kamu mengubah n atau r."
          result={`Ada ${fmtBig(total)} urutan keluar. Kalau undiannya acak, satu tebakan peluangnya 1/${fmtBig(total)}.`}
          tex={`\\begin{aligned} {}_{n}P_{r} &= \\frac{n!}{(n-r)!} \\\\ &= \\frac{${n}!}{${n - r}!} \\\\ &= ${fmtBig(total)} \\end{aligned}`}
          meaning={`Bola pertama bisa ${n} nomor, bola kedua tinggal ${n - 1}, dan seterusnya sampai ${r} bola. Sisa ${n - r} bola yang tidak terambil dibagi keluar lewat (n − r)!. Undian acak membuat semua urutan sama mungkin, jadi tiap urutan peluangnya 1/${fmtBig(total)}.`}
          judol={`Taruhan “tebak urutan keluar” terdengar gampang. Untuk ${n} bola dan ${r} diambil ada ${fmtBig(total)} urutan yang sama mungkin. Kalau hadiahnya kurang dari ${fmtBig(total)} kali taruhan, rata-rata kamu rugi. Hati-hati memakai hitungan ini untuk urutan juara liga: tim tidak sama kuat, jadi urutannya belum tentu sama mungkin.`}
        />
      </div>
    </div>
  );
}

/* ---------- Dalil 3: siklis ---------- */
function SeatTable({ people }: { people: string[] }) {
  const n = people.length;
  const R = 62;
  return (
    <svg viewBox="0 0 200 200" className="l2-table" role="img" aria-label={`Meja bundar, searah jarum jam: ${people.join(', ')}`}>
      <circle cx="100" cy="100" r="44" fill="var(--paper)" stroke="var(--ink)" strokeWidth="2" />
      <text x="100" y="105" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--ink-2)" fontFamily="Poppins, sans-serif">
        meja
      </text>
      {people.map((p, i) => {
        const a = (i / n) * 2 * Math.PI - Math.PI / 2;
        const x = 100 + R * Math.cos(a) * 1.25;
        const y = 100 + R * Math.sin(a) * 1.25;
        return (
          <g key={i}>
            <circle cx={x} cy={y} r="17" fill={p === 'A' ? 'var(--stabilo)' : 'var(--surface)'} stroke="var(--ink)" strokeWidth="2" />
            <text x={x} y={y + 5} textAnchor="middle" fontSize="15" fontWeight="800" fill="var(--ink)" fontFamily="Poppins, sans-serif">
              {p}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function Dalil3() {
  const [n, setN] = useState(4);
  const [people, setPeople] = useState<string[]>(LETTERS.slice(0, 4));
  const [rotations, setRotations] = useState(0);
  const total = circular(n);
  const fromA = (() => {
    const i = people.indexOf('A');
    return [...people.slice(i), ...people.slice(0, i)];
  })();
  return (
    <div className="sh-split">
      <section className="sh-card" aria-label="Coba Dalil 3">
        <p className="sh-hint">
          {n} pemain duduk di meja bundar. Putar mejanya: apakah susunannya berubah? Lalu tukar dua kursi dan bandingkan.
        </p>
        <div className="l2-row">
          <span className="l2-row__label">n pemain</span>
          <Stepper
            value={n}
            min={3}
            max={8}
            label="n"
            onChange={(v) => {
              setN(v);
              setPeople(LETTERS.slice(0, v));
            }}
          />
        </div>
        <SeatTable people={people} />
        <div className="l2-cellactions">
          <Button
            variant="secondary"
            size="small"
            onClick={() => {
              setPeople([people[people.length - 1], ...people.slice(0, -1)]);
              setRotations(rotations + 1);
            }}
          >
            <RefreshIcon />
            Putar meja
          </Button>
          <Button
            variant="secondary"
            size="small"
            onClick={() => {
              const next = people.slice();
              [next[1], next[2]] = [next[2], next[1]];
              setPeople(next);
            }}
          >
            Tukar dua kursi
          </Button>
        </div>
        <p className="sh-stabilo" aria-live="polite">
          Mulai dari A, searah jarum jam: {fromA.join(', ')}
        </p>
      </section>
      <div className="sh-stack sh-aside">
        <ExplainCard
          unlocked={rotations > 0}
          lockText="Penjelasannya terbuka setelah kamu memutar meja."
          result={`${n} pemain di meja bundar punya ${fmtBig(total)} susunan berbeda, bukan ${fmtBig(factorial(n))}.`}
          tex={`(n-1)! = ${n - 1}! = ${fmtBig(total)}`}
          meaning={`Memutar meja tidak mengubah siapa duduk di sebelah siapa. Jadi A dijadikan patokan, lalu ${n - 1} pemain lain disusun bebas: (${n} − 1)!. Ke-${n} putaran dari satu susunan dihitung sekali.`}
          judol="Meja kartu online juga melingkar. Kursi “hoki” tidak ada: yang menentukan hasil adalah kartu yang dibagikan, bukan posisi dudukmu."
        >
          <RalatNote slide={31}>PDF menulis permutasi siklis (n − r)!. Yang benar (n − 1)!: tidak ada r di dalil ini.</RalatNote>
        </ExplainCard>
      </div>
    </div>
  );
}

/* ---------- Dalil 4: tiket bolak-balik ---------- */
const BB_EXAMPLES = ['1234', '1123', '1122', '1112'];

function Dalil4() {
  const [num, setNum] = useState('1234');
  const [draft, setDraft] = useState('');
  const [tried, setTried] = useState<string[]>([]);
  const bb = bolakBalik(num);
  const perms = distinctPermutations(num);
  const prize = TOGEL['4D'].pay * TICKET_PRICE;

  function pick(v: string) {
    setNum(v);
    if (!tried.includes(v)) setTried([...tried, v]);
  }

  const denomTex = bb.parts.map((p) => `${p}!`).join('\\,');
  return (
    <div className="sh-split">
      <section className="sh-card" aria-label="Coba Dalil 4">
        <p className="sh-hint">
          Tiket “bolak-balik” (BB) 4D membeli semua susunan dari digit nomormu. Pilih nomor, lihat berapa nomor yang ditutup dan berapa
          biayanya. Coba minimal dua nomor.
        </p>
        <div className="l2-presets" role="group" aria-label="Nomor contoh">
          {BB_EXAMPLES.map((e) => (
            <button key={e} type="button" className="ui-choice ui-choice--cobalt l2-num" aria-pressed={num === e} onClick={() => pick(e)}>
              {e}
            </button>
          ))}
        </div>
        <form
          className="l2-own"
          onSubmit={(e) => {
            e.preventDefault();
            if (/^\d{4}$/.test(draft)) pick(draft);
          }}
        >
          <label htmlFor="l2-bb-input">Nomormu sendiri</label>
          <div className="l2-own__row">
            <input
              id="l2-bb-input"
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              placeholder="4 digit"
              value={draft}
              onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
            />
            <Button type="submit" variant="secondary" size="small" disabled={!/^\d{4}$/.test(draft)}>
              Pakai
            </Button>
          </div>
        </form>
        <div className="l2-perms" aria-label={`${perms.length} susunan`}>
          {perms.map((p) => (
            <span key={p} className="l2-perm">
              {p}
            </span>
          ))}
        </div>
        <dl className="l2-bbstats">
          <div>
            <dt>Nomor ditutup dari 10.000</dt>
            <dd>{bb.k}</dd>
          </div>
          <div>
            <dt>Biaya</dt>
            <dd>{fmtRp(bb.cost)}</dd>
          </div>
          <div>
            <dt>Rata-rata balik</dt>
            {tried.length >= 2 ? (
              <dd className="l2-loss">{fmtPct(bb.ratio, 0)}</dd>
            ) : (
              <dd className="l2-pending">Coba {2 - tried.length} nomor lagi</dd>
            )}
          </div>
        </dl>
      </section>
      <div className="sh-stack sh-aside">
        <ExplainCard
          unlocked={tried.length >= 2}
          lockText={`Penjelasannya terbuka setelah kamu mencoba dua nomor. Sudah ${tried.length}.`}
          result={`BB ${num} menutup ${bb.k} nomor, tapi rata-rata uang balik tetap 30%.`}
          resultTone="loss"
          tex={`\\begin{aligned} &\\frac{n!}{n_1!\\,n_2!\\cdots n_k!} \\\\ &= \\frac{4!}{${denomTex}} = ${bb.k} \\end{aligned}`}
          meaning={`Digit yang kembar tidak menghasilkan susunan baru, jadi 4! dibagi faktorial banyak tiap digit kembar. 1234 memberi 24, 1123 memberi 12, 1122 memberi 6, 1112 memberi 4.`}
          judol={`BB ${num} membeli ${bb.k} tiket: ${bb.k} × ${fmtRp(TICKET_PRICE)} = ${fmtRp(bb.cost)}. Peluang tembus naik jadi ${bb.k}/10.000, tapi hadiahnya tetap ${fmtRp(prize)} untuk satu nomor yang tembus. Rata-rata balik ${bb.k}/10.000 × ${fmtRp(prize)} = ${fmtRp(bb.expectedBack)}, tetap 30% dari ${fmtRp(bb.cost)}. Kamu cuma membeli lebih banyak tiket yang sama ruginya.`}
          note="Harga tiket Rp10.000 dan hadiah ×3.000 angka contoh; ×3.000 adalah angka pasaran yang umum beredar."
        />
      </div>
    </div>
  );
}

/* ---------- Dalil 5: menyekat ke sel ---------- */
function Dalil5() {
  const [parts, setParts] = useState([4, 3, 2]);
  const [tried, setTried] = useState(false);
  const n = parts[0] + parts[1] + parts[2];
  const total = multinomial(parts);
  const names = ['Ceri', 'Lemon', 'Tujuh'];
  return (
    <div className="sh-split">
      <section className="sh-card" aria-label="Coba Dalil 5">
        <p className="sh-hint">
          Satu gulungan punya n posisi. Pembuat mesin menyekatnya jadi tiga sel: n₁ posisi Ceri, n₂ posisi Lemon, n₃ posisi Tujuh. Berapa
          cara menyusun gulungannya?
        </p>
        {parts.map((v, i) => (
          <div key={i} className="l2-row">
            <span className="l2-row__label">
              n{['₁', '₂', '₃'][i]} {names[i]}
            </span>
            <Stepper
              value={v}
              min={1}
              max={6}
              label={`n${i + 1} ${names[i]}`}
              onChange={(x) => {
                setParts(parts.map((p, j) => (j === i ? x : p)));
                setTried(true);
              }}
            />
          </div>
        ))}
        <p className="l2-total">
          <span className="l2-total__expr">n = {n},</span> <b>{fmtBig(total)}</b> <span>susunan gulungan</span>
        </p>
      </section>
      <div className="sh-stack sh-aside">
        <ExplainCard
          unlocked={tried}
          lockText="Penjelasannya terbuka setelah kamu mengubah isi salah satu sel."
          result={`Gulungan ${n} posisi bisa disusun dengan ${fmtBig(total)} cara.`}
          tex={`\\begin{aligned} \\binom{n}{n_1,\\,n_2,\\,n_3} &= \\frac{n!}{n_1!\\,n_2!\\,n_3!} \\\\ &= \\frac{${n}!}{${parts[0]}!\\,${parts[1]}!\\,${parts[2]}!} \\\\ &= ${fmtBig(total)} \\end{aligned}`}
          meaning="Menyekat n benda ke r sel, dengan n₁ unsur di sel pertama, n₂ di sel kedua, dan seterusnya, ada n!/(n₁!·n₂!·…·nᵣ!) cara. Rumusnya sama dengan Dalil 4: posisi di satu sel tidak dibedakan urutannya."
          judol="Pembuat mesin bebas memilih berapa posisi untuk tiap simbol. Makin sedikit Tujuh di gulungan, makin jarang tiga Tujuh keluar. Di Level 3 kamu mengatur isi gulungan sendiri dan melihat RTP-nya berubah."
        >
          <RalatNote slide={33}>PDF menulis “n₁ unsur dalam sel kedua”. Yang benar n₁ unsur dalam sel pertama.</RalatNote>
        </ExplainCard>
      </div>
    </div>
  );
}

/* ---------- Kombinasi ---------- */
function Kombinasi() {
  const [n, setN] = useState(10);
  const [r, setR] = useState(4);
  const [tried, setTried] = useState(false);
  const c = nCr(n, r);
  const p = nPr(n, r);
  return (
    <div className="sh-split">
      <section className="sh-card" aria-label="Coba kombinasi">
        <p className="sh-hint">
          Ada n pertandingan minggu ini. Kamu memilih r pertandingan untuk satu tiket mix parlay. Urutan pilihan tidak penting.
        </p>
        <div className="l2-row">
          <span className="l2-row__label">n laga</span>
          <Stepper
            value={n}
            min={2}
            max={20}
            label="n"
            onChange={(v) => {
              setN(v);
              setR(Math.min(r, v));
              setTried(true);
            }}
          />
        </div>
        <div className="l2-row">
          <span className="l2-row__label">r dipilih</span>
          <Stepper
            value={r}
            min={1}
            max={n}
            label="r"
            onChange={(v) => {
              setR(v);
              setTried(true);
            }}
          />
        </div>
        <dl className="l2-bbstats l2-bbstats--two">
          <div>
            <dt>Kalau urutan penting</dt>
            <dd>{fmtBig(p)}</dd>
          </div>
          <div>
            <dt>Urutan tidak penting</dt>
            <dd>{fmtBig(c)}</dd>
          </div>
        </dl>
      </section>
      <div className="sh-stack sh-aside">
        <ExplainCard
          unlocked={tried}
          lockText="Penjelasannya terbuka setelah kamu mengubah n atau r."
          result={`Ada ${fmtBig(c)} cara memilih ${r} dari ${n} laga.`}
          tex={`\\begin{aligned} \\binom{n}{r} &= \\frac{n!}{r!\\,(n-r)!} \\\\ &= \\frac{${n}!}{${r}!\\,${n - r}!} \\\\ &= ${fmtBig(c)} \\end{aligned}`}
          meaning={`Permutasi menghitung ${fmtBig(p)} urutan. Tiap pilihan ${r} laga muncul ${fmtBig(factorial(r))} kali (${r}! urutan), jadi dibagi ${r}!: ${fmtBig(p)} ÷ ${fmtBig(factorial(r))} = ${fmtBig(c)}.`}
          judol="Mix parlay terasa seperti punya banyak pilihan. Tapi satu tiket hanya menang kalau SEMUA laga di dalamnya tembus. Di Level 3 kamu menghitung kenapa peluangnya runtuh tiap laga ditambah."
        />
      </div>
    </div>
  );
}

export function Permutasi({ onNext }: { onNext: () => void }) {
  const loc = useLocation();
  const asked = getParam(loc, 'dalil') as Part | null;
  const valid = asked && PARTS.some((p) => p.id === asked) ? asked : null;
  // Mulai dari Dalil 1 supaya urutannya runtut; tautan ?dalil= (mis. dari halaman Ralat) langsung ke dalil itu.
  const [part, setPart] = useState<Part>(valid ?? '1');
  // Tautan dari halaman Ralat (?dalil=3) tetap berlaku walau panel sudah terpasang.
  useEffect(() => {
    if (valid) setPart(valid);
  }, [valid]);
  const cur = PARTS.find((p) => p.id === part)!;
  return (
    <div className="sh-stack">
      <div className="l2-parts" role="group" aria-label="Pilih dalil">
        {PARTS.map((p) => (
          <button key={p.id} type="button" className="ui-choice ui-choice--cobalt" aria-pressed={part === p.id} onClick={() => setPart(p.id)}>
            {p.label}
          </button>
        ))}
      </div>
      <h2 className="l2-parttitle">
        {cur.label}: {cur.title}
      </h2>
      {/* Semua dalil tetap terpasang supaya hasil coba tidak hilang saat pindah dalil. */}
      <div hidden={part !== '1'}>
        <Dalil1 />
      </div>
      <div hidden={part !== '2'}>
        <Dalil2 />
      </div>
      <div hidden={part !== '3'}>
        <Dalil3 />
      </div>
      <div hidden={part !== '4'}>
        <Dalil4 />
      </div>
      <div hidden={part !== '5'}>
        <Dalil5 />
      </div>
      <div hidden={part !== 'c'}>
        <Kombinasi />
      </div>
      <Button className="sh-next l2-nextbtn" onClick={onNext}>
        Lanjut: lab togel
        <ChevronRight />
      </Button>
    </div>
  );
}
