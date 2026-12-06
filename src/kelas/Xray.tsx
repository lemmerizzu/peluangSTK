// Kartu penjelasan setelah Bongkar, memakai data ASLI pemain ini.
// Urutan tiap kartu: (1) kalimat hasil, (2) rumus, (3) Artinya, (4) Di judol.
import type { ReactNode } from 'react';
import { CONFIG_BAIT, CONFIG_STANDARD, CONFIG_TIGHT, analyze } from '../lib/slot';
import type { MachineMode, PlayerState, RoomPublic } from './protocol';
import { num, pct, rp, texNum, texPct, texRp } from './format';
import { Tex } from './Tex';

// [KODE INTI] Angka eksak tiap mode dihitung dari isi gulungan, bukan dari hasil putaran.
const A: Record<MachineMode, ReturnType<typeof analyze>> = {
  std: analyze(CONFIG_STANDARD),
  bait: analyze(CONFIG_BAIT),
  tight: analyze(CONFIG_TIGHT),
};
const MODE_NAME: Record<MachineMode, string> = { std: 'standar', bait: 'pancing', tight: 'ketat' };

function Card({ title, formula, formulaLabel, meaning, judol }: { title: ReactNode; formula: string; formulaLabel: string; meaning: ReactNode; judol: ReactNode }) {
  return (
    <section className="k-xcard">
      <h3 className="k-xcard-title">{title}</h3>
      <Tex expr={formula} label={formulaLabel} />
      <p className="k-xcard-body">
        <b>Artinya.</b> {meaning}
      </p>
      <p className="k-xcard-body">
        <b>Di judol.</b> {judol}
      </p>
    </section>
  );
}

export function XrayCards({ player, room }: { player: PlayerState; room: RoomPublic }) {
  const x = player.xray;
  const s = room.secret;
  if (!x || !s) return null;

  const net = x.winTotal - x.betTotal;
  const rtpMine = x.betTotal > 0 ? x.winTotal / x.betTotal : 0;
  // RTP mesin yang paling lama dia mainkan: mode pancing → sisanya ketat.
  const mainMode: MachineMode = s.mode === 'bait' ? 'tight' : s.mode;
  const rtpMachine = A[mainMode].rtp;
  const houseFromMe = x.betTotal - x.winTotal;
  const avgBet = player.spins > 0 ? x.betTotal / player.spins : 2000;
  const typicalBet = Math.round(avgBet / 1000) * 1000 || 2000;

  const verdict =
    player.spins === 0
      ? 'Kamu belum memutar mesin, jadi saldomu utuh.'
      : player.winCount === 0
        ? 'Kamu belum pernah dapat lampu MENANG sama sekali.'
        : net < 0
        ? `Dari ${num(player.winCount)} lampu MENANG, cuma ${num(x.profitCount)} yang bikin kamu untung.`
        : `Kamu sedang untung ${rp(net)}. Di mode yang sama, makin lama main makin dekat ke RTP mesin.`;

  const nm = A[mainMode];
  const ratio = nm.pFreeSpins > 0 ? nm.pNearMiss / nm.pFreeSpins : 0;
  const ldwEx = x.ldwExample ?? { bet: typicalBet, win: Math.round(0.4 * typicalBet) };

  const turnover = player.turnoverRequired;
  const expTurnoverLoss = (1 - rtpMachine) * turnover;
  const rigOdds = s.riggedNickname ? (x.isRiggedWinner ? 1 / s.riggedOdds : 0) : 1 / s.jackpotOdds;
  const pAtLeastOnce = 1 - Math.pow(1 - 1 / s.jackpotOdds, Math.max(1, player.spins));

  return (
    <div className="k-xray-cards">
      <p className="k-verdict">{verdict}</p>

      {player.spins > 0 && (
        <Card
          title={
            net < 0
              ? `Kamu bertaruh ${rp(x.betTotal)} dan menerima ${rp(x.winTotal)} kembali: rugi ${rp(-net)}.`
              : `Kamu bertaruh ${rp(x.betTotal)} dan menerima ${rp(x.winTotal)} kembali.`
          }
          formulaLabel={`RTP kamu ${pct(rtpMine)}, RTP mesin ${pct(rtpMachine)}`}
          formula={`\\begin{aligned}\\text{RTP}_{\\text{kamu}} &= \\frac{${texRp(x.winTotal)}}{${texRp(x.betTotal)}} = ${texPct(rtpMine)}\\\\ \\text{RTP}_{\\text{mesin}} &= ${texPct(rtpMachine)}\\end{aligned}`}
          meaning={
            <>
              RTP adalah rata-rata uang yang kembali dari tiap Rp1 taruhan. Mesin mode {MODE_NAME[mainMode]} dirancang
              mengembalikan {pct(rtpMachine)}; sisanya jadi laba bandar. Hasilmu bisa di atas atau di bawah angka itu
              karena acak, tapi makin banyak putaran makin dekat ke RTP mesin (hukum bilangan besar). Bandar untung{' '}
              {rp(houseFromMe)} dari kamu.
            </>
          }
          judol={
            <>
              Tulisan &ldquo;RTP LIVE&rdquo; dan nama pemenang di atas mesin diisi angka acak. Keduanya tidak tersambung ke
              mesin sama sekali.
            </>
          }
        />
      )}

      {x.ldwCount > 0 && (
        <Card
          title={`${num(x.ldwCount)} dari ${num(player.winCount)} lampu MENANG sebenarnya rugi.`}
          formulaLabel={`Menang ${rp(ldwEx.win)} dikurangi taruhan ${rp(ldwEx.bet)} sama dengan ${rp(ldwEx.win - ldwEx.bet)}`}
          formula={`\\begin{aligned}\\text{menang} - \\text{taruhan} &= ${texRp(ldwEx.win)} - ${texRp(ldwEx.bet)}\\\\ &= ${texRp(ldwEx.win - ldwEx.bet)}\\end{aligned}`}
          meaning={
            <>
              Mesin memutar lampu dan tulisan MENANG yang sama untuk hadiah di bawah taruhan. Di putaran itu saldomu tetap
              turun. Peluang tiga Ceri berurutan di satu garis saja {pct(nm.lineProb.CHERRY[0], 2)}, dan hadiahnya cuma 0,4×
              taruhan.
            </>
          }
          judol={
            <>
              Ini disebut <i>loss disguised as win</i> (LDW). Otak mencatatnya seperti menang sungguhan, jadi kamu merasa
              sering menang padahal saldo turun (Dixon dkk., 2010).
            </>
          }
        />
      )}

      {player.spins > 0 && (
        <Card
          title={`Kamu melihat dua petir ${num(x.nearMissCount)} kali. Bonus tiga petir cuma ${num(x.bonusRoundCount)} kali.`}
          formulaLabel={`Peluang tepat dua petir ${pct(nm.pNearMiss)}, peluang minimal tiga petir ${pct(nm.pFreeSpins)}`}
          formula={`\\begin{aligned}P(\\text{tepat 2 petir}) &= ${texPct(nm.pNearMiss)}\\\\ P(\\ge 3\\ \\text{petir}) &= ${texPct(nm.pFreeSpins)}\\end{aligned}`}
          meaning={
            <>
              Petir sengaja dipasang dua di gulungan 1 sampai 3, tapi cuma satu di gulungan 4 dan 5. Akibatnya &ldquo;dua
              petir&rdquo; muncul sekitar {ratio.toFixed(1).replace('.', ',')} kali lebih sering daripada bonusnya.
            </>
          }
          judol={
            <>
              Nyaris dapat bonus (<i>near miss</i>) membuat orang merasa tinggal selangkah lagi dan terus memutar, padahal
              hasil tiap putaran saling bebas (Barton dkk., 2017).
            </>
          }
        />
      )}

      {x.baitSpinsUsed > 0 ? (
        <Card
          title={`${num(x.baitSpinsUsed)} putaran pertamamu memakai mesin pancing.${s.mode === 'bait' ? '' : ` Sekarang mesin di mode ${MODE_NAME[s.mode]}.`}`}
          formulaLabel={`RTP pancing ${pct(A.bait.rtp)} lalu ketat ${pct(A.tight.rtp)}`}
          formula={`\\begin{aligned}\\text{RTP}_{\\text{pancing}} &= ${texPct(A.bait.rtp)}\\\\ \\text{RTP}_{\\text{ketat}} &= ${texPct(A.tight.rtp)}\\\\ E[\\text{rugi}] &= (1 - ${texNum(A.tight.rtp)}) \\times ${texRp(typicalBet)}\\\\ &\\approx ${texRp((1 - A.tight.rtp) * typicalBet)}\\end{aligned}`}
          meaning={
            <>
              Akun baru diberi gulungan longgar di putaran awal supaya terasa &ldquo;gacor&rdquo;. Setelah itu mesin
              diketatkan diam-diam: tiap putaran {rp(typicalBet)} rata-rata mengambil {rp((1 - A.tight.rtp) * typicalBet)}{' '}
              darimu.
            </>
          }
          judol={<>Itulah cerita &ldquo;awal main menang terus&rdquo;. Kemenangan awal adalah umpan, bukan tanda kamu jago.</>}
        />
      ) : (
        <Card
          title={`Saat dibongkar, mesin berjalan di mode ${MODE_NAME[s.mode]}.`}
          formulaLabel={`RTP ${pct(A[s.mode].rtp)}`}
          formula={`\\begin{aligned}E[\\text{untung}] &= (${texNum(A[s.mode].rtp)} - 1) \\times ${texRp(typicalBet)}\\\\ &\\approx ${texRp((A[s.mode].rtp - 1) * typicalBet)}\\end{aligned}`}
          meaning={
            <>
              Tiap putaran {rp(typicalBet)} rata-rata {A[s.mode].rtp < 1 ? 'mengambil' : 'memberi'}{' '}
              {rp(Math.abs((1 - A[s.mode].rtp) * typicalBet))}. Bandar bisa mengganti mode kapan saja tanpa memberi tahu
              pemain.
            </>
          }
          judol={<>Pemain tidak pernah bisa melihat isi gulungan. Yang dia lihat cuma lampu dan animasi.</>}
        />
      )}

      {player.bonus > 0 && turnover > 0 && (
        <Card
          title={`Bonus ${rp(player.bonus)} baru bisa ditarik setelah taruhan ${rp(turnover)}.`}
          formulaLabel={`Rugi rata-rata selama turnover ${rp(expTurnoverLoss)}`}
          formula={`\\begin{aligned}\\text{turnover} &= ${room.turnoverMult} \\times ${texRp(player.startBalance + player.bonus)}\\\\ &= ${texRp(turnover)}\\\\ E[\\text{rugi}] &= (1 - ${texNum(rtpMachine)}) \\times ${texRp(turnover)}\\\\ &\\approx ${texRp(expTurnoverLoss)}\\end{aligned}`}
          meaning={
            <>
              Untuk menarik saldo kamu harus memutar sampai total taruhan {rp(turnover)}. Di jalan itu rata-rata kamu kehilangan{' '}
              {rp(expTurnoverLoss)}, {expTurnoverLoss > player.startBalance + player.bonus ? 'lebih besar dari seluruh saldo awalmu' : 'sebagian besar saldo awalmu'}.
              Kamu baru memenuhi {pct(Math.min(1, player.turnoverDone / turnover), 0)} syarat itu.
            </>
          }
          judol={<>&ldquo;Bonus 100%&rdquo; adalah umpan. Syarat turnover membuat bonus itu hampir mustahil ditarik.</>}
        />
      )}

      {player.debt > 0 && (
        <Card
          title={`Kamu isi saldo ${num(player.topupCount)} kali. Utangmu ${rp(player.debt)}.`}
          formulaLabel={`Uang keluar ${rp(player.startBalance + player.debt)}`}
          formula={`\\begin{aligned}\\text{uang keluar} &= ${texRp(player.startBalance)} + ${texRp(player.debt)}\\\\ &= ${texRp(player.startBalance + player.debt)}\\end{aligned}`}
          meaning={
            <>
              Tombol isi saldo muncul tepat saat saldomu habis, ketika kamu paling ingin &ldquo;balik modal&rdquo;. Tiap isi ulang
              tetap kena RTP yang sama, jadi rata-rata ikut habis.
            </>
          }
          judol={<>Pada 2024, 3,8 juta dari 8,8 juta pemain judol di Indonesia berutang.</>}
        />
      )}

      <Card
        title={
          s.riggedNickname
            ? x.isRiggedWinner
              ? 'Bandar mengatur jackpot supaya jatuh ke kamu.'
              : `Bandar mengatur jackpot hanya untuk ${s.riggedNickname}. Peluangmu nol.`
            : 'Bandar tidak mengatur pemenang jackpot di meja ini.'
        }
        formulaLabel={`Peluang jackpot per putaran untukmu ${rigOdds === 0 ? 'nol' : `1 per ${num(Math.round(1 / rigOdds))}`}`}
        formula={
          s.riggedNickname
            ? `\\begin{aligned}P(\\text{jackpot} \\mid \\text{kamu}) &= ${rigOdds === 0 ? '0' : `\\frac{1}{${s.riggedOdds}}`}\\\\ P_{\\text{tanpa diatur}} &= \\frac{1}{${num(s.jackpotOdds)}}\\end{aligned}`
            : `\\begin{aligned}P(\\ge 1\\ \\text{jackpot}) &= 1 - \\left(1 - \\frac{1}{${num(s.jackpotOdds)}}\\right)^{${player.spins}}\\\\ &= ${texPct(pAtLeastOnce)}\\end{aligned}`
        }
        meaning={
          <>
            Pot jackpot diisi {s.jackpotPct}% dari tiap taruhan semua pemain.{' '}
            {s.riggedNickname
              ? 'Siapa yang boleh menang ditentukan bandar lewat pengaturan rahasia, dan pemain tidak bisa melihatnya.'
              : 'Walau tidak diatur, peluangnya sangat kecil, jadi pot hampir selalu terus membesar sebagai iklan.'}
          </>
        }
        judol={<>Server judol dipegang bandar. Kamu tidak pernah bisa memeriksa apakah pemenangnya benar-benar acak.</>}
      />

      <p className="k-xnote">Ticker pemenang dan RTP LIVE diisi angka acak. Keduanya tidak tersambung ke mesin.</p>
    </div>
  );
}
