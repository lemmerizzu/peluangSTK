// Teorema Bayes untuk "akun baru gacor": apakah menang di awal tanda situs sedang memancing?

export interface BayesInput {
  /** P(situs memancing) sebelum main */
  prior: number;
  /** P(menang awal | situs memancing) */
  likeBait: number;
  /** P(menang awal | situs normal) */
  likeNormal: number;
}

export interface BayesTree {
  /** peluang gabungan tiap daun pohon */
  baitWin: number;
  baitLose: number;
  normalWin: number;
  normalLose: number;
  /** peluang total (hukum peluang total) */
  pWin: number;
  pLose: number;
  /** posterior P(memancing | hasil) */
  postIfWin: number;
  postIfLose: number;
}

// [KODE INTI] Pohon peluang + teorema Bayes:
// P(B | M) = P(M | B)·P(B) / [P(M | B)·P(B) + P(M | N)·P(N)]
export function bayesTree({ prior, likeBait, likeNormal }: BayesInput): BayesTree {
  const baitWin = prior * likeBait;
  const baitLose = prior * (1 - likeBait);
  const normalWin = (1 - prior) * likeNormal;
  const normalLose = (1 - prior) * (1 - likeNormal);
  const pWin = baitWin + normalWin;
  const pLose = baitLose + normalLose;
  return {
    baitWin,
    baitLose,
    normalWin,
    normalLose,
    pWin,
    pLose,
    postIfWin: pWin > 0 ? baitWin / pWin : 0,
    postIfLose: pLose > 0 ? baitLose / pLose : 0,
  };
}

export function posterior(input: BayesInput, won: boolean): number {
  const t = bayesTree(input);
  return won ? t.postIfWin : t.postIfLose;
}
