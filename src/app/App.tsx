import { Suspense, lazy, useEffect, useRef, type ComponentType } from 'react';
import { installLinkInterception, useLocation } from './shell/router';
import { Level3Placeholder, Locked, NotFound } from './shell/Locked';
import { isUnlockedIn, useProgress } from './progress';
import Home from './home/Home';
import Ralat from './home/Ralat';
import Level1 from './level1';
import Level2 from './level2';
import './shell/shell.css';

// Level 3 dibuat builder lain; glob supaya build tetap hijau kalau modulnya belum ada.
const level3Modules = import.meta.glob<{ default: ComponentType }>('./level3/index.tsx');
const level3Loader = Object.values(level3Modules)[0];
const Level3: ComponentType | null = level3Loader ? lazy(level3Loader) : null;

function Loading() {
  return (
    <div className="sh-page">
      <div className="sh-center">
        <p>Memuat…</p>
      </div>
    </div>
  );
}

function normalize(pathname: string): string {
  const p = pathname.replace(/\/+$/, '');
  return p === '' ? '/' : p;
}

export default function App() {
  const loc = useLocation();
  const progress = useProgress();
  const path = normalize(loc.pathname);
  const lastPath = useRef(path);

  useEffect(() => installLinkInterception(), []);

  // Pindah halaman: gulir ke atas (atau ke anchor kalau ada #).
  useEffect(() => {
    if (lastPath.current === path && !loc.hash) return;
    lastPath.current = path;
    if (loc.hash) {
      const el = document.getElementById(decodeURIComponent(loc.hash.slice(1)));
      if (el) {
        el.scrollIntoView();
        return;
      }
    }
    window.scrollTo({ top: 0 });
  }, [path, loc.hash]);

  useEffect(() => {
    if (path === '/') document.title = 'PeluangSTK · Belajar peluang dari mesin judi online';
  }, [path]);

  switch (path) {
    case '/':
      return <Home />;
    case '/ralat':
      return <Ralat />;
    case '/level/1':
      return <Level1 />;
    case '/level/2':
      return isUnlockedIn(progress, 2) ? <Level2 /> : <Locked level={2} />;
    case '/level/3':
      if (!isUnlockedIn(progress, 3)) return <Locked level={3} />;
      if (!Level3) return <Level3Placeholder />;
      return (
        <Suspense fallback={<Loading />}>
          <Level3 />
        </Suspense>
      );
    default:
      return <NotFound />;
  }
}
