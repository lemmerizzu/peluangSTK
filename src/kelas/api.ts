// Klien HTTP + aliran live (SSE dengan cadangan polling 2 detik) untuk Mode Kelas.
import { useEffect, useRef, useState } from 'react';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, opts: { method?: string; body?: unknown; token?: string | null } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers['content-type'] = 'application/json';
  if (opts.token) headers.authorization = `Bearer ${opts.token}`;
  let res: Response;
  try {
    res = await fetch(path, {
      method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    throw new HttpError(0, 'Koneksi ke server putus. Cek internet, lalu coba lagi.');
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* bukan JSON */
  }
  if (!res.ok) {
    const msg = (data as { error?: string } | null)?.error ?? `Server menjawab ${res.status}.`;
    throw new HttpError(res.status, msg);
  }
  return data as T;
}

type Handlers = Record<string, (data: unknown) => void>;

/**
 * Berlangganan SSE di `url`. Kalau aliran putus, `poll` dipanggil tiap 2 detik sampai SSE
 * tersambung lagi (EventSource menyambung ulang sendiri). `url` null = tidak berlangganan.
 * Mengembalikan false selama aliran live terputus (untuk indikator "Koneksi terputus").
 */
export function useLiveStream(url: string | null, handlers: Handlers, poll: () => void): boolean {
  const hRef = useRef(handlers);
  const pRef = useRef(poll);
  hRef.current = handlers;
  pRef.current = poll;
  const [live, setLive] = useState(true);

  useEffect(() => {
    if (!url) return;
    let es: EventSource | null = null;
    let timer: number | null = null;
    let closed = false;
    // Jeda singkat sebelum indikator muncul, supaya sambung ulang yang cepat tidak berkedip.
    let lostTimer: number | null = null;
    const markLost = () => {
      if (lostTimer !== null || closed) return;
      lostTimer = window.setTimeout(() => setLive(false), 1500);
    };
    const markLive = () => {
      if (lostTimer !== null) window.clearTimeout(lostTimer);
      lostTimer = null;
      setLive(true);
    };

    const startPolling = () => {
      if (timer !== null || closed) return;
      pRef.current();
      timer = window.setInterval(() => pRef.current(), 2000);
    };
    const stopPolling = () => {
      if (timer !== null) window.clearInterval(timer);
      timer = null;
    };

    const connect = () => {
      if (closed) return;
      es = new EventSource(url, { withCredentials: true });
      es.onopen = () => {
        stopPolling();
        markLive();
      };
      es.onerror = () => {
        markLost();
        startPolling();
        if (es && es.readyState === EventSource.CLOSED) {
          es = null;
          window.setTimeout(connect, 3000);
        }
      };
      for (const name of Object.keys(hRef.current)) {
        es.addEventListener(name, (ev) => {
          let data: unknown = null;
          try {
            data = JSON.parse((ev as MessageEvent).data);
          } catch {
            /* abaikan */
          }
          hRef.current[name]?.(data);
        });
      }
    };
    connect();
    return () => {
      closed = true;
      stopPolling();
      if (lostTimer !== null) window.clearTimeout(lostTimer);
      es?.close();
    };
  }, [url]);
  return live;
}

export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

export const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
