export interface ViewerPhoto {
  id: string;
  src: string;
  download: string;
  width: number;
  height: number;
  /** Small, usually cached version shown at once while `src` loads, so the previous photo never lingers. */
  placeholder?: string;
}

export interface ViewerOptions {
  start?: number;
  onChange?: (i: number) => void;
  keyboardTarget?: HTMLElement | Document;
}

export interface Viewer {
  go(i: number): void;
  next(): void;
  prev(): void;
  index(): number;
  destroy(): void;
}

const SWIPE_THRESHOLD = 40;

export function wrapIndex(i: number, length: number): number {
  if (length <= 0) return 0;
  return ((i % length) + length) % length;
}

export function indexFromHash(hash: string, ids: string[]): number | null {
  let id = hash.startsWith('#') ? hash.slice(1) : hash;
  try {
    id = decodeURIComponent(id);
  } catch {
    return null;
  }
  if (!id) return null;
  const i = ids.indexOf(id);
  return i === -1 ? null : i;
}

export function createViewer(root: HTMLElement, photos: ViewerPhoto[], opts: ViewerOptions = {}): Viewer {
  const img = root.querySelector<HTMLImageElement>('[data-viewer-img]');
  const prevBtn = root.querySelector<HTMLElement>('[data-viewer-prev]');
  const nextBtn = root.querySelector<HTMLElement>('[data-viewer-next]');
  const counter = root.querySelector<HTMLElement>('[data-viewer-counter]');
  const download = root.querySelector<HTMLAnchorElement>('[data-viewer-download]');
  const strip = root.querySelector<HTMLElement>('[data-viewer-strip]');
  const thumbs = strip ? [...strip.querySelectorAll<HTMLElement>('[data-viewer-thumb]')] : [];
  let stripPlaced = false;
  const keyTarget = opts.keyboardTarget ?? document;
  const total = photos.length;
  let current = wrapIndex(opts.start ?? 0, total);
  // Full-size srcs known to be decoded, so revisiting them skips the placeholder.
  const loaded = new Set<string>();

  function showFull(photo: ViewerPhoto) {
    if (!img) return;
    if (!photo.placeholder || loaded.has(photo.src)) {
      img.src = photo.src;
      return;
    }
    // Swapping `src` keeps the previous bitmap on screen until the new one arrives, so show the
    // same photo's placeholder right away and switch once the full size is ready.
    img.src = photo.placeholder;
    const full = new Image();
    full.onload = () => {
      loaded.add(photo.src);
      if (photos[current] === photo) img.src = photo.src;
    };
    full.src = photo.src;
  }

  function render() {
    const photo = photos[current];
    if (!photo) return;
    // Point Descargar at the photo actually on screen: without a placeholder the old src lingers
    // until the new one loads, so wait for it.
    const sameSrc = img?.getAttribute('src') === photo.src;
    if (img) {
      if (!sameSrc) showFull(photo);
      img.width = photo.width;
      img.height = photo.height;
      // Lets CSS size the photo from its proportions, not from the resolution of the file loaded,
      // so the small placeholder and the full image take exactly the same space.
      img.style.setProperty('--viewer-ar', String(photo.width / photo.height));
      img.alt = `Foto ${current + 1} de ${total}`;
    }
    if (counter) counter.textContent = `${current + 1} / ${total}`;
    markThumb();
    if (download && (!img || sameSrc || photo.placeholder)) download.href = photo.download;
    if (total > 1) {
      for (const n of new Set([wrapIndex(current + 1, total), wrapIndex(current - 1, total)])) {
        const pre = new Image();
        const { src } = photos[n];
        pre.onload = () => loaded.add(src);
        pre.src = src;
      }
    }
  }

  // Highlight the current thumbnail and centre it in the strip (jump on first render, glide after).
  function markThumb() {
    if (!strip) return;
    thumbs.forEach((t, i) => {
      if (i === current) t.setAttribute('aria-current', 'true');
      else t.removeAttribute('aria-current');
    });
    const t = thumbs[current];
    if (!t) return;
    strip.scrollTo?.({
      left: t.offsetLeft - (strip.clientWidth - t.offsetWidth) / 2,
      behavior: stripPlaced ? 'smooth' : 'instant',
    });
    stripPlaced = true;
  }

  const onThumb = (e: Event) => {
    const t = (e.target as Element | null)?.closest<HTMLElement>('[data-viewer-thumb]');
    const i = Number(t?.dataset.index);
    if (t && Number.isInteger(i)) go(i);
  };

  // The browser's native image drag swallows the pointer events a mouse swipe needs.
  const onDragStart = (e: Event) => e.preventDefault();

  // Only the latest src assignment matters: a stale load must not move the link.
  const syncDownload = () => {
    const photo = photos[current];
    if (photo && download && img?.getAttribute('src') === photo.src) download.href = photo.download;
  };

  function go(i: number) {
    current = wrapIndex(i, total);
    render();
    opts.onChange?.(current);
  }
  const next = () => go(current + 1);
  const prev = () => go(current - 1);

  const onKey = (e: Event) => {
    const ev = e as KeyboardEvent;
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (ev.key === 'ArrowRight') next();
    else if (ev.key === 'ArrowLeft') prev();
  };

  let startX: number | null = null;
  const onDown = (e: Event) => {
    // The strip scrolls on its own; dragging it must not change the photo.
    if ((e.target as Element | null)?.closest?.('[data-viewer-strip]')) return;
    startX = (e as PointerEvent).clientX;
  };
  const onUp = (e: Event) => {
    if (startX === null) return;
    const dx = (e as PointerEvent).clientX - startX;
    startX = null;
    if (Math.abs(dx) < SWIPE_THRESHOLD) return;
    if (dx < 0) next();
    else prev();
  };

  if (total <= 1) {
    if (prevBtn) prevBtn.hidden = true;
    if (nextBtn) nextBtn.hidden = true;
  }

  keyTarget.addEventListener('keydown', onKey);
  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointerup', onUp);
  prevBtn?.addEventListener('click', prev);
  nextBtn?.addEventListener('click', next);
  img?.addEventListener('load', syncDownload);
  img?.addEventListener('error', syncDownload);
  strip?.addEventListener('click', onThumb);
  root.addEventListener('dragstart', onDragStart);

  render();

  return {
    go,
    next,
    prev,
    index: () => current,
    destroy() {
      keyTarget.removeEventListener('keydown', onKey);
      root.removeEventListener('pointerdown', onDown);
      root.removeEventListener('pointerup', onUp);
      prevBtn?.removeEventListener('click', prev);
      nextBtn?.removeEventListener('click', next);
      img?.removeEventListener('load', syncDownload);
      img?.removeEventListener('error', syncDownload);
      strip?.removeEventListener('click', onThumb);
      root.removeEventListener('dragstart', onDragStart);
    },
  };
}
