import type { PhotoEntry } from '../lib/photos';
import { events, type GalleryEvent } from './events';

const manifests = import.meta.glob<PhotoEntry[]>('./photos/*.json', {
  eager: true,
  import: 'default',
});

export function getEvents(): GalleryEvent[] {
  return events;
}

export function getPhotos(e: GalleryEvent): PhotoEntry[] {
  return manifests[`./photos/${e.type}-${e.year}.json`] ?? [];
}

export function photosBaseUrl(): string {
  const url = import.meta.env.PUBLIC_PHOTOS_BASE_URL;
  if (!url) throw new Error('Falta PUBLIC_PHOTOS_BASE_URL');
  return url;
}
