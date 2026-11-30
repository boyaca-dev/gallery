import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { generateVariants } from '../scripts/lib/variants';

const make = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: '#22C68D' } })
    .jpeg()
    .toBuffer();

describe('generateVariants', () => {
  it('resizes a 4000x3000 image to medium and thumb webp', async () => {
    const out = await generateVariants(await make(4000, 3000));
    expect(out.width).toBe(4000);
    expect(out.height).toBe(3000);
    const m = await sharp(out.medium).metadata();
    const t = await sharp(out.thumb).metadata();
    expect([m.format, m.width, m.height]).toEqual(['webp', 1600, 1200]);
    expect([t.format, t.width, t.height]).toEqual(['webp', 480, 360]);
  });

  it('applies EXIF orientation and reports rotated dimensions', async () => {
    const buf = await sharp({
      create: { width: 3000, height: 2000, channels: 3, background: '#F43F5E' },
    })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const out = await generateVariants(buf);
    expect(out.width).toBe(2000);
    expect(out.height).toBe(3000);
    const m = await sharp(out.medium).metadata();
    expect([m.width, m.height]).toEqual([1067, 1600]);
  });

  it('does not enlarge small images', async () => {
    const out = await generateVariants(await make(300, 200));
    for (const buf of [out.medium, out.thumb]) {
      const meta = await sharp(buf).metadata();
      expect([meta.width, meta.height]).toEqual([300, 200]);
    }
  });
});
