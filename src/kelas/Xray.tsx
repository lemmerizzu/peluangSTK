// Kartu penjelasan setelah Bongkar, memakai data ASLI pemain ini.
// Urutan tiap kartu: (1) kalimat hasil, (2) rumus, (3) Artinya, (4) Di judol.
// Aturan angka: tiap angka di rumus dibulatkan SEKALI, lalu hasil di rumus, judul, dan teks dihitung dari
// angka yang sudah dibulatkan itu. Jadi siapa pun yang menghitung ulang rumus di layar dapat angka yang sama.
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
const MODES: MachineMode[] = ['bait', 'std', 'tight'];

/** Bulatkan ke 3 angka desimal (= 1 desimal dalam persen), sama dengan yang tampil di rumus. */
const r3 = (x: number) => Math.round(x * 1000) / 1000;
/** RTP tiap mode sebagaimana tampil di layar */
const RTP: Record<MachineMode, number> = { std: r3(A.std.rtp), bait: r3(A.bait.rtp), tight: r3(A.tight.rtp) };
/** Rupiah bulat */
const rup = (x: number) => Math.round(x);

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

  const spins = player.spins;
  const net = x.winTotal - x.betTotal;
  const rtpMine = x.betTotal > 0 ? x.winTotal / x.betTotal : 0;
  const counts = x.modeCounts ?? { std: 0, bait: x.baitSpinsUsed, tight: Math.max(0, spins - x.baitSpinsUsed) };
  const played = MODES.filter((m) => counts[m] > 0);
  // [KODE INTI] RTP mesin yang benar-benar dia mainkan = rata-rata RTP tiap mode, dibobot jumlah putarannya.
  const rtpMachine = spins > 0 ? played.reduce((a, m) => a + counts[m] * RTP[m], 0) / spins : RTP[s.mode === 'bait' ? 'bait' : s.mode];
  const rtpMachineShown = r3(rtpMachine);
  // Mode setelah pancing (dipakai untuk "ke depannya"): pancing → ketat, selain itu mode itu sendiri.
  const after: MachineMode = s.mode === 'bait' ? 'tight' : s.mode;
  // Mode yang paling banyak dia mainkan (untuk peluang near miss).
  const mostMode: MachineMode = played.length ? played.reduce((a, m) => (counts[m] > counts[a] ? m : a), played[0]) : after;
  const houseFromMe = x.betTotal - x.winTotal;
  const avgBet = spins > 0 ? x.betTotal / spins : 2000;
  const typicalBet = Math.round(avgBet / 1000) * 1000 || 2000;

  const verdict =
    spins === 0
      ? 'Kamu belum memutar mesin, jadi saldomu utuh.'
      : player.winCount === 0
        ? 'Kamu belum pernah dapat lampu MENANG sama sekali.'
        : net < 0
          ? `Dari ${num(player.winCount)} lampu MENANG, cuma ${num(x.profitCount)} yang bikin kamu untung.`
          : net === 0
            ? 'Kamu impas: total kemenanganmu sama persis dengan total taruhanmu. Makin lama main, hasilmu makin dekat ke RTP mesin.'
            : `Kamu sedang untung ${rp(net)}. Makin lama main, hasilmu makin dekat ke RTP mesin.`;

  // ---- kartu 1: RTP ----
  const mixed = played.length > 1;
  const rtpMachineTex = mixed
    ? `\\text{RTP}_{\\text{mesin}} &= \\frac{${played.map((m) => `${num(counts[m])} \\times ${texNum(RTP[m])}`).join(' + ')}}{${num(spins)}}\\\\ &= ${texPct(rtpMachineShown)}`
    : `\\text{RTP}_{\\text{mesin}} &= ${texPct(rtpMachineShown)}`;
  const machineWords = mixed
    ? `Mesin yang kamu mainkan (${played.map((m) => `${num(counts[m])} putaran ${MODE_NAME[m]}`).join(', ')}) rata-rata mengembalikan ${pct(rtpMachineShown)}`
    : `Mesin mode ${MODE_NAME[played[0] ?? after]} dirancang mengembalikan ${pct(rtpMachineShown)}`;
  const machineTail =
    rtpMachineShown > 1
      ? ', lebih dari yang kamu pertaruhkan. Itu umpan supaya kamu betah, bukan kebaikan bandar.'
      : '; sisanya jadi laba bandar.';

  // ---- kartu near miss ----
  const nm = A[mostMode];
  const pNM = r3(nm.pNearMiss);
  const pFS = r3(nm.pFreeSpins);
  const ratio = pFS > 0 ? pNM / pFS : 0;
  const ldwEx = x.ldwExample;

  // ---- kartu pancing / mode ----
  const lossPerSpinAfter = rup((1 - RTP[after]) * typicalBet);
  const evMode = rup((RTP[s.mode] - 1) * typicalBet);

  // ---- kartu turnover ----
  const turnover = player.turnoverRequired;
  const funded0 = player.startBalance + player.bonus;
  // Pengali turnover dibekukan saat dia masuk (bandar bisa mengubah aturan untuk pemain berikutnya).
  const mult = funded0 > 0 ? turnover / funded0 : 0;
  const multShown = Number.isInteger(mult) ? String(mult) : texNum(mult, 1);
  const expTurnoverLoss = rup((1 - RTP[after]) * turnover);

  // ---- kartu jackpot ----
  const rigged = s.riggedNickname !== null;
  const myOdds = rigged ? (x.isRiggedWinner ? s.riggedOdds : 0) : s.jackpotOdds;
  const pOnce = 1 / s.jackpotOdds;
  const pAtLeastOnce = 1 - Math.pow(1 - pOnce, spins);
  const pDigits = pAtLeastOnce < 0.01 ? 2 : 1;
  const jackpotTitle = rigged
    ? x.isRiggedWinner
      ? `Bandar mengatur jackpot supaya jatuh ke kamu.${x.jackpotTotal > 0 ? ` Jackpot yang sudah kamu terima: ${rp(x.jackpotTotal)}.` : ''}`
      : `Bandar mengatur jackpot hanya untuk ${s.riggedNickname}. Peluangmu nol.${x.jackpotTotal > 0 ? ` Jackpot ${rp(x.jackpotTotal)} yang kamu dapat jatuh sebelum pengaturan itu dipasang.` : ''}`
    : x.jackpotTotal > 0
      ? `Kamu kena jackpot ${rp(x.jackpotTotal)}. Bandar tidak mengatur pemenang di meja ini.`
      : 'Bandar tidak mengatur pemenang jackpot di meja ini.';

  return (
    <div className="k-xray-cards">
      <p className="k-verdict">{verdict}</p>

      {spins > 0 && (
        <Card
          title={
            net < 0
              ? `Kamu bertaruh ${rp(x.betTotal)} dan menerima ${rp(x.winTotal)} kembali: rugi ${rp(-net)}.`
              : `Kamu bertaruh ${rp(x.betTotal)} dan menerima ${rp(x.winTotal)} kembali: ${net === 0 ? 'impas' : `untung ${rp(net)}`}.`
          }
          formulaLabel={`RTP kamu ${pct(rtpMine)}, RTP mesin ${pct(rtpMachineShown)}`}
          formula={`\\begin{aligned}\\text{RTP}_{\\text{kamu}} &= \\frac{${texRp(x.winTotal)}}{${texRp(x.betTotal)}} = ${texPct(rtpMine)}\\\\ ${rtpMachineTex}\\end{aligned}`}
          meaning={
            <>
              RTP adalah rata-rata uang yang kembali dari tiap Rp1 taruhan. {machineWords}
              {machineTail} Hasilmu
              bisa di atas atau di bawah angka itu karena acak, tapi makin banyak putaran makin dekat ke RTP mesin (hukum
              bilangan besar).{' '}
              {houseFromMe > 0
                ? `Bandar untung ${rp(houseFromMe)} dari kamu.`
                : houseFromMe === 0
                  ? 'Untuk sementara kamu dan bandar impas.'
                : `Saat ini kamu yang untung ${rp(-houseFromMe)} dari bandar. Kalau terus main, keunggulan itu pelan-pelan kembali ke bandar.`}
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

      {x.ldwCount > 0 && ldwEx && (
        <Card
          title={`${num(x.ldwCount)} dari ${num(player.winCount)} lampu MENANG sebenarnya rugi.`}
          formulaLabel={`Menang ${rp(ldwEx.win)} dikurangi taruhan ${rp(ldwEx.bet)} sama dengan ${rp(ldwEx.win - ldwEx.bet)}`}
          formula={`\\begin{aligned}\\text{menang} - \\text{taruhan} &= ${texRp(ldwEx.win)} - ${texRp(ldwEx.bet)}\\\\ &= ${texRp(ldwEx.win - ldwEx.bet)}\\end{aligned}`}
          meaning={
            <>
              Contoh di atas adalah lampu MENANG terkecilmu: layar berpesta, padahal saldomu turun {rp(ldwEx.bet - ldwEx.win)}.
              Mesin memutar lampu dan tulisan MENANG yang sama untuk hadiah di bawah taruhan. Peluang tiga Ceri berurutan di satu
              garis saja {pct(nm.lineProb.CHERRY[0], 2)}, dan hadiahnya cuma 0,4× taruhan.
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

      {spins > 0 && (
        <Card
          title={`Kamu melihat dua petir ${num(x.nearMissCount)} kali. Bonus tiga petir cuma ${num(x.bonusRoundCount)} kali.`}
          formulaLabel={`Peluang tepat dua petir ${pct(pNM)}, peluang minimal tiga petir ${pct(pFS)}, perbandingan ${ratio.toFixed(1).replace('.', ',')} kali`}
          formula={`\\begin{aligned}P(\\text{tepat 2 petir}) &= ${texPct(pNM)}\\\\ P(\\ge 3\\ \\text{petir}) &= ${texPct(pFS)}\\\\ \\frac{${texPct(pNM)}}{${texPct(pFS)}} &\\approx ${texNum(ratio, 1)}\\end{aligned}`}
          meaning={
            <>
              Peluang di atas untuk mesin mode {MODE_NAME[mostMode]}, mode yang paling banyak kamu mainkan. Petir sengaja
              dipasang dua di gulungan 1 sampai 3, tapi cuma satu di gulungan 4 dan 5. Akibatnya &ldquo;dua petir&rdquo;
              muncul sekitar {ratio.toFixed(1).replace('.', ',')} kali lebih sering daripada bonusnya.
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
          title={`${num(x.baitSpinsUsed)} putaran pertamamu memakai mesin pancing.${spins > x.baitSpinsUsed ? ` ${num(spins - x.baitSpinsUsed)} putaran sesudahnya memakai mesin yang lebih ketat.` : ''}`}
          formulaLabel={`RTP pancing ${pct(RTP.bait)}, RTP ${MODE_NAME[after]} ${pct(RTP[after])}, rugi rata-rata per putaran ${rp(lossPerSpinAfter)}`}
          formula={`\\begin{aligned}\\text{RTP}_{\\text{pancing}} &= ${texPct(RTP.bait)}\\\\ \\text{RTP}_{\\text{${MODE_NAME[after]}}} &= ${texPct(RTP[after])}\\\\ E[\\text{rugi}] &= (1 - ${texNum(RTP[after])}) \\times ${texRp(typicalBet)}\\\\ &= ${texRp(lossPerSpinAfter)}\\end{aligned}`}
          meaning={
            <>
              Akun baru diberi gulungan longgar di putaran awal supaya terasa &ldquo;gacor&rdquo;. Setelah itu mesin diketatkan
              diam-diam: tiap putaran {rp(typicalBet)} di mode {MODE_NAME[after]} rata-rata mengambil {rp(lossPerSpinAfter)}{' '}
              darimu.
            </>
          }
          judol={<>Itulah cerita &ldquo;awal main menang terus&rdquo;. Kemenangan awal adalah umpan, bukan tanda kamu jago.</>}
        />
      ) : (
        <Card
          title={`Saat dibongkar, mesin berjalan di mode ${MODE_NAME[s.mode]}.`}
          formulaLabel={`RTP ${pct(RTP[s.mode])}, rata-rata ${evMode < 0 ? 'rugi' : 'untung'} ${rp(Math.abs(evMode))} per putaran`}
          formula={`\\begin{aligned}E[\\text{untung}] &= (${texNum(RTP[s.mode])} - 1) \\times ${texRp(typicalBet)}\\\\ &= ${texRp(evMode)}\\end{aligned}`}
          meaning={
            <>
              Tiap putaran {rp(typicalBet)} rata-rata {evMode < 0 ? 'mengambil' : 'memberi'} {rp(Math.abs(evMode))}. Bandar bisa
              mengganti mode kapan saja tanpa memberi tahu pemain.
            </>
          }
          judol={<>Pemain tidak pernah bisa melihat isi gulungan. Yang dia lihat cuma lampu dan animasi.</>}
        />
      )}

      {player.bonus > 0 && turnover > 0 && (
        <Card
          title={`Bonus ${rp(player.bonus)} baru bisa ditarik setelah taruhan ${rp(turnover)}.`}
          formulaLabel={`Turnover ${rp(turnover)}, rugi rata-rata selama turnover ${rp(expTurnoverLoss)}`}
          formula={`\\begin{aligned}\\text{turnover} &= ${multShown} \\times ${texRp(funded0)}\\\\ &= ${texRp(turnover)}\\\\ E[\\text{rugi}] &= (1 - ${texNum(RTP[after])}) \\times ${texRp(turnover)}\\\\ &= ${texRp(expTurnoverLoss)}\\end{aligned}`}
          meaning={
            <>
              Untuk menarik saldo kamu harus memutar sampai total taruhan {rp(turnover)}. Di mesin {MODE_NAME[after]} rata-rata
              kamu kehilangan {rp(expTurnoverLoss)} di jalan itu,{' '}
              {expTurnoverLoss > funded0
                ? `lebih besar dari seluruh saldo awalmu (${rp(funded0)}).`
                : `atau ${pct(expTurnoverLoss / funded0, 0)} dari saldo awalmu (${rp(funded0)}).`}{' '}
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
        title={jackpotTitle}
        formulaLabel={`Peluang jackpot per putaran untukmu ${myOdds === 0 ? 'nol' : `1 per ${num(myOdds)}`}`}
        formula={
          rigged
            ? `\\begin{aligned}P(\\text{jackpot} \\mid \\text{kamu}) &= ${myOdds === 0 ? '0' : `\\frac{1}{${num(myOdds)}}`}\\\\ P_{\\text{tanpa diatur}} &= \\frac{1}{${num(s.jackpotOdds)}}\\end{aligned}`
            : spins > 0
              ? `\\begin{aligned}P(\\text{jackpot per putaran}) &= \\frac{1}{${num(s.jackpotOdds)}}\\\\ P(\\ge 1\\ \\text{jackpot dalam ${num(spins)} putaran}) &= 1 - \\left(1 - \\frac{1}{${num(s.jackpotOdds)}}\\right)^{${spins}}\\\\ &= ${texPct(pAtLeastOnce, pDigits)}\\end{aligned}`
              : `P(\\text{jackpot per putaran}) = \\frac{1}{${num(s.jackpotOdds)}}`
        }
        meaning={
          <>
            Pot jackpot diisi {s.jackpotPct}% dari tiap taruhan semua pemain.{' '}
            {rigged
              ? 'Siapa yang boleh menang ditentukan bandar lewat pengaturan rahasia, dan pemain tidak bisa melihatnya.'
              : spins > 0
                ? `Dengan ${num(spins)} putaran, peluangmu kena jackpot minimal sekali cuma ${pct(pAtLeastOnce, pDigits)}, jadi pot hampir selalu terus membesar sebagai iklan.`
                : 'Walau tidak diatur, peluangnya sangat kecil, jadi pot hampir selalu terus membesar sebagai iklan.'}
          </>
        }
        judol={<>Server judol dipegang bandar. Kamu tidak pernah bisa memeriksa apakah pemenangnya benar-benar acak.</>}
      />

      <p className="k-xnote">Ticker pemenang dan RTP LIVE diisi angka acak. Keduanya tidak tersambung ke mesin.</p>
    </div>
  );
}
