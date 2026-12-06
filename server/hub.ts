// Siaran live lewat Server-Sent Events. HP pemain berlangganan event meja (publik, tanpa token);
// layar bandar berlangganan snapshot lengkap. Snapshot bandar dikirim paling sering tiap 400 ms
// supaya 40 pemain yang memutar bersamaan tidak membanjiri proyektor.
import type { TickerEvent } from '../src/kelas/protocol';
import { fakeTicker } from './game';
import type { ChangeKind, KelasStore } from './store';

export interface SseClient {
  send(event: string, data: unknown): void;
}

interface RoomChannel {
  players: Set<SseClient>;
  hosts: Set<SseClient>;
  hostTimer: NodeJS.Timeout | null;
  publicTimer: NodeJS.Timeout | null;
  ticker: TickerEvent;
  tickerTimer: NodeJS.Timeout | null;
}

const HOST_THROTTLE_MS = 400;
const PUBLIC_THROTTLE_MS = 1000;
const TICKER_MS = 3500;

export class Hub {
  private rooms = new Map<string, RoomChannel>();

  constructor(
    private store: KelasStore,
    private joinUrl: () => string,
  ) {
    store.onChange((roomId, kind, detail) => this.changed(roomId, kind, detail));
  }

  private channel(roomId: string): RoomChannel {
    let ch = this.rooms.get(roomId);
    if (!ch) {
      ch = { players: new Set(), hosts: new Set(), hostTimer: null, publicTimer: null, ticker: fakeTicker(), tickerTimer: null };
      this.rooms.set(roomId, ch);
    }
    return ch;
  }

  /** RTP LIVE palsu terakhir yang dilihat HP di meja ini. */
  fakeRtp(roomId: string): number {
    return this.channel(roomId).ticker.rtpLive;
  }
  ticker(roomId: string): TickerEvent {
    return this.channel(roomId).ticker;
  }

  addPlayer(roomId: string, c: SseClient): () => void {
    const ch = this.channel(roomId);
    ch.players.add(c);
    this.ensureTicker(roomId, ch);
    c.send('ticker', ch.ticker);
    return () => {
      ch.players.delete(c);
      this.maybeStopTicker(ch);
    };
  }

  addHost(roomId: string, c: SseClient): () => void {
    const ch = this.channel(roomId);
    ch.hosts.add(c);
    this.ensureTicker(roomId, ch);
    void this.flushHost(roomId, [c]);
    return () => {
      ch.hosts.delete(c);
      this.maybeStopTicker(ch);
    };
  }

  private ensureTicker(roomId: string, ch: RoomChannel): void {
    if (ch.tickerTimer) return;
    ch.tickerTimer = setInterval(() => {
      ch.ticker = fakeTicker();
      for (const c of ch.players) c.send('ticker', ch.ticker);
    }, TICKER_MS);
    ch.tickerTimer.unref();
    void roomId;
  }

  private maybeStopTicker(ch: RoomChannel): void {
    if (ch.players.size === 0 && ch.hosts.size === 0 && ch.tickerTimer) {
      clearInterval(ch.tickerTimer);
      ch.tickerTimer = null;
    }
  }

  private changed(roomId: string, kind: ChangeKind, detail?: { playerId?: string }): void {
    const ch = this.rooms.get(roomId);
    if (!ch) return;
    if (kind === 'reset') {
      for (const c of [...ch.players, ...ch.hosts]) c.send('reset', {});
      return;
    }
    // Pemain yang dikeluarkan: HP-nya mengenali id-nya sendiri lalu kembali ke layar masuk.
    if (kind === 'kicked' && detail?.playerId) for (const c of ch.players) c.send('kicked', { playerId: detail.playerId });
    this.scheduleHost(roomId, ch);
    // HP cukup tahu soal bongkar/aturan/pot; perubahan aturan dan bongkar dikirim segera.
    if (kind === 'reveal' || kind === 'rules') void this.flushPublic(roomId);
    else this.schedulePublic(roomId, ch);
  }

  private scheduleHost(roomId: string, ch: RoomChannel): void {
    if (ch.hostTimer || ch.hosts.size === 0) return;
    ch.hostTimer = setTimeout(() => {
      ch.hostTimer = null;
      void this.flushHost(roomId);
    }, HOST_THROTTLE_MS);
  }

  private schedulePublic(roomId: string, ch: RoomChannel): void {
    if (ch.publicTimer || ch.players.size === 0) return;
    ch.publicTimer = setTimeout(() => {
      ch.publicTimer = null;
      void this.flushPublic(roomId);
    }, PUBLIC_THROTTLE_MS);
  }

  async flushHost(roomId: string, only?: SseClient[]): Promise<void> {
    const ch = this.channel(roomId);
    const targets = only ?? [...ch.hosts];
    if (targets.length === 0) return;
    try {
      const snap = await this.store.hostSnapshot(roomId, this.joinUrl(), ch.ticker.rtpLive);
      if (!snap) return;
      for (const c of targets) c.send('snapshot', snap);
    } catch (e) {
      console.error('[hub] snapshot bandar gagal:', (e as Error).message);
    }
  }

  async flushPublic(roomId: string): Promise<void> {
    const ch = this.channel(roomId);
    if (ch.players.size === 0) return;
    try {
      const room = await this.store.roomById(roomId);
      if (!room) return;
      const pub = await this.store.roomPublic(room);
      for (const c of ch.players) c.send('room', pub);
    } catch (e) {
      console.error('[hub] siaran meja gagal:', (e as Error).message);
    }
  }

  close(): void {
    for (const ch of this.rooms.values()) {
      if (ch.tickerTimer) clearInterval(ch.tickerTimer);
      if (ch.hostTimer) clearTimeout(ch.hostTimer);
      if (ch.publicTimer) clearTimeout(ch.publicTimer);
    }
    this.rooms.clear();
  }
}
