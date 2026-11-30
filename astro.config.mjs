// @ts-check
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  devToolbar: { enabled: false },
  trailingSlash: 'never',
  build: { format: 'file' },
  compressHTML: true,
  vite: { plugins: [tailwindcss()] },
});
