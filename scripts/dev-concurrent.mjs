/**
 * Runs Express backend (server/) and React Vite frontend (client/) concurrently.
 * Spawns Node.js (process.execPath) directly against local tsx and vite CLI scripts,
 * completely avoiding Windows Node.js 22+ `spawn EINVAL` on .cmd batch files and
 * npm/nvm shim incompatibilities across PowerShell, cmd, macOS, and Linux.
 */
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const serverDir = path.join(rootDir, 'server');
const clientDir = path.join(rootDir, 'client');
const isWin = process.platform === 'win32';

const server = spawn(
  process.execPath,
  [path.join(serverDir, 'node_modules', 'tsx', 'dist', 'cli.mjs'), 'watch', 'src/index.ts'],
  { cwd: serverDir, stdio: 'inherit' }
);

const client = spawn(
  process.execPath,
  [path.join(clientDir, 'node_modules', 'vite', 'bin', 'vite.js')],
  { cwd: clientDir, stdio: 'inherit' }
);

let shuttingDown = false;

function killTree(child) {
  if (!child || child.exitCode !== null || !child.pid) return;
  if (isWin) {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    child.kill('SIGTERM');
  }
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  killTree(server);
  killTree(client);
  process.exit(exitCode);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

for (const [name, proc] of [
  ['server', server],
  ['client', client],
]) {
  proc.on('error', (err) => {
    console.error(`[dev] Failed to start ${name}:`, err.message);
    shutdown(1);
  });

  proc.on('exit', (code, signal) => {
    if (shuttingDown) return;
    console.log(
      `[dev] ${name} exited (${signal ? `signal ${signal}` : `code ${code ?? 0}`}). Stopping remaining process...`
    );
    shutdown(code ?? 0);
  });
}
