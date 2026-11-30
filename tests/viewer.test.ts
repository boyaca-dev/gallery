// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createViewer, indexFromHash, wrapIndex, type ViewerPhoto } from '../src/scripts/viewer';

const photos: ViewerPhoto[] = ['A', 'B', 'C'].map((id, i) => ({
  id,
  src: `https://cdn.test/medium/${id}.webp`,
  download: `https://cdn.test/original/${id}.jpg`,
  width: 1600 + i,
  height: 1000 + i,
}));

function mount(): HTMLElement {
  document.body.innerHTML = `
    <div id="root">
      <img data-viewer-img alt="" />
      <button data-viewer-prev></button>
      <button data-viewer-next></button>
      <span data-viewer-counter></span>
      <a data-viewer-download></a>
    </div>`;
  return document.getElementById('root')!;
}

const counter = (root: HTMLElement) => root.querySelector('[data-viewer-counter]')!.textContent;

function key(key: string, init: KeyboardEventInit = {}) {
  document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }));
}

function swipe(root: HTMLElement, from: number, to: number) {
  root.dispatchEvent(new PointerEvent('pointerdown', { clientX: from, bubbles: true }));
  root.dispatchEvent(new PointerEvent('pointerup', { clientX: to, bubbles: true }));
}

describe('wrapIndex', () => {
  it('wraps both directions', () => {
    expect(wrapIndex(-1, 5)).toBe(4);
    expect(wrapIndex(5, 5)).toBe(0);
    expect(wrapIndex(0, 1)).toBe(0);
  });
});

describe('indexFromHash', () => {
  const ids = ['IMG_1', 'IMG_6030'];
  it('finds ids and rejects the rest', () => {
    expect(indexFromHash('#IMG_6030', ids)).toBe(1);
    expect(indexFromHash('', ids)).toBeNull();
    expect(indexFromHash('#', ids)).toBeNull();
    expect(indexFromHash('#no-existe', ids)).toBeNull();
  });

  it('decodes percent-encoded hashes and survives malformed ones', () => {
    expect(indexFromHash('#foto%201', ['foto 1'])).toBe(0);
    expect(() => indexFromHash('#%E0%A4%A', ['foto 1'])).not.toThrow();
    expect(indexFromHash('#%E0%A4%A', ['foto 1'])).toBeNull();
  });
});

describe('createViewer', () => {
  let root: HTMLElement;
  beforeEach(() => {
    root = mount();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the start photo', () => {
    createViewer(root, photos, { start: 0 });
    const img = root.querySelector<HTMLImageElement>('[data-viewer-img]')!;
    expect(counter(root)).toBe('1 / 3');
    expect(img.getAttribute('src')).toBe(photos[0].src);
    expect(img.alt).toBe('Foto 1 de 3');
    expect(img.width).toBe(1600);
    expect(img.height).toBe(1000);
    img.dispatchEvent(new Event('load'));
    expect(root.querySelector('[data-viewer-download]')!.getAttribute('href')).toBe(photos[0].download);
  });

  it('points Descargar at the displayed photo, only after the new one loads', () => {
    const v = createViewer(root, photos, { start: 0 });
    const img = root.querySelector<HTMLImageElement>('[data-viewer-img]')!;
    const link = root.querySelector('[data-viewer-download]')!;
    img.dispatchEvent(new Event('load'));
    expect(link.getAttribute('href')).toBe(photos[0].download);
    v.next();
    expect(counter(root)).toBe('2 / 3');
    expect(link.getAttribute('href')).toBe(photos[0].download);
    v.next();
    img.dispatchEvent(new Event('load'));
    expect(link.getAttribute('href')).toBe(photos[2].download);
  });

  describe('with placeholders', () => {
    const withThumbs: ViewerPhoto[] = photos.map((p) => ({ ...p, placeholder: `https://cdn.test/thumb/${p.id}.webp` }));
    let loaders: { src: string; onload: (() => void) | null }[];

    beforeEach(() => {
      loaders = [];
      class FakeImage {
        onload: (() => void) | null = null;
        private _src = '';
        get src() {
          return this._src;
        }
        set src(v: string) {
          this._src = v;
          loaders.push(this);
        }
      }
      vi.stubGlobal('Image', FakeImage);
    });

    const loadFull = (src: string) => loaders.find((l) => l.src === src && l.onload)?.onload?.();

    it('reopening on another photo never shows the previous one', () => {
      const img = root.querySelector<HTMLImageElement>('[data-viewer-img]')!;
      createViewer(root, withThumbs, { start: 0 }).destroy();
      loadFull(withThumbs[0].src);
      expect(img.getAttribute('src')).toBe(withThumbs[0].src);
      createViewer(root, withThumbs, { start: 1 });
      expect(img.getAttribute('src')).toBe(withThumbs[1].placeholder);
    });

    it('swaps the placeholder for the full photo once it loads', () => {
      const img = root.querySelector<HTMLImageElement>('[data-viewer-img]')!;
      const link = root.querySelector('[data-viewer-download]')!;
      createViewer(root, withThumbs, { start: 0 });
      expect(img.getAttribute('src')).toBe(withThumbs[0].placeholder);
      expect(link.getAttribute('href')).toBe(withThumbs[0].download);
      loadFull(withThumbs[0].src);
      expect(img.getAttribute('src')).toBe(withThumbs[0].src);
    });

    it('ignores a full-size load that arrives after navigating away', () => {
      const img = root.querySelector<HTMLImageElement>('[data-viewer-img]')!;
      const v = createViewer(root, withThumbs, { start: 0 });
      v.next();
      loadFull(withThumbs[0].src);
      expect(img.getAttribute('src')).toBe(withThumbs[1].placeholder);
    });

    it('shows an already-loaded photo directly, without the placeholder', () => {
      const img = root.querySelector<HTMLImageElement>('[data-viewer-img]')!;
      const v = createViewer(root, withThumbs, { start: 0 });
      loadFull(withThumbs[0].src);
      v.next();
      v.prev();
      expect(img.getAttribute('src')).toBe(withThumbs[0].src);
    });

    it('shows a preloaded neighbour directly, without the placeholder', () => {
      const img = root.querySelector<HTMLImageElement>('[data-viewer-img]')!;
      const v = createViewer(root, withThumbs, { start: 0 });
      loadFull(withThumbs[1].src);
      v.next();
      expect(img.getAttribute('src')).toBe(withThumbs[1].src);
    });
  });

  describe('with a thumbnail strip', () => {
    function mountStrip(): HTMLElement {
      document.body.innerHTML = `
        <div id="root">
          <img data-viewer-img alt="" />
          <div data-viewer-strip>
            ${photos.map((_, i) => `<button data-viewer-thumb data-index="${i}"><img alt="" /></button>`).join('')}
          </div>
        </div>`;
      return document.getElementById('root')!;
    }
    const current = (r: HTMLElement) =>
      [...r.querySelectorAll('[data-viewer-thumb]')].findIndex((t) => t.getAttribute('aria-current') === 'true');

    it('marks only the current thumbnail', () => {
      const r = mountStrip();
      const v = createViewer(r, photos, { start: 1 });
      expect(current(r)).toBe(1);
      v.next();
      expect(current(r)).toBe(2);
      expect(r.querySelectorAll('[aria-current="true"]')).toHaveLength(1);
    });

    it('jumps to a thumbnail when clicked, including on its image', () => {
      const r = mountStrip();
      const v = createViewer(r, photos, { start: 0 });
      r.querySelectorAll<HTMLElement>('[data-viewer-thumb] img')[2].click();
      expect(v.index()).toBe(2);
    });

    it('does not swipe when the drag happens on the strip', () => {
      const r = mountStrip();
      const v = createViewer(r, photos, { start: 0 });
      const strip = r.querySelector<HTMLElement>('[data-viewer-strip]')!;
      strip.dispatchEvent(new PointerEvent('pointerdown', { clientX: 200, bubbles: true }));
      strip.dispatchEvent(new PointerEvent('pointerup', { clientX: 100, bubbles: true }));
      expect(v.index()).toBe(0);
    });

    it('stops listening to the strip on destroy', () => {
      const r = mountStrip();
      const v = createViewer(r, photos, { start: 0 });
      v.destroy();
      r.querySelectorAll<HTMLElement>('[data-viewer-thumb]')[2].click();
      expect(v.index()).toBe(0);
    });
  });

  it('exposes the photo aspect ratio so its on-screen size never depends on the file loaded', () => {
    const v = createViewer(root, photos, { start: 0 });
    const img = root.querySelector<HTMLImageElement>('[data-viewer-img]')!;
    expect(img.style.getPropertyValue('--viewer-ar')).toBe(String(photos[0].width / photos[0].height));
    v.next();
    expect(img.style.getPropertyValue('--viewer-ar')).toBe(String(photos[1].width / photos[1].height));
  });

  it('prevents the native image drag so a mouse drag only swipes', () => {
    const v = createViewer(root, photos);
    const img = root.querySelector<HTMLImageElement>('[data-viewer-img]')!;
    const drag = new Event('dragstart', { bubbles: true, cancelable: true });
    img.dispatchEvent(drag);
    expect(drag.defaultPrevented).toBe(true);
    v.destroy();
    const after = new Event('dragstart', { bubbles: true, cancelable: true });
    img.dispatchEvent(after);
    expect(after.defaultPrevented).toBe(false);
  });

  it('prev wraps and ArrowRight on document advances', () => {
    const v = createViewer(root, photos);
    v.prev();
    expect(counter(root)).toBe('3 / 3');
    key('ArrowRight');
    expect(counter(root)).toBe('1 / 3');
    key('ArrowLeft');
    expect(v.index()).toBe(2);
  });

  it('ignores keys with modifiers', () => {
    const v = createViewer(root, photos);
    key('ArrowRight', { metaKey: true });
    key('ArrowRight', { altKey: true });
    key('ArrowRight', { ctrlKey: true });
    expect(v.index()).toBe(0);
  });

  it('navigates with the buttons', () => {
    const v = createViewer(root, photos);
    root.querySelector<HTMLElement>('[data-viewer-next]')!.click();
    expect(v.index()).toBe(1);
    root.querySelector<HTMLElement>('[data-viewer-prev]')!.click();
    expect(v.index()).toBe(0);
  });

  it('swipes with a 40px threshold', () => {
    const v = createViewer(root, photos);
    swipe(root, 200, 180);
    expect(v.index()).toBe(0);
    swipe(root, 200, 100);
    expect(v.index()).toBe(1);
    swipe(root, 100, 200);
    expect(v.index()).toBe(0);
  });

  it('handles a single photo', () => {
    const v = createViewer(root, [photos[0]]);
    v.next();
    expect(v.index()).toBe(0);
    expect(counter(root)).toBe('1 / 1');
    expect(root.querySelector<HTMLElement>('[data-viewer-prev]')!.hidden).toBe(true);
    expect(root.querySelector<HTMLElement>('[data-viewer-next]')!.hidden).toBe(true);
  });

  it('calls onChange with the new index', () => {
    const onChange = vi.fn();
    const v = createViewer(root, photos, { onChange });
    v.next();
    expect(onChange).toHaveBeenLastCalledWith(1);
  });

  it('preloads neighbours', () => {
    const srcs: string[] = [];
    class FakeImage {
      set src(v: string) {
        srcs.push(v);
      }
    }
    vi.stubGlobal('Image', FakeImage);
    createViewer(root, photos, { start: 0 });
    expect(srcs.sort()).toEqual([photos[1].src, photos[2].src].sort());
  });

  it('removes listeners on destroy', () => {
    const v = createViewer(root, photos);
    v.destroy();
    key('ArrowRight');
    swipe(root, 200, 100);
    root.querySelector<HTMLElement>('[data-viewer-next]')!.click();
    expect(v.index()).toBe(0);
  });
});
