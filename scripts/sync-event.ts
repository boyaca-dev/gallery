import { readdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { downloadFilename, eventPath, variantKey, type EventType, type PhotoEntry } from '../src/lib/photos';
import { uploadIfMissing, type R2Like } from './lib/r2';
import { generateVariants } from './lib/variants';

export interface SyncStats {
  uploaded: number;
  skipped: number;
}

export interface SyncEventOptions {
  dir: string;
  type: EventType;
  year: string;
  client: R2Like;
  bucket: string;
  concurrency?: number;
  log?: (msg: string) => void;
  /** Filled in as photos are processed; a photo is skipped only if all 3 variants were. */
  stats?: SyncStats;
}

const CONTENT_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

const encodeRfc5987 = (v: string) =>
  encodeURIComponent(v).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** Content-Disposition value; adds an RFC 5987 `filename*` only when the name is not pure ASCII. */
export function contentDisposition(filename: string): string {
  const clean = filename.replace(/["\r\n]/g, '');
  const ascii = clean.replace(/[^\x20-\x7e]/g, '_');
  if (ascii === clean) return `attachment; filename="${ascii}"`;
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeRfc5987(clean)}`;
}

function baseName(name: string): string {
  return name.slice(0, name.length - extname(name).length);
}

function assertNoCollisions(files: string[]): void {
  const seen = new Map<string, string>();
  for (const file of files) {
    const base = baseName(file);
    const other = seen.get(base);
    if (other) {
      throw new Error(`Files "${other}" and "${file}" share the base name "${base}" and would collide`);
    }
    seen.set(base, file);
  }
}

export async function syncEvent(opts: SyncEventOptions): Promise<PhotoEntry[]> {
  const { dir, type, year, client, bucket, concurrency = 4, log = () => {}, stats } = opts;
  const files = (await readdir(dir))
    .filter((f) => !f.startsWith('.') && extname(f).toLowerCase() in CONTENT_TYPES)
    .sort();
  assertNoCollisions(files);

  const path = eventPath(type, year);
  const entries: PhotoEntry[] = new Array(files.length);
  let next = 0;
  let done = 0;

  async function processOne(index: number): Promise<void> {
    const name = files[index];
    const original = await readFile(join(dir, name));
    const { width, height, medium, thumb } = await generateVariants(original);
    const results = await Promise.all([
      uploadIfMissing(client, bucket, variantKey(path, 'original', name), original, {
        contentType: CONTENT_TYPES[extname(name).toLowerCase()],
        contentDisposition: contentDisposition(downloadFilename(type, year, name)),
      }),
      uploadIfMissing(client, bucket, variantKey(path, 'medium', name), medium, {
        contentType: 'image/webp',
      }),
      uploadIfMissing(client, bucket, variantKey(path, 'thumb', name), thumb, {
        contentType: 'image/webp',
      }),
    ]);
    if (stats) {
      if (results.every((r) => r === 'skipped')) stats.skipped++;
      else stats.uploaded++;
    }
    entries[index] = { name, width, height };
    log(`[${++done}/${files.length}] ${name}`);
  }

  async function worker(): Promise<void> {
    while (next < files.length) await processOne(next++);
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, files.length) }, worker));
  return entries;
}
