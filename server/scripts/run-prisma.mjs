/**
 * Cross-platform Prisma & Seed runner that explicitly loads `server/.env`
 * (stripping any Windows UTF-8 BOM) so Prisma commands work reliably whether
 * executed from the project root (`npm run migrate`, `npm run seed`) or `server/`.
 *
 * Never prints secret values.
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverDir = path.resolve(__dirname, '..');
const envPath = path.join(serverDir, '.env');

if (fs.existsSync(envPath)) {
  const raw = fs.readFileSync(envPath, 'utf8').replace(/^\uFEFF/, '');
  const parsed = dotenv.parse(raw);
  for (const [key, value] of Object.entries(parsed)) {
    if (value !== undefined && value !== '') {
      process.env[key] = value;
    }
  }
}

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Usage: node scripts/run-prisma.mjs <prisma-args... | seed>');
  process.exit(1);
}

const isSeed = args[0] === 'seed';
const needsDbUrl = isSeed || !['--version', '-v', 'format'].includes(args[0]);

if (needsDbUrl && !process.env.DATABASE_URL) {
  if (!fs.existsSync(envPath)) {
    console.error(
      '[prisma-runner] Missing server/.env file. Copy server/.env.example to server/.env and configure DATABASE_URL.'
    );
  } else {
    console.error(
      '[prisma-runner] DATABASE_URL is not set in server/.env. Add DATABASE_URL="mysql://..." to server/.env.'
    );
  }
  process.exit(1);
}

const isWin = process.platform === 'win32';
const binDir = path.join(serverDir, 'node_modules', '.bin');

let command;
let commandArgs;

if (isSeed) {
  command = path.join(binDir, isWin ? 'tsx.cmd' : 'tsx');
  commandArgs = ['prisma/seed.ts'];
} else {
  command = path.join(binDir, isWin ? 'prisma.cmd' : 'prisma');
  commandArgs = args;
}

const result = spawnSync(command, commandArgs, {
  cwd: serverDir,
  env: process.env,
  stdio: 'inherit',
  shell: isWin,
});

process.exit(result.status ?? 1);
