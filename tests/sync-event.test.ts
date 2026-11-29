import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { R2Like } from '../scripts/lib/r2';
import { syncEvent } from '../scripts/sync-event';

const img = (width: number, height: number, format: 'jpeg' | 'png' = 'jpeg') =>
  sharp({ create: { width, height, channels: 3, background: '#22C68D' } })
    [format]()
    .toBuffer();

/** In-memory R2: Head reports stored size, Put stores the body. */
function fakeR2(initial: Map<string, number> = new Map()) {
  const store = new Map(initial);
  const puts: any[] = [];
  const client: R2Like = {
    async send(command: any) {
      const { Key, Body } = command.input;
      const name = command.constructor.name;
      if (name === 'HeadObjectCommand') {
        if (!store.has(Key)) throw Object.assign(new Error('nf'), { name: 'NotFound', $metadata: { httpStatusCode: 404 } });
        return { ContentLength: store.get(Key) };
      }
      puts.push(command.input);
      store.set(Key, Body.length);
      return {};
    },
  };
  return { client, puts, store };
}

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'sync-event-'));
  await writeFile(join(dir, 'b.jpg'), await img(800, 600));
  await writeFile(join(dir, 'a.JPG'), await img(600, 900));
  await writeFile(join(dir, 'notas.txt'), 'not an image');
});
afterEach(() => rm(dir, { recursive: true, force: true }));

const opts = (client: R2Like, extra = {}) => ({ dir, type: 'conf' as const, year: '2025', client, bucket: 'bkt', ...extra });

describe('syncEvent', () => {
  it('returns sorted entries with dimensions', async () => {
    const { client } = fakeR2();
    expect(await syncEvent(opts(client))).toEqual([
      { name: 'a.JPG', width: 600, height: 900 },
      { name: 'b.jpg', width: 800, height: 600 },
    ]);
  });

  it('uploads three variants per photo with the right headers', async () => {
    const { client, puts } = fakeR2();
    await syncEvent(opts(client));
    expect(puts).toHaveLength(6);
    expect(puts.find((p) => p.Key === 'conf/2025/original/a.JPG')).toMatchObject({
      ContentDisposition: 'attachment; filename="boyaconf-2025-a.JPG"',
      ContentType: 'image/jpeg',
    });
    expect(puts.find((p) => p.Key === 'conf/2025/medium/a.webp')).toMatchObject({ ContentType: 'image/webp' });
    expect(puts.find((p) => p.Key === 'conf/2025/thumb/b.webp')).toBeDefined();
  });

  it('is idempotent and counts skipped photos', async () => {
    const first = fakeR2();
    const entries = await syncEvent(opts(first.client));
    const second = fakeR2(first.store);
    const stats = { uploaded: 0, skipped: 0 };
    expect(await syncEvent(opts(second.client, { stats }))).toEqual(entries);
    expect(second.puts).toHaveLength(0);
    expect(stats).toEqual({ uploaded: 0, skipped: 2 });
  });

  it('counts a photo as uploaded when any variant was uploaded', async () => {
    const first = fakeR2();
    await syncEvent(opts(first.client));
    first.store.delete('conf/2025/thumb/a.webp');
    const stats = { uploaded: 0, skipped: 0 };
    await syncEvent(opts(fakeR2(first.store).client, { stats }));
    expect(stats).toEqual({ uploaded: 1, skipped: 1 });
  });

  it('throws before uploading when two files share a base name', async () => {
    await writeFile(join(dir, 'b.png'), await img(100, 100, 'png'));
    const { client, puts } = fakeR2();
    await expect(syncEvent(opts(client))).rejects.toThrow(/b\.jpg.*b\.png|b\.png.*b\.jpg/);
    expect(puts).toHaveLength(0);
  });

  it('strips quotes and line breaks from the Content-Disposition filename', async () => {
    await writeFile(join(dir, 'we"ird.jpg'), await img(100, 100));
    const { client, puts } = fakeR2();
    await syncEvent(opts(client));
    const put = puts.find((p) => p.Key === 'conf/2025/original/we"ird.jpg');
    expect(put.ContentDisposition).toBe('attachment; filename="boyaconf-2025-weird.jpg"');
  });

  it('adds an RFC 5987 filename* for non-ASCII names', async () => {
    await writeFile(join(dir, 'Peña.jpg'), await img(100, 100));
    const { client, puts } = fakeR2();
    await syncEvent(opts(client));
    const put = puts.find((p) => p.Key === 'conf/2025/original/Peña.jpg');
    expect(put.ContentDisposition).toBe(
      `attachment; filename="boyaconf-2025-Pe_a.jpg"; filename*=UTF-8''boyaconf-2025-Pe%C3%B1a.jpg`,
    );
  });

  it('skips dotfiles such as macOS AppleDouble files', async () => {
    await writeFile(join(dir, '._b.jpg'), 'garbage');
    const { client } = fakeR2();
    expect((await syncEvent(opts(client))).map((e) => e.name)).toEqual(['a.JPG', 'b.jpg']);
  });
});
