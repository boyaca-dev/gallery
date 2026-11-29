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
