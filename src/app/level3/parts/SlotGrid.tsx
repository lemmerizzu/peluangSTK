// Grid 5×3 mesin slot. grid[reel][row]. Sel menang diberi cincin emas, petir diberi cincin
// oranye saat X-ray. Overlay MENANG ditaruh oleh pemanggil lewat children.
import type { ReactNode } from 'react';
import { REELS, ROWS, SYM_NAME, type Sym } from '../../../lib/slot';
import { SymbolIcon } from './SymbolIcon';

interface Props {
  grid: Sym[][];
  wins: Set<string>;
  xray: boolean;
  /** gulungan yang masih berputar (animasi) */
  spinningReels?: boolean[];
  big?: boolean;
  children?: ReactNode;
}

export function SlotGrid({ grid, wins, xray, spinningReels, big, children }: Props) {
  const label = [0, 1, 2]
    .map((row) => `Baris ${row + 1}: ${grid.map((reel) => SYM_NAME[reel[row]]).join(', ')}`)
    .join('. ');
  const anySpin = spinningReels?.some(Boolean);
  const cells: ReactNode[] = [];
  for (let row = 0; row < ROWS; row++) {
    for (let reel = 0; reel < REELS; reel++) {
      const sym = grid[reel][row];
      const spinning = spinningReels?.[reel];
      let ring = '';
      if (!spinning && xray && sym === 'BOLT') ring = ' l3-cell--xray';
      else if (!spinning && !xray && wins.has(`${reel}-${row}`)) ring = ' l3-cell--win';
      cells.push(
        <div key={`${reel}-${row}`} className={`l3-cell${ring}${spinning ? ' l3-cell--spin' : ''}`}>
          <SymbolIcon sym={sym} className="l3-cell__icon" />
        </div>,
      );
    }
  }
  return (
    <div className={`l3-machine${big ? ' l3-machine--big' : ''}`}>
      <div className={`l3-grid${xray ? ' mm-dark' : ''}`} role="img" aria-label={anySpin ? 'Gulungan sedang berputar' : label}>
        {cells}
      </div>
      {children}
    </div>
  );
}
