import { LevelPage } from '../shell/LevelPage';
import { Quiz, type QuizQuestion } from '../ui/Quiz';
import { Kaidah } from './Kaidah';
import { Permutasi } from './Permutasi';
import { Togel } from './Togel';
import './level2.css';

export const QUIZ_2: QuizQuestion[] = [
  {
    q: 'PIN ATM terdiri dari 6 digit, tiap digit 0–9 dan boleh berulang. Ada berapa PIN berbeda?',
    options: ['60', '720', '151.200', '1.000.000'],
    answer: 3,
    explain: 'Kaidah penggandaan: 6 sel, tiap sel 10 cara, jadi 10⁶ = 1.000.000. Angka 151.200 kalau digit tidak boleh berulang.',
  },
  {
    q: '5 pemain duduk di meja bundar. Ada berapa susunan berbeda?',
    options: ['120', '24', '25', '5'],
    answer: 1,
    explain: 'Permutasi siklis (5 − 1)! = 4! = 24. Memutar meja tidak mengubah susunan. PDF slide 31 salah menulis (n − r)!.',
  },
  {
    q: 'Tiket bolak-balik 4D untuk nomor 1122 menutup berapa nomor?',
    options: ['24', '12', '6', '4'],
    answer: 2,
    explain: 'Permutasi unsur sama: 4!/(2!·2!) = 24/4 = 6 nomor, yaitu 1122, 1212, 1221, 2112, 2121, 2211.',
  },
  {
    q: 'Togel 3D membayar ×400 kalau tembus (angka pasaran yang umum beredar). Untuk tiket Rp10.000, berapa rata-rata uang yang balik?',
    options: ['Rp400', 'Rp4.000', 'Rp10.000', 'Rp40.000'],
    answer: 1,
    explain: 'E[balik] = 1/1.000 × Rp4.000.000 = Rp4.000. Dari tiap Rp10.000, rata-rata Rp6.000 masuk ke bandar.',
  },
  {
    q: 'Kamu memilih 3 dari 8 laga untuk satu tiket mix parlay. Urutan tidak penting. Ada berapa pilihan?',
    options: ['24', '56', '336', '512'],
    answer: 1,
    explain: 'Kombinasi C(8, 3) = 8!/(3!·5!) = 56. Angka 336 = ₈P₃ kalau urutan dianggap penting.',
  },
];

export default function Level2() {
  return (
    <LevelPage
      level={2}
      title="Hitung peluang togel"
      tabs={[
        { id: 'kaidah', label: 'Kaidah', render: (go) => <Kaidah onNext={() => go('permutasi')} /> },
        { id: 'permutasi', label: 'Permutasi', render: (go) => <Permutasi onNext={() => go('togel')} /> },
        { id: 'togel', label: 'Togel', render: (go) => <Togel onNext={() => go('kuis')} /> },
        {
          id: 'kuis',
          label: 'Kuis',
          render: () => (
            <div className="l2-quizwrap">
              <Quiz level={2} questions={QUIZ_2} next={{ href: '/level/3', label: 'Masuk Level 3' }} />
            </div>
          ),
        },
      ]}
    />
  );
}
