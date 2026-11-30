import { afterEach, describe, expect, it, vi } from 'vitest';
import { events } from '../src/data/events';
import { getEvents, getPhotos, photosBaseUrl } from '../src/data/index';

afterEach(() => vi.unstubAllEnvs());

describe('event data', () => {
  it('has a manifest for every event and its cover is in it', () => {
    expect(getEvents()).toBe(events);
    for (const e of events) {
      const photos = getPhotos(e);
      expect(photos.length).toBeGreaterThan(0);
      expect(photos.map((p) => p.name)).toContain(e.cover);
    }
  });

  it('photosBaseUrl throws when the variable is empty', () => {
    vi.stubEnv('PUBLIC_PHOTOS_BASE_URL', '');
    expect(() => photosBaseUrl()).toThrow('Falta PUBLIC_PHOTOS_BASE_URL');
  });

  it('photosBaseUrl returns the variable when set', () => {
    vi.stubEnv('PUBLIC_PHOTOS_BASE_URL', 'https://x.test');
    expect(photosBaseUrl()).toBe('https://x.test');
  });
});
