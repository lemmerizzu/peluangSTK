// Entry Mode Kelas: /main = layar pemain (HP), /bandar = layar bandar (proyektor). Dunia kasino.
import { useEffect } from 'react';
import HostApp from './HostApp';
import PlayerApp from './PlayerApp';
import './kelas.css';

export default function KelasApp() {
  const isHost = /^\/bandar(\/|$)/.test(window.location.pathname);

  useEffect(() => {
    const html = document.documentElement;
    html.dataset.world = 'casino';
    document.title = isHost ? 'Meja bandar · PeluangSTK' : 'Mode Kelas · PeluangSTK';
    return () => {
      delete html.dataset.world;
    };
  }, [isHost]);

  return <div data-world="casino" className="k-root">{isHost ? <HostApp /> : <PlayerApp />}</div>;
}
