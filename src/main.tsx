import { StrictMode, Suspense, lazy, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';

import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import '@fontsource/poppins/800.css';
import '@fontsource/poppins/900.css';
import 'katex/dist/katex.min.css';
import './styles/tokens.css';

type Loader = () => Promise<{ default: ComponentType }>;

// Glob (bukan import langsung) supaya modul yang belum ada tidak menggagalkan build.
const kelasModules = import.meta.glob<{ default: ComponentType }>('./kelas/KelasApp.tsx');
const appModules = import.meta.glob<{ default: ComponentType }>('./app/App.tsx');

function Placeholder() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: 24,
        boxSizing: 'border-box',
        textAlign: 'center',
        color: 'var(--ink-2)',
        background: 'var(--paper)',
      }}
    >
      Bagian ini sedang dibangun.
    </div>
  );
}

function pickLoader(pathname: string): Loader | undefined {
  const isKelas = /^\/(main|bandar)(\/|$)/.test(pathname);
  const modules = isKelas ? kelasModules : appModules;
  return Object.values(modules)[0] as Loader | undefined;
}

const loader = pickLoader(window.location.pathname);
const Root: ComponentType = loader ? lazy(loader) : Placeholder;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={null}>
      <Root />
    </Suspense>
  </StrictMode>,
);
