// Navigasi tanpa router: App.tsx (builder B1) mendengarkan popstate, jadi setelah pushState
// kita kirim PopStateEvent supaya App ikut berpindah halaman.
import type { MouseEvent } from 'react';

export function go(path: string) {
  if (window.location.pathname === path) return;
  window.history.pushState(null, '', path);
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }));
  window.scrollTo(0, 0);
}

/** onClick untuk <a href>: biarkan klik tengah/ctrl/cmd membuka tab baru seperti biasa. */
export function linkTo(path: string) {
  return (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(path);
  };
}
