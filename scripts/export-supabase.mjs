/**
 * Read-only Supabase export script.
 * Does NOT modify or delete any data in Supabase.
 *
 * Usage (from repository root):
 *   node scripts/export-supabase.mjs
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY)
 * from .env.local and writes a JSON snapshot to scripts/export/supabase-export.json.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

async function fetchTable(supabaseUrl, apiKey, table) {
  const pageSize = 1000;
  let offset = 0;
  const allRows = [];

  while (true) {
    const url = `${supabaseUrl.replace(/\/$/, '')}/rest/v1/${table}?select=*`;
    const res = await fetch(url, {
      headers: {
        apikey: apiKey,
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
        Range: `${offset}-${offset + pageSize - 1}`,
      },
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Failed to fetch ${table} (${res.status}): ${body}`);
    }

    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) break;
    allRows.push(...batch);
    if (batch.length < pageSize) break;
    offset += pageSize;
  }

  return allRows;
}

async function main() {
  const envLocal = loadEnvFile(path.join(rootDir, '.env.local'));
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || envLocal.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    envLocal.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    envLocal.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or Supabase key in environment / .env.local.');
    process.exit(1);
  }

  console.log('Connecting to Supabase (read-only)...');
  const exportData = {
    exportedAt: new Date().toISOString(),
    tables: {},
  };

  for (const table of ['blog_posts', 'subscribers', 'contact_messages']) {
    try {
      const rows = await fetchTable(supabaseUrl, supabaseKey, table);
      exportData.tables[table] = rows;
      console.log(`  - ${table}: ${rows.length} rows exported`);
    } catch (err) {
      console.warn(`  ! Warning exporting ${table}: ${err.message}`);
      exportData.tables[table] = [];
    }
  }

  const outDir = path.join(__dirname, 'export');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'supabase-export.json');
  fs.writeFileSync(outPath, JSON.stringify(exportData, null, 2), 'utf8');

  console.log(`\nExport complete: ${outPath}`);
  console.log('Supabase data was NOT modified. Verify the snapshot before running import-mysql.');
}

main().catch((err) => {
  console.error('Export failed:', err);
  process.exit(1);
});
