export interface ViewerPhoto {
  id: string;
  src: string;
  download: string;
  width: number;
  height: number;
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
  const keyTarget = opts.keyboardTarget ?? document;
  const total = photos.length;
  let current = wrapIndex(opts.start ?? 0, total);

  function render() {
    const photo = photos[current];
    if (!photo) return;
    // Point Descargar at the photo actually on screen: if the src changes, wait for it to load.
    const sameSrc = img?.getAttribute('src') === photo.src;
    if (img) {
      img.src = photo.src;
      img.width = photo.width;
      img.height = photo.height;
      img.alt = `Foto ${current + 1} de ${total}`;
    }
    if (counter) counter.textContent = `${current + 1} / ${total}`;
    if (download && (!img || sameSrc)) download.href = photo.download;
    if (total > 1) {
      for (const n of new Set([wrapIndex(current + 1, total), wrapIndex(current - 1, total)])) {
        new Image().src = photos[n].src;
      }
    }
  }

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
    },
  };
}
