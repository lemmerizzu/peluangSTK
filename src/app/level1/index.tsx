import { LevelPage } from '../shell/LevelPage';
import { Quiz, type QuizQuestion } from '../ui/Quiz';
import { Himpunan } from './Himpunan';
import { Sampel } from './Sampel';
import { SlotMini } from './SlotMini';
import './level1.css';

export const QUIZ_1: QuizQuestion[] = [
  {
    q: 'S = {Lemon, Ceri, Semangka, Tujuh, Lonceng, Bintang}, A = simbol buah, B = simbol merah {Ceri, Semangka, Tujuh}. Apa isi A ∪ B?',
    options: ['{Ceri, Semangka}', '{Lemon, Ceri, Semangka, Tujuh}', '{Lonceng, Bintang}', '{Lemon, Tujuh}'],
    answer: 1,
    explain: 'Gabungan berisi simbol yang masuk A atau B (atau keduanya): Lemon, Ceri, Semangka, Tujuh.',
  },
  {
    q: 'Slot mini punya 2 gulungan, tiap gulungan berisi Ceri, Lemon, Tujuh. Berapa n(S)?',
    options: ['3', '6', '9', '27'],
    answer: 2,
    explain: 'Tiap gulungan 3 kemungkinan, jadi 3 × 3 = 9 pasangan. 27 untuk 3 gulungan.',
  },
  {
    q: 'Penulisan batas nilai peluang yang benar adalah …',
    options: ['0 ≥ P(A) ≤ 1', '0 ≤ P(A) ≤ 1', '−1 ≤ P(A) ≤ 1', '0 < P(A) < 1'],
    answer: 1,
    explain: 'Peluang tidak pernah negatif dan tidak lebih dari 1. Nilai 0 dan 1 boleh (mustahil dan pasti). PDF slide 36 salah tulis.',
  },
  {
    q: 'Mesin 3 gulungan × 6 simbol, tiap simbol sama mungkin. Berapa peluang tiga Tujuh?',
    options: ['1/6', '1/18', '3/6', '1/216'],
    answer: 3,
    explain: '(1/6) × (1/6) × (1/6) = 1/216, sekitar 0,46%. Satu hasil dari 216 yang sama mungkin.',
  },
  {
    q: 'Temanmu bilang jam 02.00 itu “jam gacor”. Di mesin seimbang tadi, peluang tiga Tujuh jam 02.00 …',
    options: ['lebih besar dari 1/216', 'lebih kecil dari 1/216', 'tetap 1/216', 'tergantung putaran sebelumnya'],
    answer: 2,
    explain: 'Isi gulungan dan RNG tidak membaca jam, dan tiap putaran tidak ingat putaran sebelumnya. Peluangnya tetap 1/216 kapan pun.',
  },
];

export default function Level1() {
  return (
    <LevelPage
      level={1}
      title="Kenali ruang sampelnya"
      tabs={[
        { id: 'himpunan', label: 'Himpunan', render: (go) => <Himpunan onNext={() => go('sampel')} /> },
        { id: 'sampel', label: 'Sampel', render: (go) => <Sampel onNext={() => go('slot')} /> },
        { id: 'slot', label: 'Slot mini', render: (go) => <SlotMini onNext={() => go('kuis')} /> },
        {
          id: 'kuis',
          label: 'Kuis',
          render: () => (
            <div className="l1-quizwrap">
              <Quiz level={1} questions={QUIZ_1} next={{ href: '/level/2', label: 'Masuk Level 2' }} />
            </div>
          ),
        },
      ]}
    />
  );
}
