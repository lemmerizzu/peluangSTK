// Harness dev: memasang Level 3 tanpa App.tsx (dibuat builder lain). Tidak dipakai di build produksi.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import '@fontsource/poppins/800.css';
import '@fontsource/poppins/900.css';
import 'katex/dist/katex.min.css';
import '../../styles/tokens.css';
import Level3 from './index';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Level3 />
  </StrictMode>,
);
