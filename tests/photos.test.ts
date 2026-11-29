import { describe, expect, it } from 'vitest';
import {
  downloadFilename,
  eventPath,
  photoId,
  photoUrl,
  variantKey,
} from '@/lib/photos';

describe('eventPath', () => {
  it('joins event type and year', () => {
    expect(eventPath('conf', '2025')).toBe('conf/2025');
  });
});

describe('variantKey', () => {
  it('keeps the original filename for the original variant', () => {
    expect(variantKey('conf/2025', 'original', 'IMG_6030.jpg')).toBe(
      'conf/2025/original/IMG_6030.jpg',
    );
  });

  it('replaces an uppercase extension with .webp for medium', () => {
    expect(variantKey('conf/2025', 'medium', 'IMG_6030.JPG')).toBe(
      'conf/2025/medium/IMG_6030.webp',
    );
  });

  it('replaces a lowercase extension with .webp for thumb, keeping spaces raw', () => {
    expect(variantKey('conf/2025', 'thumb', 'foto 1.jpeg')).toBe(
      'conf/2025/thumb/foto 1.webp',
    );
  });

  it('only strips the last extension', () => {
    expect(variantKey('conf/2025', 'thumb', 'a.b.jpg')).toBe(
      'conf/2025/thumb/a.b.webp',
    );
  });
});

describe('photoUrl', () => {
  it('joins base and key with one slash and encodes the name', () => {
    expect(photoUrl('https://pub-x.r2.dev/', 'conf/2025', 'thumb', 'foto 1.jpeg')).toBe(
      'https://pub-x.r2.dev/conf/2025/thumb/foto%201.webp',
    );
  });

  it('adds exactly one slash when the base has no trailing slash', () => {
    expect(photoUrl('https://pub-x.r2.dev', 'conf/2025', 'medium', 'IMG_6030.JPG')).toBe(
      'https://pub-x.r2.dev/conf/2025/medium/IMG_6030.webp',
    );
  });

  it('keeps the slashes between path segments unencoded', () => {
    const url = photoUrl('https://cdn.example/', 'meetup/2024', 'original', 'a b.png');
    expect(url).toBe('https://cdn.example/meetup/2024/original/a%20b.png');
  });
});

describe('downloadFilename', () => {
  it('uses the boyaconf prefix for conf events', () => {
    expect(downloadFilename('conf', '2025', 'IMG_6030.jpg')).toBe(
      'boyaconf-2025-IMG_6030.jpg',
    );
  });

  it('uses the meetup prefix for meetup events', () => {
    expect(downloadFilename('meetup', '2025', 'a.jpg')).toBe('meetup-2025-a.jpg');
  });

  it('uses the express prefix for express events', () => {
    expect(downloadFilename('express', '2024', 'b.png')).toBe('express-2024-b.png');
  });
});

describe('photoId', () => {
  it('returns the name without its extension', () => {
    expect(photoId('IMG_6030.jpg')).toBe('IMG_6030');
  });

  it('strips only the last extension', () => {
    expect(photoId('a.b.jpg')).toBe('a.b');
  });
});
