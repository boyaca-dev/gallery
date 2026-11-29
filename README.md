# Galería de Boyacá Dev

Sitio estático (Astro 7 + Tailwind 4) con las fotos de los eventos de Boyacá Dev. Las imágenes viven en Cloudflare R2; el repositorio solo guarda los manifiestos JSON (`src/data/photos/`).

Rutas: `/` (portada), `/<tipo>/<año>` (galería, p. ej. `/conf/2025`) y `/embed/<tipo>/<año>` (carrusel para incrustar).

## Requisitos

- Node según `.nvmrc` (>= 22.23.4)
- pnpm

```bash
pnpm install
```

## Desarrollo local

```bash
cp .env.example .env   # y completa PUBLIC_PHOTOS_BASE_URL
pnpm dev
```

Otros comandos: `pnpm build`, `pnpm preview`, `pnpm test` (requiere un `pnpm build` previo).

## Agregar un evento

1. Copia las fotos originales a `photos/<tipo>/<año>/` (por ejemplo `photos/conf/2025/`). `<tipo>` es `conf`, `meetup` o `express`. La carpeta `photos/` no se versiona.
2. Define las variables `R2_*` en `.env` y corre:
   ```bash
   pnpm photos conf/2025
   ```
   Genera las variantes `medium` y `thumb`, sube todo a R2 (solo lo que falta) y escribe `src/data/photos/<tipo>-<año>.json`.
3. Agrega la entrada en `src/data/events.ts` (`type`, `year`, `title`, `date`, `color`, `cover`).
4. Haz commit del JSON generado y de `events.ts`.

### Re-sincronizar fotos

`pnpm photos` no actualiza los metadatos de objetos que ya existen en R2: `uploadIfMissing` los omite si el tamaño coincide. Para cambiar headers (`Content-Disposition`, `Cache-Control`) en objetos existentes, primero bórralos en R2 y vuelve a correr el comando.

## Variables de entorno

| Variable | Dónde | Uso |
| --- | --- | --- |
| `R2_ACCOUNT_ID` | script `pnpm photos` | Cuenta de Cloudflare |
| `R2_ACCESS_KEY_ID` | script `pnpm photos` | Credencial de R2 |
| `R2_SECRET_ACCESS_KEY` | script `pnpm photos` | Credencial de R2 |
| `R2_BUCKET` | script `pnpm photos` | Bucket de destino |
| `PUBLIC_PHOTOS_BASE_URL` | build y `pnpm dev` | URL pública del bucket, p. ej. `https://fotos.example.org` |

`.env` está en `.gitignore`.

## Cloudflare Pages

- Comando de build: `pnpm build`
- Directorio de salida: `dist`
- Variable de entorno: `PUBLIC_PHOTOS_BASE_URL`
- Versión de Node: se toma de `.nvmrc`

`public/_headers` agrega los headers de seguridad y permite incrustar solo `/embed/*` desde `boyaca-dev.org`, `boyaconf.com` y `*.vercel.app`.

## Incrustar en el sitio web

```html
<iframe src="https://<dominio-de-la-galería>/embed/conf/2025" width="100%" height="512" style="border:0" loading="lazy" title="Galería BoyaConf 2025"></iframe>
```
