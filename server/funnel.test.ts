import { describe, expect, it } from 'vitest';
import { FunnelWatch, parseFunnelStatus } from './funnel';

const HOST = 'macbook-pro-mac.tail326c52.ts.net';

const site = (proxy: string, path = '/') => ({ Handlers: { [path]: { Proxy: proxy } } });

// Keluaran asli `tailscale funnel 8787` (mode foreground, dipakai scripts/funnel.sh).
const FOREGROUND = JSON.stringify({
  Foreground: {
    ec0d7fd8bff622a3: {
      TCP: { '443': { HTTPS: true } },
      Web: { [`${HOST}:443`]: site('http://127.0.0.1:8787') },
      AllowFunnel: { [`${HOST}:443`]: true },
    },
  },
});

describe('parseFunnelStatus', () => {
  it('mode foreground: host diambil dari Foreground.<sesi>', () => {
    expect(parseFunnelStatus(FOREGROUND, 8787)).toBe(`https://${HOST}`);
  });

  it('mode background (--bg): bentuk tingkat atas', () => {
    const bg = JSON.stringify({
      TCP: { '443': { HTTPS: true } },
      Web: { [`${HOST}:443`]: site('http://127.0.0.1:8787') },
      AllowFunnel: { [`${HOST}:443`]: true },
    });
    expect(parseFunnelStatus(bg, 8787)).toBe(`https://${HOST}`);
  });

  it('port selain 443 tetap ditulis', () => {
    const j = JSON.stringify({
      Web: { [`${HOST}:8443`]: site('http://localhost:8787') },
      AllowFunnel: { [`${HOST}:8443`]: true },
    });
    expect(parseFunnelStatus(j, 8787)).toBe(`https://${HOST}:8443`);
  });

  it('Funnel tidak diizinkan → null (serve saja, hanya tailnet)', () => {
    const j = JSON.stringify({
      Foreground: {
        a: { Web: { [`${HOST}:443`]: site('http://127.0.0.1:8787') }, AllowFunnel: { [`${HOST}:443`]: false } },
      },
    });
    expect(parseFunnelStatus(j, 8787)).toBeNull();
    const noAllow = JSON.stringify({ Web: { [`${HOST}:443`]: site('http://127.0.0.1:8787') } });
    expect(parseFunnelStatus(noAllow, 8787)).toBeNull();
  });

  it('proxy ke port lain → null', () => {
    expect(parseFunnelStatus(FOREGROUND, 9000)).toBeNull();
  });

  it('proxy ke mesin lain atau bukan di "/" → null', () => {
    const remote = JSON.stringify({
      Web: { [`${HOST}:443`]: site('http://10.0.0.5:8787') },
      AllowFunnel: { [`${HOST}:443`]: true },
    });
    expect(parseFunnelStatus(remote, 8787)).toBeNull();
    const sub = JSON.stringify({
      Web: { [`${HOST}:443`]: site('http://127.0.0.1:8787', '/kelas') },
      AllowFunnel: { [`${HOST}:443`]: true },
    });
    expect(parseFunnelStatus(sub, 8787)).toBeNull();
  });

  it('memilih sesi foreground yang cocok di antara beberapa', () => {
    const j = JSON.stringify({
      Foreground: {
        lain: { Web: { 'x.ts.net:443': site('http://127.0.0.1:3000') }, AllowFunnel: { 'x.ts.net:443': true } },
        kita: { Web: { [`${HOST}:443`]: site('http://127.0.0.1:8787') }, AllowFunnel: { [`${HOST}:443`]: true } },
      },
    });
    expect(parseFunnelStatus(j, 8787)).toBe(`https://${HOST}`);
  });

  it('JSON kosong atau rusak → null', () => {
    expect(parseFunnelStatus('', 8787)).toBeNull();
    expect(parseFunnelStatus('{}', 8787)).toBeNull();
    expect(parseFunnelStatus('null', 8787)).toBeNull();
    expect(parseFunnelStatus('[]', 8787)).toBeNull();
    expect(parseFunnelStatus('{"Foreground":{"a":null}}', 8787)).toBeNull();
    expect(parseFunnelStatus('{not json', 8787)).toBeNull();
  });
});

describe('parseFunnelStatus: bentuk Proxy dan port', () => {
  const at = (proxy: string, hostPort = `${HOST}:443`) =>
    JSON.stringify({ Foreground: { s: { Web: { [hostPort]: site(proxy) }, AllowFunnel: { [hostPort]: true } } } });

  it.each([
    ['port saja "8787"', at('8787'), `https://${HOST}`],
    ['tanpa skema localhost:8787', at('localhost:8787'), `https://${HOST}`],
    ['tanpa skema 127.0.0.1:8787', at('127.0.0.1:8787'), `https://${HOST}`],
    ['path "/" diterima', at('http://127.0.0.1:8787/'), `https://${HOST}`],
    ['Funnel di port 10000', at('http://127.0.0.1:8787', `${HOST}:10000`), `https://${HOST}:10000`],
    ['https+insecure:// ditolak (server ini HTTP biasa)', at('https+insecure://localhost:8787'), null],
    ['[::1] ditolak (server hanya IPv4)', at('http://[::1]:8787'), null],
    ['path /x ditolak', at('http://127.0.0.1:8787/x'), null],
    ['port saja yang lain "9000"', at('9000'), null],
  ])('%s', (_label, json, want) => {
    expect(parseFunnelStatus(json, 8787)).toBe(want);
  });
});

describe('FunnelWatch: tahan URL sampai 2 kali gagal berturut-turut', () => {
  const A = `https://${HOST}`;

  it('satu kali null tidak mengubah URL, dua kali berturut-turut baru kembali ke null', () => {
    const w = new FunnelWatch();
    expect(w.next(null)).toBeNull();
    expect(w.next(A)).toBe(A);
    expect(w.next(null)).toBe(A);
    expect(w.next(A)).toBe(A); // hitungan gagal direset
    expect(w.next(null)).toBe(A);
    expect(w.next(null)).toBeNull();
    expect(w.next(null)).toBeNull();
  });

  it('URL baru langsung dipakai', () => {
    const w = new FunnelWatch(A);
    expect(w.next('https://lain.ts.net')).toBe('https://lain.ts.net');
  });
});
