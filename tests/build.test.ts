import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const embedFile = new URL('../dist/embed/conf/2025.html', import.meta.url);

function readEmbed(): string {
  if (!existsSync(embedFile)) {
    throw new Error(
      'dist/embed/conf/2025.html not found: run `PUBLIC_PHOTOS_BASE_URL=https://example.r2.dev pnpm build` first',
    );
  }
  return readFileSync(embedFile, 'utf8');
}

describe('embed /embed/conf/2025', () => {
  const html = readEmbed();

  it('renders title, controls, gallery link and initial counter', () => {
    expect(html).toContain('BoyaConf 2025');
    expect(html).toContain('Descargar');
    expect(html).toContain('Ver galería completa');
    expect(html).toMatch(/<a[^>]*href="\/conf\/2025"[^>]*target="_blank"|<a[^>]*target="_blank"[^>]*href="\/conf\/2025"/);
    expect(html).toContain('1 / 226');
  });

  it('embeds 226 photos in the JSON blob', () => {
    const match = html.match(/<script type="application\/json" id="photos">([\s\S]*?)<\/script>/);
    expect(match).not.toBeNull();
    expect(JSON.parse(match![1])).toHaveLength(226);
  });

  it('never loads an original through <img src>', () => {
    const srcs = [...html.matchAll(/<img\b[^>]*?\ssrc="([^"]*)"/g)].map((m) => m[1]);
    expect(srcs.length).toBeGreaterThan(0);
    for (const src of srcs) expect(src).not.toContain('/original/');
  });
});

const eventFile = new URL('../dist/conf/2025.html', import.meta.url);

describe('event page /conf/2025', () => {
  if (!existsSync(eventFile)) {
    throw new Error('dist/conf/2025.html not found: run `PUBLIC_PHOTOS_BASE_URL=https://example.r2.dev pnpm build` first');
  }
  const html = readFileSync(eventFile, 'utf8');
  const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
  const thumbs = imgs.filter((tag) => /\ssrc="[^"]*\/thumb\//.test(tag));

  it('renders 226 lazy thumbnails', () => {
    expect(thumbs).toHaveLength(226);
    for (const tag of thumbs) expect(tag).toContain('loading="lazy"');
  });

  it('never loads original or medium through <img src>', () => {
    for (const tag of imgs) {
      expect(tag).not.toMatch(/\ssrc="[^"]*\/(original|medium)\//);
    }
  });

  it('contains the lightbox dialog', () => {
    expect(html).toContain('<dialog');
  });

  it('puts the title in an h1', () => {
    expect(html).toMatch(/<h1[^>]*>[\s\S]*BoyaConf 2025[\s\S]*<\/h1>/);
  });
});

const homeFile = new URL('../dist/index.html', import.meta.url);
const headersFile = new URL('../dist/_headers', import.meta.url);

describe('home page /', () => {
  it('links to the event and shows title and photo count', () => {
    if (!existsSync(homeFile)) throw new Error('dist/index.html not found: run `pnpm build` first');
    const html = readFileSync(homeFile, 'utf8');
    expect(html).toContain('href="/conf/2025"');
    expect(html).toContain('BoyaConf 2025');
    expect(html).toContain('226 fotos');
  });
});

describe('_headers', () => {
  if (!existsSync(headersFile)) throw new Error('dist/_headers not found: run `pnpm build` first');
  const text = readFileSync(headersFile, 'utf8');
  const blocks = new Map<string, string>();
  let current = '';
  for (const line of text.split('\n')) {
    if (/^\S/.test(line)) {
      current = line.trim();
      blocks.set(current, '');
    } else if (current) {
      blocks.set(current, blocks.get(current) + line.trim() + '\n');
    }
  }

  it('denies framing site-wide', () => {
    expect(blocks.get('/*')).toContain('X-Frame-Options: DENY');
  });

  it('allows framing only from known origins on /embed/*', () => {
    const embed = blocks.get('/embed/*') ?? '';
    expect(embed).toContain(
      "Content-Security-Policy: frame-ancestors 'self' https://boyaca-dev.org https://*.boyaca-dev.org https://boyaconf.com https://*.boyaconf.com https://*.vercel.app",
    );
    expect(embed).toContain('! X-Frame-Options');
    expect(embed).not.toMatch(/^X-Frame-Options/m);
  });
});
