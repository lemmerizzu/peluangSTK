// npm run kelas:dev → server Mode Kelas (watch, port 8787) + Vite dev server yang mem-proxy /api.
// Port Vite bisa diganti: VITE_PORT=5176 npm run kelas:dev
import { spawn, type ChildProcess } from 'node:child_process';

const vitePort = process.env.VITE_PORT ?? '5173';
const kids: ChildProcess[] = [];

function run(cmd: string, args: string[], env: NodeJS.ProcessEnv = {}): ChildProcess {
  const p = spawn(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } });
  p.on('exit', (code) => {
    console.log(`[kelas:dev] ${args.join(' ')} berhenti (${code ?? 'sinyal'})`);
    stop(code ?? 0);
  });
  kids.push(p);
  return p;
}

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const k of kids) if (k.exitCode === null) k.kill('SIGTERM');
  setTimeout(() => process.exit(code), 1500).unref();
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

run(process.execPath, ['--env-file-if-exists=.env.local', '--watch', '--import', 'tsx', 'server/index.ts', '--dev'], {
  VITE_PORT: vitePort,
});
run(process.execPath, ['node_modules/vite/bin/vite.js', '--port', vitePort, '--strictPort']);
