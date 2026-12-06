// Router mini tanpa library: History API (pushState + popstate).
// Semua <a href="/..."> internal di dalam App otomatis dicegat (installLinkInterception), jadi
// Level 3 (builder lain) cukup memakai <a href="/"> biasa.
import { useSyncExternalStore } from 'react';

export interface Loc {
  pathname: string;
  search: string;
  hash: string;
}

const EVENT = 'peluangstk:navigate';
let cachedHref = '';
let cachedLoc: Loc = { pathname: '/', search: '', hash: '' };

function snapshot(): Loc {
  const href = window.location.pathname + window.location.search + window.location.hash;
  if (href !== cachedHref) {
    cachedHref = href;
    cachedLoc = { pathname: window.location.pathname, search: window.location.search, hash: window.location.hash };
  }
  return cachedLoc;
}

function subscribe(fn: () => void): () => void {
  window.addEventListener('popstate', fn);
  window.addEventListener(EVENT, fn);
  return () => {
    window.removeEventListener('popstate', fn);
    window.removeEventListener(EVENT, fn);
  };
}

export function useLocation(): Loc {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** Path yang dilayani entri lain di main.tsx (Mode Kelas) atau server; butuh muat ulang penuh. */
export function isExternalAppPath(pathname: string): boolean {
  return /^\/(main|bandar|api)(\/|$)/.test(pathname);
}

export function navigate(to: string, opts: { replace?: boolean } = {}): void {
  const url = new URL(to, window.location.href);
  if (url.origin !== window.location.origin || isExternalAppPath(url.pathname)) {
    window.location.assign(url.href);
    return;
  }
  const next = url.pathname + url.search + url.hash;
  const current = window.location.pathname + window.location.search + window.location.hash;
  if (next === current) return;
  if (opts.replace) window.history.replaceState(null, '', next);
  else window.history.pushState(null, '', next);
  window.dispatchEvent(new Event(EVENT));
}

/** Ambil nilai query (?tab=...). */
export function getParam(loc: Loc, name: string): string | null {
  return new URLSearchParams(loc.search).get(name);
}

/** Ganti satu query param tanpa menambah riwayat (dipakai tab). */
export function setParam(name: string, value: string | null): void {
  const url = new URL(window.location.href);
  if (value === null) url.searchParams.delete(name);
  else url.searchParams.set(name, value);
  url.hash = '';
  navigate(url.pathname + url.search, { replace: true });
}

export function installLinkInterception(): () => void {
  function onClick(e: MouseEvent) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.('a');
    if (!a || !a.hasAttribute('href')) return;
    if (a.target && a.target !== '_self') return;
    if (a.hasAttribute('download') || a.getAttribute('rel')?.includes('external')) return;
    const url = new URL(a.href, window.location.href);
    if (url.origin !== window.location.origin || isExternalAppPath(url.pathname)) return;
    // Lompatan anchor di halaman yang sama: biarkan browser menggulir.
    if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return;
    e.preventDefault();
    navigate(url.pathname + url.search + url.hash);
  }
  document.addEventListener('click', onClick);
  return () => document.removeEventListener('click', onClick);
}
