// Tanpa database: store palsu cukup untuk memeriksa bahwa snapshot bandar membawa URL join terbaru.
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import type { KelasStore } from './store';

function fakeStore() {
  const calls: string[] = [];
  const store = {
    onChange: () => {},
    hostSnapshot: async (roomId: string, joinUrl: string) => {
      calls.push(roomId);
      return { code: 'ABCD', joinUrl: `${joinUrl}?meja=ABCD` };
    },
  } as unknown as KelasStore;
  return { store, calls };
}

describe('Hub.flushAllHosts', () => {
  it('URL publik berubah lalu flush → layar bandar menerima snapshot dengan joinUrl baru', async () => {
    const { store } = fakeStore();
    let url: string | null = 'http://192.168.1.5:8787';
    const { hub } = createApp({ store, hostPin: '111111', roomId: 'meja-1', distDir: null, publicUrl: () => url });
    const got: { event: string; data: { joinUrl: string } }[] = [];
    const stop = hub.addHost('meja-1', { send: (event, data) => got.push({ event, data: data as { joinUrl: string } }) });
    await new Promise((r) => setTimeout(r, 0));
    expect(got.at(-1)?.data.joinUrl).toBe('http://192.168.1.5:8787/main?meja=ABCD');

    url = 'https://macbook.tail.ts.net';
    await hub.flushAllHosts();
    expect(got.at(-1)).toEqual({ event: 'snapshot', data: { code: 'ABCD', joinUrl: 'https://macbook.tail.ts.net/main?meja=ABCD' } });

    stop();
    hub.close();
  });

  it('hanya meja yang punya layar bandar yang di-flush, termasuk meja baru', async () => {
    const { store, calls } = fakeStore();
    const { hub } = createApp({ store, hostPin: '111111', roomId: 'lama', distDir: null, publicUrl: () => null });
    hub.addPlayer('lama', { send: () => {} });
    const stop = hub.addHost('baru', { send: () => {} });
    await new Promise((r) => setTimeout(r, 0));
    calls.length = 0;
    await hub.flushAllHosts();
    expect(calls).toEqual(['baru']);
    stop();
    hub.close();
  });
});
