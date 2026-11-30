import type { EventType } from '../lib/photos';

export interface GalleryEvent {
  type: EventType;
  year: string;
  title: string;
  date: string;
  color: string;
  cover: string;
}

export const events: GalleryEvent[] = [
  {
    type: 'conf',
    year: '2026',
    title: 'BoyaConf 2026',
    date: '20 y 21 de noviembre de 2026',
    color: '#241909',
    cover: 'OTT05498.jpg',
  },
  {
    type: 'conf',
    year: '2025',
    title: 'BoyaConf 2025',
    date: '10 y 11 de octubre de 2025',
    color: '#241909',
    cover: 'IMG_6030.jpg',
  },
];
