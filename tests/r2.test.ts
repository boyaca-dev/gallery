import { describe, expect, it } from 'vitest';
import { uploadIfMissing, type R2Like } from '../scripts/lib/r2';

const CACHE = 'public, max-age=31536000, immutable';

function fake(head: () => unknown) {
  const commands: any[] = [];
  const client: R2Like = {
    async send(command: any) {
      commands.push(command);
      if (command.constructor.name === 'HeadObjectCommand') {
        const r = head();
        if (r instanceof Error || (r && (r as any).$metadata && (r as any).name)) throw r;
        return r;
      }
      return {};
    },
  };
  return { client, commands };
}
const names = (c: any[]) => c.map((x) => x.constructor.name);
const body = Buffer.from('hello world');
const meta = { contentType: 'image/webp' };

describe('uploadIfMissing', () => {
  it('skips when size matches', async () => {
    const { client, commands } = fake(() => ({ ContentLength: body.length }));
    expect(await uploadIfMissing(client, 'b', 'k', body, meta)).toBe('skipped');
    expect(names(commands)).toEqual(['HeadObjectCommand']);
  });

  it('uploads on 404 with headers', async () => {
    const { client, commands } = fake(() => ({ name: 'NotFound', $metadata: { httpStatusCode: 404 } }));
    const r = await uploadIfMissing(client, 'b', 'k', body, {
      contentType: 'image/jpeg',
      contentDisposition: 'attachment; filename="x.jpg"',
    });
    expect(r).toBe('uploaded');
    const put = commands[1];
    expect(put.constructor.name).toBe('PutObjectCommand');
    expect(put.input).toMatchObject({
      Bucket: 'b',
      Key: 'k',
      Body: body,
      ContentType: 'image/jpeg',
      CacheControl: CACHE,
      ContentDisposition: 'attachment; filename="x.jpg"',
    });
  });

  it('omits ContentDisposition when not given', async () => {
    const { client, commands } = fake(() => ({ name: 'NotFound', $metadata: { httpStatusCode: 404 } }));
    await uploadIfMissing(client, 'b', 'k', body, meta);
    expect(commands[1].input).not.toHaveProperty('ContentDisposition');
  });

  it('re-uploads when size differs', async () => {
    const { client, commands } = fake(() => ({ ContentLength: 1 }));
    expect(await uploadIfMissing(client, 'b', 'k', body, meta)).toBe('uploaded');
    expect(names(commands)).toEqual(['HeadObjectCommand', 'PutObjectCommand']);
  });

  it('rethrows non-404 errors', async () => {
    const { client, commands } = fake(() => ({ name: 'Forbidden', $metadata: { httpStatusCode: 403 } }));
    await expect(uploadIfMissing(client, 'b', 'k', body, meta)).rejects.toMatchObject({
      $metadata: { httpStatusCode: 403 },
    });
    expect(names(commands)).toEqual(['HeadObjectCommand']);
  });
});
