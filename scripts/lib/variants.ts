import sharp from 'sharp';

const MEDIUM_SIZE = 1600;
const THUMB_SIZE = 480;
const WEBP_QUALITY = 82;

export interface Variants {
  width: number;
  height: number;
  medium: Buffer;
  thumb: Buffer;
}

function resizeTo(input: Buffer, size: number): Promise<Buffer> {
  return sharp(input)
    .rotate()
    .resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: WEBP_QUALITY })
    .toBuffer();
}

export async function generateVariants(input: Buffer): Promise<Variants> {
  const meta = await sharp(input).metadata();
  const swap = (meta.orientation ?? 1) >= 5;
  const width = (swap ? meta.height : meta.width) ?? 0;
  const height = (swap ? meta.width : meta.height) ?? 0;
  const [medium, thumb] = await Promise.all([
    resizeTo(input, MEDIUM_SIZE),
    resizeTo(input, THUMB_SIZE),
  ]);
  return { width, height, medium, thumb };
}
