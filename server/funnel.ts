// Baca keluaran `tailscale funnel status --json` (fungsi murni, tanpa proses/IO).
//
// Dua bentuk yang muncul di lapangan:
// - background (`tailscale funnel --bg 8787`): {TCP, Web, AllowFunnel} di tingkat atas;
// - foreground (`tailscale funnel 8787`, dipakai scripts/funnel.sh):
//   {Foreground: {"<id-sesi>": {TCP, Web, AllowFunnel}}}.

interface ServeConfig {
  Web?: Record<string, { Handlers?: Record<string, { Proxy?: string } | null> } | null>;
  AllowFunnel?: Record<string, boolean>;
}

type FunnelStatus = ServeConfig & { Foreground?: Record<string, ServeConfig | null> };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Proxy menunjuk ke server ini sendiri? (127.0.0.1/localhost di port yang sama, path kosong atau "/").
 * [::1] tidak dihitung: server hanya listen di 0.0.0.0 (IPv4).
 */
function proxiesToPort(proxy: unknown, port: number): boolean {
  if (typeof proxy !== 'string' || !proxy.trim()) return false;
  const raw = proxy.trim();
  // `tailscale funnel 8787` menulis "http://127.0.0.1:8787"; bentuk lain bisa tanpa skema.
  if (/^\d+$/.test(raw)) return Number(raw) === port;
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `http://${raw}`);
  } catch {
    return false;
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
  const host = u.hostname.toLowerCase();
  if (host !== '127.0.0.1' && host !== 'localhost') return false;
  // Proxy ke sub-path (mis. http://127.0.0.1:8787/x) membuat /main dan /api salah alamat.
  if (u.pathname !== '/' && u.pathname !== '') return false;
  const p = u.port ? Number(u.port) : u.protocol === 'https:' ? 443 : 80;
  return p === port;
}

function urlFromConfig(cfg: unknown, port: number): string | null {
  if (!isObj(cfg)) return null;
  const { Web, AllowFunnel } = cfg as ServeConfig;
  if (!isObj(Web) || !isObj(AllowFunnel)) return null;
  for (const [hostPort, allowed] of Object.entries(AllowFunnel)) {
    if (allowed !== true) continue;
    const site = Web[hostPort];
    if (!isObj(site) || !isObj(site.Handlers)) continue;
    // Klien memakai /main dan /api dari akar, jadi hanya handler "/" yang dihitung.
    const root = site.Handlers['/'];
    if (!isObj(root) || !proxiesToPort(root.Proxy, port)) continue;
    const m = /^([^:/\s]+)(?::(\d+))?$/.exec(hostPort);
    if (!m) continue;
    const [, name, hp] = m;
    return hp && hp !== '443' ? `https://${name}:${hp}` : `https://${name}`;
  }
  return null;
}

/**
 * URL publik Funnel (https://nama-mesin.tailnet.ts.net) yang meneruskan ke server di `port`, atau null.
 * Hanya host dengan Funnel diizinkan DAN handler "/" yang mem-proxy ke 127.0.0.1/localhost:`port`.
 */
export function parseFunnelStatus(json: string, port: number): string | null {
  let j: unknown;
  try {
    j = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isObj(j)) return null;
  const top = urlFromConfig(j, port);
  if (top) return top;
  const fg = (j as FunnelStatus).Foreground;
  if (!isObj(fg)) return null;
  for (const cfg of Object.values(fg)) {
    const u = urlFromConfig(cfg, port);
    if (u) return u;
  }
  return null;
}

/** Berapa kali berturut-turut deteksi harus gagal sebelum URL Funnel dianggap mati. */
export const FUNNEL_MISS_LIMIT = 2;

/**
 * Peredam kedip: URL Funnel terakhir dipertahankan sampai deteksi gagal/null
 * `FUNNEL_MISS_LIMIT` kali berturut-turut (satu `tailscale funnel status` yang lambat
 * tidak boleh membuat QR di proyektor bolak-balik ke URL LAN).
 */
export class FunnelWatch {
  private misses = 0;

  constructor(public url: string | null = null) {}

  /** Masukkan hasil deteksi terbaru; kembalikan URL efektif yang baru. */
  next(detected: string | null): string | null {
    if (detected) {
      this.misses = 0;
      this.url = detected;
    } else if (this.url) {
      this.misses += 1;
      if (this.misses >= FUNNEL_MISS_LIMIT) {
        this.url = null;
        this.misses = 0;
      }
    }
    return this.url;
  }
}
