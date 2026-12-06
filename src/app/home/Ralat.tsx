import { useEffect, type ReactNode } from 'react';
import { PageHeader } from '../shell/PageHeader';
import { Formula } from '../ui/Formula';
import { ChevronRight } from '../ui/icons';
import './ralat.css';

interface Ralat {
  slide: number;
  topic: string;
  wrong: ReactNode;
  right: ReactNode;
  why: ReactNode;
  /** true kalau kolom "Tertulis di PDF" berupa ringkasan, bukan kutipan; diberi label "Intinya:". */
  paraphrase?: boolean;
  /** Tautan ke bagian app yang membahas. Kosong = hanya dibahas di halaman ini. */
  href?: string;
  where?: string;
}

// Urutan mengikuti nomor slide.
const RALAT: Ralat[] = [
  {
    slide: 31,
    topic: 'Permutasi siklis (Dalil 3)',
    wrong: <Formula tex="(n-r)!" />,
    right: <Formula tex="(n-1)!" />,
    why: 'Pada susunan melingkar, satu benda dijadikan patokan, lalu sisa n − 1 benda disusun bebas. Tidak ada r di dalil ini.',
    href: '/level/2?tab=permutasi&dalil=3',
    where: 'Level 2 · Permutasi, Dalil 3',
  },
  {
    slide: 33,
    topic: 'Menyekat n benda ke dalam sel (Dalil 5)',
    wrong: <>n₁ unsur dalam sel kedua</>,
    right: <>n₁ unsur dalam sel pertama</>,
    why: 'Indeks dan sel harus cocok: n₁ untuk sel pertama, n₂ untuk sel kedua, dan seterusnya. Kalau tidak, rumus n!/(n₁!·n₂!·…) tidak bisa dibaca.',
    href: '/level/2?tab=permutasi&dalil=5',
    where: 'Level 2 · Permutasi, Dalil 5',
  },
  {
    slide: 36,
    topic: 'Batas nilai peluang',
    wrong: <Formula tex="0 \ge P(A) \le 1" />,
    right: <Formula tex="0 \le P(A) \le 1" />,
    why: 'Peluang tidak pernah negatif dan tidak pernah lebih dari 1. Tulisan di PDF justru berarti P(A) paling besar 0.',
    href: '/level/1?tab=sampel',
    where: 'Level 1 · Sampel',
  },
  {
    slide: 37,
    topic: 'Peluang 1/2 untuk saham atau inflasi',
    paraphrase: true,
    wrong: <>saham atau inflasi bisa naik atau turun, jadi peluang naik 1/2</>,
    right: <>Naik dan turun belum tentu sama mungkin, jadi peluangnya belum tentu 1/2</>,
    why: 'P(A) = n(A)/n(S) hanya berlaku kalau semua hasil sama mungkin. Untuk saham atau inflasi syarat itu belum tentu terpenuhi, jadi dua kemungkinan tidak otomatis berarti masing-masing 1/2.',
    href: '/level/1?tab=sampel',
    where: 'Level 1 · Sampel',
  },
  {
    slide: 40,
    topic: 'Mendapat 3 dan 4 pada sebuah dadu',
    paraphrase: true,
    wrong: <>peluang mendapat 3 dan 4 pada sebuah dadu 1/36</>,
    right: <>Satu dadu: 0, karena 3 dan 4 saling lepas. Nilai 1/36 untuk dua dadu (dadu pertama 3, dadu kedua 4).</>,
    why: 'Satu lemparan satu dadu hanya memberi satu mata. Kejadian "muncul 3" dan "muncul 4" tidak punya irisan, jadi peluang keduanya sekaligus 0.',
    href: '/level/1?tab=himpunan',
    where: 'Level 1 · Himpunan',
  },
  {
    slide: 45,
    topic: 'Warna bola di contoh soal',
    wrong: <>bola biru</>,
    right: <>bola putih</>,
    why: 'Warna bola di jawaban harus sama dengan warna di soal.',
  },
];

export default function RalatPage() {
  useEffect(() => {
    document.title = 'Ralat PDF · PeluangSTK';
  }, []);
  return (
    <div className="sh-page">
      <PageHeader title="Ralat PDF kuliah" />
      <main className="sh-main ralat">
        <p className="sh-hint ralat-intro">
          Enam bagian di PDF materi Peluang yang salah tulis atau menyesatkan. Tiap ralat ditautkan ke bagian app yang membahasnya, kecuali yang cukup dibahas di sini.
        </p>
        <ol className="ralat-list">
          {RALAT.map((r) => (
            <li key={r.slide} className="ralat-item" id={`slide-${r.slide}`}>
              <h2>
                Slide {r.slide}
                <span>{r.topic}</span>
              </h2>
              <dl>
                <div>
                  <dt>Tertulis di PDF</dt>
                  <dd className="ralat-wrong">
                    {r.paraphrase ? <span className="ralat-gist">Intinya: </span> : null}
                    {r.wrong}
                  </dd>
                </div>
                <div>
                  <dt>Yang benar</dt>
                  <dd className="ralat-right">{r.right}</dd>
                </div>
              </dl>
              <p className="ralat-why">{r.why}</p>
              {r.href ? (
                <a href={r.href} className="ralat-link">
                  Lihat di {r.where}
                  <ChevronRight size={16} />
                </a>
              ) : (
                <p className="ralat-here">Dibahas di halaman ini</p>
              )}
            </li>
          ))}
        </ol>
      </main>
    </div>
  );
}
