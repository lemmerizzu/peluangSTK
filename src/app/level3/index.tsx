// Level 3 · Bongkar. Default export tanpa props, dimuat lazy oleh App.tsx untuk /level/3.
// HP: header + tab. Layar lebar (≥1024px): tata letak proyektor (Proyektor.dc.html).
import { useEffect, useMemo, useState } from 'react';
import { fmtNum, fmtRp } from '../../lib/math';
import { analyze, CONFIG_STANDARD } from '../../lib/slot';
import { bayesTree, type BayesInput } from './lib/bayes';
import { num, oddsList, pct, rpShort } from './lib/format';
import { useCrowdRunner, useEmpirical, useMedia, CROWD_DEFAULT } from './lib/hooks';
import { linkTo } from './nav';
import { Bandar } from './tabs/Bandar';
import { Bayes, BAYES_DEFAULT, bayesDirection } from './tabs/Bayes';
import { Kuis } from './tabs/Kuis';
import { Mesin } from './tabs/Mesin';
import { Parlay, PARLAY_DEFAULT, parlaySummary, type ParlayState } from './tabs/Parlay';
import { Pemain, RunButton } from './tabs/Pemain';
import { useSlotMachine } from './tabs/useSlotMachine';
import { BackIcon } from './ui/icons';
import { Tabs } from './ui/Tabs';
import './level3.css';

const TABS = [
  { id: 'mesin', label: 'Mesin', title: 'Mesin Petir Emas' },
  { id: 'pemain', label: '1.000 pemain', title: 'Kenapa bandar selalu menang' },
  { id: 'bayes', label: 'Bayes', title: 'Akun baru gacor?' },
  { id: 'parlay', label: 'Parlay', title: 'Mix parlay' },
  { id: 'bandar', label: 'Jadi bandar', title: 'Jadi bandar' },
  { id: 'kuis', label: 'Kuis', title: 'Kuis Level 3' },
] as const;
type TabId = (typeof TABS)[number]['id'];

function tabFromHash(): TabId {
  const h = window.location.hash.replace('#', '');
  return (TABS.find((t) => t.id === h)?.id ?? 'mesin') as TabId;
}

export default function Level3() {
  const wide = useMedia('(min-width: 1024px)');
  const [tab, setTab] = useState<TabId>(tabFromHash);
  const a = useMemo(() => analyze(CONFIG_STANDARD), []);
  const m = useSlotMachine();
  const crowd = useCrowdRunner();
  const crowdBandar = useCrowdRunner();
  const [bayes, setBayes] = useState<BayesInput>(BAYES_DEFAULT);
  const [parlay, setParlay] = useState<ParlayState>(PARLAY_DEFAULT);
  // Cek likelihood Bayes baru jalan saat tab Bayes pertama kali dibuka; hasilnya disimpan di sini.
  const emp = useEmpirical(tab === 'bayes');

  useEffect(() => {
    document.title = 'Level 3 · Bongkar · PeluangSTK';
  }, []);

  useEffect(() => {
    const url = `${window.location.pathname}${window.location.search}${tab === 'mesin' ? '' : `#${tab}`}`;
    window.history.replaceState(window.history.state, '', url);
  }, [tab]);

  const changeTab = (id: string) => {
    setTab(id as TabId);
    // auto-spin hanya jalan selama mesin terlihat
    if (id !== 'mesin' && m.auto > 0) m.toggleAuto();
  };
  const title = TABS.find((t) => t.id === tab)!.title;

  const tabs = <Tabs tabs={TABS.map(({ id, label }) => ({ id, label }))} active={tab} onChange={changeTab} label="Bagian Level 3" world="casino" idPrefix="l3" />;

  const panel = (id: TabId) => {
    switch (id) {
      case 'mesin':
        return <Mesin m={m} a={a} wide={wide} summary={wide ? <SummaryCards crowd={crowd} bayes={bayes} parlay={parlay} goTab={changeTab} /> : null} />;
      case 'pemain':
        return <Pemain crowd={crowd} a={a} wide={wide} />;
      case 'bayes':
        return <Bayes input={bayes} setInput={setBayes} emp={emp} wide={wide} />;
      case 'parlay':
        return <Parlay state={parlay} setState={setParlay} wide={wide} />;
      case 'bandar':
        return <Bandar crowd={crowdBandar} wide={wide} />;
      case 'kuis':
        return <Kuis wide={wide} />;
    }
  };

  // Semua panel tetap terpasang (disembunyikan dengan `hidden`) supaya hasil tiap tab tidak hilang saat pindah tab.
  const panels = TABS.map((t) => (
    <div key={t.id} role="tabpanel" id={`l3-panel-${t.id}`} aria-labelledby={`l3-${t.id}`} hidden={t.id !== tab} className="l3-tabpanel">
      {wide && t.id !== 'mesin' ? <h1 className="l3-h1-wide l3-h1-wide--tab">{t.title}</h1> : null}
      {panel(t.id)}
    </div>
  ));

  // HP dan layar lebar memakai SATU pohon induk yang sama (div > header + main > panels); yang
  // berbeda hanya class dan isi header. Dengan begitu melewati 1024px tidak me-remount panel,
  // jadi state lokal tiap tab (isi gulungan Bandar, hasil Parlay, sesi Bayes, jawaban Kuis) tetap utuh.
  return (
    <div className={wide ? 'l3 l3--wide' : 'l3'} data-world="casino">
      <header className={wide ? 'l3-topbar' : 'l3-head'}>
        {wide ? <WideTop /> : <PhoneTop title={title} balance={tab === 'mesin' ? m.balance : null} />}
        {tabs}
      </header>
      <main className={wide ? 'l3-wide-main' : 'l3-main'}>{panels}</main>
    </div>
  );
}

function WideTop() {
  return (
    <>
      <a href="/" className="l3-brand" onClick={linkTo('/')}>
        PeluangSTK
      </a>
      <nav aria-label="Level" className="l3-levels">
        <a href="/level/1" className="l3-level l3-level--1" onClick={linkTo('/level/1')}>
          1 Kenali
        </a>
        <a href="/level/2" className="l3-level l3-level--2" onClick={linkTo('/level/2')}>
          2 Hitung
        </a>
        <a href="/level/3" className="l3-level l3-level--3" aria-current="page" onClick={(e) => e.preventDefault()}>
          3 Bongkar
        </a>
      </nav>
    </>
  );
}

function PhoneTop({ title, balance }: { title: string; balance: number | null }) {
  return (
    <div className="l3-head__row">
      <a href="/" className="l3-iconbtn" aria-label="Kembali ke beranda" onClick={linkTo('/')}>
        <BackIcon />
      </a>
      <h1 className="l3-h1">{title}</h1>
      {balance !== null ? (
        <div className="l3-saldo">
          <p className="l3-saldo__k">Saldo</p>
          <p className="l3-saldo__v">{fmtRp(balance)}</p>
        </div>
      ) : null}
      <span role="img" aria-label="Level 3" className="l3-badge">
        3
      </span>
    </div>
  );
}

function SummaryCards({ crowd, bayes, parlay, goTab }: { crowd: ReturnType<typeof useCrowdRunner>; bayes: BayesInput; parlay: ParlayState; goTab: (id: string) => void }) {
  const s = crowd.result;
  const post = bayesTree(bayes).postIfWin;
  const dir = bayesDirection(bayes.likeBait, bayes.likeNormal);
  const ps = parlaySummary(parlay);
  const sameOdds = ps.odds.every((o) => o === ps.odds[0]);
  return (
    <>
      <div className="l3-summary">
        <div className="l3-panel l3-sum">
          <p className="l3-sum__k">
            {CROWD_DEFAULT.players.toLocaleString('id-ID')} pemain, modal {rpShort(CROWD_DEFAULT.capital)}
          </p>
          {s ? (
            <>
              <p className="l3-sum__v is-loss">{pct(s.bankrupt / s.players)} bangkrut</p>
              <p className="l3-sum__t">
                {s.bigWin > 0 ? `Cuma ${s.bigWin} orang untung besar. Merekalah yang muncul di FYP-mu.` : 'Tidak ada yang untung besar. Yang muncul di FYP-mu adalah segelintir pengecualian.'}
              </p>
              <button type="button" className="l3-link" onClick={() => goTab('pemain')}>
                Lihat histogramnya
              </button>
            </>
          ) : (
            <>
              <p className="l3-sum__t">Belum dijalankan. Simulasikan 1.000 pemain di mesin ini.</p>
              <RunButton crowd={crowd} label="Jalankan 1.000 pemain" onRun={() => crowd.run(CONFIG_STANDARD)} />
            </>
          )}
        </div>
        <div className="l3-panel l3-sum">
          <p className="l3-sum__k">P(situs memancing | menang di 30 putaran awal)</p>
          <p className="l3-sum__v is-gold">{num(post, 3)}</p>
          <p className="l3-sum__t">
            Prior: P(memancing) = {num(bayes.prior, 3)}. Dengan likelihood {num(bayes.likeBait, 3)} lawan {num(bayes.likeNormal, 3)}, menang di awal{' '}
            {dir > 0 ? 'justru menaikkan peluang kamu sedang dipancing.' : dir < 0 ? 'menurunkan peluang kamu sedang dipancing.' : 'tidak mengubah peluangnya sama sekali.'}
          </p>
          <button type="button" className="l3-link" onClick={() => goTab('bayes')}>
            Coba sendiri
          </button>
        </div>
        <div className="l3-panel l3-sum">
          <p className="l3-sum__k">
            Mix parlay {ps.k} tim, odds {sameOdds ? fmtNum(ps.odds[0], 2) : oddsList(ps.odds)}
          </p>
          <p className="l3-sum__v is-xray">{pct(ps.rtp)} balik</p>
          <p className="l3-sum__t">
            {sameOdds ? (
              <>
                (0,5 × {fmtNum(ps.odds[0], 2)})<sup>{ps.k}</sup> = {num(ps.rtp, 3)}.{' '}
              </>
            ) : null}
            {ps.rtp >= 1 ? (
              <span className="is-loss">{ps.rtp > 1 ? `Odds di atas harga adil: bandar yang rugi ${pct(ps.rtp - 1)} dari tiap rupiah taruhan.` : 'Odds pas di harga adil: bandar tidak untung.'}</span>
            ) : (
              'Potongan bandar ikut berlipat di tiap tim yang kamu tambah.'
            )}
          </p>
          <button type="button" className="l3-link" onClick={() => goTab('parlay')}>
            Racik tiketnya
          </button>
        </div>
      </div>
      <p className="l3-fine l3-summary__note">Angka simulasi dihitung ulang tiap kali kamu jalankan.</p>
    </>
  );
}
