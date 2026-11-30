export type EventType = 'conf' | 'meetup' | 'express';
export type Variant = 'original' | 'medium' | 'thumb';

export interface PhotoEntry {
  /** Original filename, e.g. `IMG_6030.jpg`. */
  name: string;
  width: number;
  height: number;
}

const DOWNLOAD_PREFIX: Record<EventType, string> = {
  conf: 'boyaconf',
  meetup: 'meetup',
  express: 'express',
};

/** Name without its last extension: `IMG_6030.JPG` -> `IMG_6030`. */
function baseName(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

export function eventPath(type: EventType, year: string): string {
  return `${type}/${year}`;
}

/** Raw (unencoded) R2 object key for a photo variant. */
export function variantKey(path: string, variant: Variant, name: string): string {
  if (variant === 'original') {
    return `${path}/original/${name}`;
  }
  return `${path}/${variant}/${baseName(name)}.webp`;
}

/** Public URL for a photo variant; each path segment is percent-encoded. */
export function photoUrl(base: string, path: string, variant: Variant, name: string): string {
  const root = base.replace(/\/+$/, '');
  const encodedKey = variantKey(path, variant, name)
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `${root}/${encodedKey}`;
}

export function downloadFilename(type: EventType, year: string, name: string): string {
  return `${DOWNLOAD_PREFIX[type]}-${year}-${name}`;
}

/** Name without extension, used as the photo id in the URL hash. */
export function photoId(name: string): string {
  return baseName(name);
}

/** Spanish photo count label: `1 foto`, `226 fotos`. */
export function photoCountLabel(count: number): string {
  return `${count} ${count === 1 ? 'foto' : 'fotos'}`;
}
