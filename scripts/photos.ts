import 'dotenv/config';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createR2Client } from './lib/r2';
import { syncEvent, type SyncStats } from './sync-event';
import type { EventType } from '../src/lib/photos';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES: EventType[] = ['conf', 'meetup', 'express'];

function fail(msg: string): never {
  console.error(msg);
  process.exit(1);
}

async function main(): Promise<void> {
  const arg = process.argv[2] ?? '';
  const [type, year, ...rest] = arg.split('/');
  if (!TYPES.includes(type as EventType) || !/^\d{4}$/.test(year ?? '') || rest.length) {
    fail('Usage: pnpm photos <type>/<year>  (e.g. pnpm photos conf/2025)');
  }

  const env: Record<string, string> = {};
  for (const name of ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET']) {
    const value = process.env[name];
    if (!value) fail(`Missing environment variable ${name}`);
    env[name] = value;
  }

  const client = createR2Client({
    accountId: env.R2_ACCOUNT_ID,
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
  });
  const stats: SyncStats = { uploaded: 0, skipped: 0 };
  const entries = await syncEvent({
    dir: resolve(root, 'photos', type, year),
    type: type as EventType,
    year,
    client,
    bucket: env.R2_BUCKET,
    log: console.log,
    stats,
  });

  const out = resolve(root, 'src/data/photos', `${type}-${year}.json`);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(entries, null, 2) + '\n');
  console.log(`${entries.length} fotos: ${stats.uploaded} subidas, ${stats.skipped} ya estaban`);
}

main().catch((err) => fail(err instanceof Error ? err.message : String(err)));
