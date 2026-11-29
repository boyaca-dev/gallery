# Galería Boyacá Dev (Astro + R2): plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reemplazar el script de Python + `index.html` por un sitio Astro estático con la marca de Boyacá Dev. El sitio tiene portada, una página por evento y un embed por evento. Las fotos viven en Cloudflare R2. La versión 1 trae solo BoyaConf 2025.

**Architecture:** Un script de Node (`pnpm photos conf/2025`) lee `photos/<tipo>/<año>/`, genera las variantes `medium` y `thumb` con `sharp`, sube las tres variantes a R2 por la API S3 y escribe `src/data/photos/<tipo>-<año>.json`, que sí se commitea. Astro construye las páginas estáticas solo a partir de ese JSON y de `src/data/events.ts`, sin tocar R2. Un controlador de visor en TypeScript sin framework (`src/scripts/viewer.ts`) lo comparten el embed y el lightbox.

**Tech Stack:** Astro 7, Tailwind 4 (`@tailwindcss/vite`), pnpm, TypeScript strict, `sharp`, `@aws-sdk/client-s3`, `tsx` para el script, Vitest + happy-dom para los tests, Cloudflare Pages para el hosting y R2 (`*.r2.dev`) para las fotos.

**Spec:** `docs/superpowers/specs/2026-11-29-galeria-r2-astro-design.md`

## Global Constraints

- Mismas versiones mayores que `../website`: `astro@^7`, `tailwindcss@^4`, `@tailwindcss/vite@^4`, pnpm.
- Sitio 100% estático: sin adapter y sin `output: 'server'`.
- Rutas: `/`, `/<tipo>/<año>` (ej. `/conf/2025`) y `/embed/<tipo>/<año>`.
- Llaves en R2: `<tipo>/<año>/original/<nombre>.<ext original>`, `<tipo>/<año>/medium/<base>.webp` (~1600 px de lado mayor) y `<tipo>/<año>/thumb/<base>.webp` (~480 px de lado mayor).
- Original con `Content-Disposition: attachment; filename="<tipo-slug>-<año>-<nombre>"`. Para `conf` el slug es `boyaconf`, así que queda `boyaconf-2025-IMG_6030.jpg`.
- Todas las variantes llevan `Cache-Control: public, max-age=31536000, immutable`.
- Las variantes aplican la orientación EXIF (`sharp().rotate()`), y el `width`/`height` guardado es el ya rotado.
- Variables de entorno: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` (solo el script) y `PUBLIC_PHOTOS_BASE_URL` (el build). `.env` va en `.gitignore`.
- `photos/` va en `.gitignore`. Las fotos no vuelven a git, y el historial no se reescribe.
- La grilla carga solo `thumb`, y el embed y el lightbox cargan solo `medium`. Nunca se carga el `original`, salvo al descargar.
- Marca copiada de `../website`: fuentes Inter y Manrope, colores `bycd #00202b`, `bycd-green #22C68D`, `bycd-red #F43F5E`, `bycd-orange #F97316`, `bycd-yellow #EAB308`, `--color-conf #2B182F` y el color del evento BoyaConf 2025 `#241909`.
- Textos de la interfaz en español: "Descargar", "Ver galería completa", "Anterior", "Siguiente", "Cerrar" y el contador `12 / 226`.
- `/embed/*` no lleva `X-Frame-Options`, y su CSP es `frame-ancestors 'self' https://boyaca-dev.org https://*.boyaca-dev.org https://boyaconf.com https://*.boyaconf.com https://*.vercel.app`. El resto del sitio lleva `X-Frame-Options: DENY`.
- Todo el trabajo va en la rama `feat/astro-gallery`. GitHub Pages sigue sirviendo `master` hasta el Task 10.

## Review Focus

- **Foto vertical con orientación EXIF:** debe verse derecha y con `width`/`height` intercambiados. El test va en el Task 3, `generateVariants`.
- **Script interrumpido a mitad de subida:** al correrlo de nuevo se saltan los objetos que ya existen con el mismo tamaño y el manifiesto queda completo. El test va en el Task 3, `uploadIfMissing`, y en el Task 4, `syncEvent`.
- **Nombre con espacios, mayúsculas o `.JPG`:** las llaves y URLs deben quedar codificadas y las variantes terminar en `.webp`. El test va en el Task 2, `variantKey` y `photoUrl`.
- **Evento con una sola foto:** el contador muestra `1 / 1`, las flechas no rompen nada y el visor sigue mostrando la misma foto. El test va en el Task 5, `createViewer`.
- **Hash inválido en la página del evento** (`/conf/2025#no-existe`): no abre el lightbox ni tira errores. El test va en el Task 5, `indexFromHash`.

---

### Task 1: Rama, proyecto Astro y marca

Reemplaza el proyecto de Python por un proyecto Astro vacío con la marca de la web y Vitest listo.

**Files:**
- Delete: `index.html`, `generate_gallery.py`, `.DS_Store` (del índice)
- Create: `package.json`, `pnpm-workspace.yaml`, `astro.config.mjs`, `tsconfig.json`, `.gitignore`, `.env.example`, `vitest.config.ts`
- Create: `public/fonts/InterVariable.woff2`, `public/fonts/ManropeVariable.woff2` (copiados de `../website/public/fonts/`)
- Create: `src/styles/global.css`, `src/utils/cx.ts`, `src/components/outlined-title.astro`, `src/components/logos/outline.astro` (copiados de `../website`)
- Create: `src/layouts/base.astro`, `src/pages/index.astro` (placeholder)
- Test: `tests/smoke.test.ts`

**Interfaces:**
- Produces: el alias `@/*` → `src/*`, `cx(...classes)`, el layout `Base` con props `{ title: string; description?: string; bodyClass?: string }` y las utilidades Tailwind `bg-bycd`, `text-bycd-green`, `font-display`, etc.

- [ ] **Step 1: Rama.** La rama `feat/astro-gallery` ya existe y es la actual. No crear ramas. Verificar con `git branch --show-current`, que debe imprimir `feat/astro-gallery`.
- [ ] **Step 2: Sacar lo viejo.** Correr `git rm index.html generate_gallery.py` y `git rm --cached .DS_Store`. `boyaconf-2025/` no se toca aquí; se mueve en el Task 4.
- [ ] **Step 3: `package.json`.** Name `boyaca-dev-gallery`, `"type": "module"`. Scripts: `dev`, `build`, `preview` (astro), `test` (`vitest run`) y `photos` (`tsx scripts/photos.ts`). Dependencias: `astro@^7`, `tailwindcss@^4`, `@tailwindcss/vite@^4`, `tailwind-merge@^3`. De desarrollo: `sharp`, `@aws-sdk/client-s3`, `tsx`, `vitest`, `happy-dom`, `dotenv`, `@types/node`. `pnpm-workspace.yaml` copiado tal cual de `../website` (`allowBuilds` para `esbuild` y `sharp`). Correr `pnpm install`.
- [ ] **Step 4: Configuración.**
  - `astro.config.mjs`: `trailingSlash: 'never'`, `build.format: 'file'`, `compressHTML: true`, `vite.plugins: [tailwindcss()]` y `devToolbar.enabled: false`.
  - `tsconfig.json`: copiado de `../website`.
  - `.gitignore`: el de la web más `photos/` y `.env*` (excepto `.env.example`).
  - `.env.example` con las 5 variables, vacías.
  - `vitest.config.ts`: `environment: 'node'` por defecto y alias `@` → `src`.
- [ ] **Step 5: Marca.**
  - Copiar las fuentes, `cx.ts`, `outlined-title.astro` y `logos/outline.astro`.
  - En `global.css` copiar de la web: `@import "tailwindcss"`, los `@font-face` de Inter y Manrope, las variables de `:root` y el bloque `@theme` sin los colores de redes sociales, las utilidades `logo-clip` y `logo-mask`, y la capa `base` sin `lite-youtube`, sin `margin-left` en `html` y sin las reglas de `section[id]`.
  - `base.astro` importa `global.css`, pone `<html lang="es">`, `<meta name="viewport">`, `<title>` y `<slot />`.
- [ ] **Step 6: Test de humo.** `tests/smoke.test.ts` verifica que `cx('p-2', 'p-4')` devuelve `'p-4'`.
- [ ] **Step 7: Verificar.** `pnpm test` debe pasar 1 test. `pnpm build` debe terminar sin errores y generar `dist/index.html`.
- [ ] **Step 8: Commit.** `chore: scaffold Astro project with Boyacá Dev brand`.

### Task 2: Modelo de fotos y URLs

Funciones puras que comparten el script y el sitio. Aquí se decide cómo se llama cada cosa en R2.

**Files:**
- Create: `src/lib/photos.ts`
- Test: `tests/photos.test.ts`

**Interfaces:**
- Produces:
  - `type EventType = 'conf' | 'meetup' | 'express'`
  - `type Variant = 'original' | 'medium' | 'thumb'`
  - `interface PhotoEntry { name: string; width: number; height: number }`, donde `name` es el nombre del archivo original (ej. `IMG_6030.jpg`)
  - `eventPath(type: EventType, year: string): string`, que devuelve `'conf/2025'`
  - `variantKey(path: string, variant: Variant, name: string): string`
  - `photoUrl(base: string, path: string, variant: Variant, name: string): string`
  - `downloadFilename(type: EventType, year: string, name: string): string`
  - `photoId(name: string): string`, el nombre sin extensión, que se usa como hash en la URL

- [ ] **Step 1: Tests que fallan.**
  - `variantKey('conf/2025', 'original', 'IMG_6030.jpg') === 'conf/2025/original/IMG_6030.jpg'`
  - `variantKey('conf/2025', 'medium', 'IMG_6030.JPG') === 'conf/2025/medium/IMG_6030.webp'`
  - `variantKey('conf/2025', 'thumb', 'foto 1.jpeg') === 'conf/2025/thumb/foto 1.webp'`
  - `photoUrl('https://pub-x.r2.dev/', 'conf/2025', 'thumb', 'foto 1.jpeg') === 'https://pub-x.r2.dev/conf/2025/thumb/foto%201.webp'`: sin doble `/` y con el nombre codificado.
  - `downloadFilename('conf', '2025', 'IMG_6030.jpg') === 'boyaconf-2025-IMG_6030.jpg'`
  - `downloadFilename('meetup', '2025', 'a.jpg') === 'meetup-2025-a.jpg'`
  - `photoId('IMG_6030.jpg') === 'IMG_6030'`
- [ ] **Step 2: Correr** `pnpm test tests/photos.test.ts`. Debe fallar porque el módulo no existe.
- [ ] **Step 3: Implementar** `src/lib/photos.ts` con esas firmas. Prefijos de descarga: `{ conf: 'boyaconf', meetup: 'meetup', express: 'express' }`.
- [ ] **Step 4: Correr** el mismo comando. Debe pasar.
- [ ] **Step 5: Commit.** `feat: add photo key and URL helpers`.

### Task 3: Variantes de imagen y subida a R2

**Files:**
- Create: `scripts/lib/variants.ts`, `scripts/lib/r2.ts`
- Test: `tests/variants.test.ts`, `tests/r2.test.ts`

**Interfaces:**
- Consumes: `Variant` y `variantKey` del Task 2.
- Produces:
  - `generateVariants(input: Buffer): Promise<{ width: number; height: number; medium: Buffer; thumb: Buffer }>`. `width`/`height` son los del original ya rotado. `medium` mide como máximo 1600 px de lado mayor y `thumb` 480 px, los dos en WebP, rotados y sin agrandar (`withoutEnlargement`).
  - `interface R2Like { send(command: unknown): Promise<any> }`, para poder inyectar un `S3Client` o un fake.
  - `createR2Client(env: { accountId: string; accessKeyId: string; secretAccessKey: string }): S3Client`, con endpoint `https://<accountId>.r2.cloudflarestorage.com` y región `auto`.
  - `uploadIfMissing(client: R2Like, bucket: string, key: string, body: Buffer, meta: { contentType: string; contentDisposition?: string }): Promise<'uploaded' | 'skipped'>`. Primero hace `HeadObjectCommand`. Si existe y `ContentLength === body.length`, devuelve `'skipped'`. Si no, sube con `PutObjectCommand` y `CacheControl: 'public, max-age=31536000, immutable'`. Un 404 en el Head significa "no existe"; cualquier otro error se relanza.

- [ ] **Step 1: Tests que fallan (`variants`).** Las fixtures se generan en el test con `sharp`, sin binarios commiteados:
  - Una imagen de 4000×3000: `generateVariants` devuelve `width 4000`, `height 3000`, y `medium` mide 1600×1200 y `thumb` 480×360 (se leen con `sharp(buf).metadata()`). El formato de las dos es `webp`.
  - Una imagen de 3000×2000 guardada con `withMetadata({ orientation: 6 })`: `width 2000`, `height 3000`, y `medium` queda vertical, con alto 1600.
  - Una imagen de 300×200: `medium` y `thumb` siguen midiendo 300×200, sin agrandarse.
- [ ] **Step 2: Tests que fallan (`r2`)**, con un fake `R2Like` que guarda los comandos y responde según un mapa:
  - Si el Head responde `ContentLength` igual al tamaño del cuerpo, devuelve `'skipped'` y no hay `PutObjectCommand`.
  - Si el Head responde `{ name: 'NotFound', $metadata: { httpStatusCode: 404 } }`, devuelve `'uploaded'`. El Put lleva `ContentType`, `CacheControl` exacto y `ContentDisposition` si se pasó.
  - Si el Head responde un `ContentLength` distinto, sube de nuevo.
  - Si el Head responde 403, la promesa se rechaza.
- [ ] **Step 3: Correr** `pnpm test tests/variants.test.ts tests/r2.test.ts`. Debe fallar.
- [ ] **Step 4: Implementar** `scripts/lib/variants.ts` y `scripts/lib/r2.ts`.
- [ ] **Step 5: Correr** el mismo comando. Debe pasar.
- [ ] **Step 6: Commit.** `feat: generate image variants and upload to R2 idempotently`.

### Task 4: Comando `pnpm photos`, datos de eventos y mover las fotos de 2025

**Files:**
- Create: `scripts/sync-event.ts`, `scripts/photos.ts`, `src/data/events.ts`, `src/data/index.ts`
- Move: `boyaconf-2025/` → `photos/conf/2025/` (se saca del índice de git)
- Test: `tests/sync-event.test.ts`, `tests/data.test.ts`

**Interfaces:**
- Consumes: `generateVariants`, `uploadIfMissing`, `createR2Client` (Task 3); `variantKey`, `downloadFilename`, `PhotoEntry`, `EventType` (Task 2).
- Produces:
  - `syncEvent(opts: { dir: string; type: EventType; year: string; client: R2Like; bucket: string; concurrency?: number; log?: (msg: string) => void }): Promise<PhotoEntry[]>`. Lee las imágenes de `dir` (`.jpg`, `.jpeg`, `.png`, `.webp`, sin importar mayúsculas) ordenadas por nombre y sube las tres variantes de cada una. El original lleva su `contentType` según la extensión y su `contentDisposition` es `attachment; filename="<downloadFilename>"`. Devuelve las entradas en el mismo orden. Concurrencia por defecto: 4.
  - CLI `pnpm photos conf/2025`. Carga `.env` con `dotenv` y valida las 4 variables `R2_*`; si falta alguna, nombra la que falta y sale con código 1. Corre `syncEvent` sobre `photos/conf/2025` y escribe `src/data/photos/conf-2025.json` con formato `JSON.stringify(entries, null, 2)` y salto de línea al final. Al terminar imprime `N fotos: X subidas, Y ya estaban`.
  - `interface GalleryEvent { type: EventType; year: string; title: string; date: string; color: string; cover: string }`. `src/data/events.ts` exporta `events: GalleryEvent[]` con una sola entrada: `{ type: 'conf', year: '2025', title: 'BoyaConf 2025', date: '10 y 11 de octubre de 2025', color: '#241909', cover: 'IMG_6030.jpg' }`.
  - `src/data/index.ts`: `getEvents(): GalleryEvent[]`, `getPhotos(e: GalleryEvent): PhotoEntry[]` (lee `src/data/photos/<type>-<year>.json` con `import.meta.glob` eager) y `photosBaseUrl(): string`, que lee `import.meta.env.PUBLIC_PHOTOS_BASE_URL` y lanza `Error('Falta PUBLIC_PHOTOS_BASE_URL')` si está vacío.

- [ ] **Step 1: Tests que fallan (`sync-event`)**, con un directorio temporal de 3 imágenes generadas con sharp (`b.jpg`, `a.JPG`, `notas.txt`) y un fake `R2Like` vacío:
  - Devuelve 2 entradas ordenadas (`a.JPG`, `b.jpg`) con `width`/`height` correctos.
  - Hay 6 Put. El Put de `conf/2025/original/a.JPG` lleva `ContentDisposition: 'attachment; filename="boyaconf-2025-a.JPG"'` y `ContentType: 'image/jpeg'`, y el de `conf/2025/medium/a.webp` lleva `ContentType: 'image/webp'`.
  - Al correrlo otra vez con el fake que ya tiene esos objetos, hay 0 Put y el resultado es el mismo.
- [ ] **Step 2: Test que falla (`data`).** Todas las `cover` de `events` existen en `getPhotos(e)`, y cada evento tiene su JSON. Se mockea `import.meta.env.PUBLIC_PHOTOS_BASE_URL` vacío y se espera que `photosBaseUrl()` lance el error exacto.
- [ ] **Step 3: Correr** `pnpm test tests/sync-event.test.ts tests/data.test.ts`. Debe fallar.
- [ ] **Step 4: Implementar** `scripts/sync-event.ts`, `scripts/photos.ts`, `src/data/events.ts` y `src/data/index.ts`.
- [ ] **Step 5: Mover las fotos.** `git rm -r --cached boyaconf-2025`, luego `mkdir -p photos/conf` y `mv boyaconf-2025 photos/conf/2025`. Verificar que `git status --short photos` no imprime nada (está ignorado) y que `ls photos/conf/2025 | wc -l` imprime 226.
- [ ] **Step 6: Manifiesto de 2025 sin R2.** Para que el build funcione antes de tener credenciales, escribir `src/data/photos/conf-2025.json` con un script de un solo uso que solo lea dimensiones (con `generateVariants` o `sharp().rotate().metadata()`). El Task 9 lo reemplaza al subir de verdad. Debe tener 226 entradas.
- [ ] **Step 7: Correr** `pnpm test`. Todo debe pasar.
- [ ] **Step 8: Commit.** `feat: add photos sync command and BoyaConf 2025 data`.

### Task 5: Controlador del visor

Lógica compartida del carrusel del embed y del lightbox: navegación, teclado, swipe, precarga y contador.

**Files:**
- Create: `src/scripts/viewer.ts`
- Test: `tests/viewer.test.ts` (`// @vitest-environment happy-dom`)

**Interfaces:**
- Produces:
  - `wrapIndex(i: number, length: number): number`: `wrapIndex(-1, 5) === 4`, `wrapIndex(5, 5) === 0`, `wrapIndex(0, 1) === 0`.
  - `indexFromHash(hash: string, ids: string[]): number | null`: `'#IMG_6030'` devuelve el índice correspondiente, y `''`, `'#'` o `'#no-existe'` devuelven `null`.
  - `interface ViewerPhoto { id: string; src: string; download: string; width: number; height: number }`
  - `createViewer(root: HTMLElement, photos: ViewerPhoto[], opts?: { start?: number; onChange?: (i: number) => void; keyboardTarget?: HTMLElement | Document }): { go(i: number): void; next(): void; prev(): void; index(): number; destroy(): void }`
  - Contrato de marcado dentro de `root`, que usan los Tasks 6 y 7: `[data-viewer-img]` (`<img>`), `[data-viewer-prev]`, `[data-viewer-next]`, `[data-viewer-counter]`, `[data-viewer-download]` (`<a>`).
  - Comportamiento:
    - `go(i)` actualiza `img.src`, `img.width/height` y `img.alt` (`Foto N de T`), además del contador (`N / T`) y el `href` de descarga.
    - Precarga `new Image().src` de la foto siguiente y de la anterior.
    - Llama `onChange`.
    - Escucha ← y → en `keyboardTarget` (por defecto `document`).
    - El swipe horizontal por pointer events tiene umbral de 40 px.
    - Con una sola foto, las flechas quedan con `hidden`.

- [ ] **Step 1: Tests que fallan.**
  - Casos de `wrapIndex` y de `indexFromHash`, los de arriba.
  - Con 3 fotos montadas en el DOM: arranca en `start: 0` con contador `1 / 3` y descarga en `photos[0].download`. Después de `prev()` el contador dice `3 / 3`. Después de un `keydown` `ArrowRight` en `document` dice `1 / 3`.
  - Un swipe con `pointerdown` en x=200 y `pointerup` en x=100 avanza una foto, y uno de 200 a 180 no cambia nada.
  - Con 1 foto: el contador dice `1 / 1`, `next()` deja el índice en 0 y las flechas tienen `hidden`.
  - `onChange` se llama con el índice nuevo.
  - `destroy()` saca los listeners: un `keydown` después de `destroy()` no cambia el índice.
- [ ] **Step 2: Correr** `pnpm test tests/viewer.test.ts`. Debe fallar.
- [ ] **Step 3: Implementar** `src/scripts/viewer.ts`.
- [ ] **Step 4: Correr** el mismo comando. Debe pasar.
- [ ] **Step 5: Commit.** `feat: add shared photo viewer controller`.

### Task 6: Embed `/embed/[type]/[year]`

**Files:**
- Create: `src/pages/embed/[type]/[year].astro`, `src/components/viewer-controls.astro`
- Test: `tests/build.test.ts` (corre sobre `dist/`)

**Interfaces:**
- Consumes: `getEvents`, `getPhotos`, `photosBaseUrl` (Task 4); `photoUrl`, `photoId`, `eventPath` (Task 2); `createViewer` (Task 5).
- Produces:
  - `getStaticPaths` a partir de `getEvents()`, con `params: { type, year }`.
  - `viewer-controls.astro` con flechas, contador y botón de descarga, usando el contrato de `data-viewer-*`. Lo reutiliza el Task 7.
  - Las fotos se pasan al cliente en `<script type="application/json" id="photos">` como `ViewerPhoto[]`: `src` es la URL `medium` y `download` la URL `original`.

- [ ] **Step 1: Test que falla.** `tests/build.test.ts` lee `dist/embed/conf/2025.html` y verifica:
  - Contiene `BoyaConf 2025`, `Descargar`, `Ver galería completa`, un `href` a `/conf/2025` con `target="_blank"` y el contador inicial `1 / 226`.
  - El JSON `#photos` tiene 226 entradas.
  - Ninguna URL de imagen en el HTML contiene `/original/`, salvo dentro del `href` de descarga y del JSON.
- [ ] **Step 2: Correr** `PUBLIC_PHOTOS_BASE_URL=https://example.r2.dev pnpm build && pnpm test tests/build.test.ts`. Debe fallar.
- [ ] **Step 3: Implementar** la página y el componente.
  - Layout: `html` y `body` al 100% del alto, sin scroll, con fondo del color del evento (`style="--event-color: #241909"`, `bg-(--event-color)`).
  - Arriba, el título en Manrope a la izquierda y el contador a la derecha. Al medio, la foto con `object-contain` y las flechas a los costados. Abajo, el enlace a la galería completa a la izquierda y el botón Descargar a la derecha en `bycd-green`.
  - La primera imagen se renderiza en el servidor con `fetchpriority="high"`.
  - El script del cliente crea el visor con `keyboardTarget: document`.
- [ ] **Step 4: Correr** el comando del Step 2. Debe pasar.
- [ ] **Step 5: Verificación manual.** Correr `PUBLIC_PHOTOS_BASE_URL=https://example.r2.dev pnpm preview` y meter `/embed/conf/2025` en un iframe de prueba de 100% × 512 (`dist/` no se commitea; sirve un HTML suelto en el scratchpad) a 1280 px y a 375 px de ancho. Las flechas, el contador y Descargar deben verse sin cortarse. Las imágenes no cargan porque el dominio es falso; eso es esperado.
- [ ] **Step 6: Commit.** `feat: add embeddable event carousel`.

### Task 7: Página del evento `/[type]/[year]`

**Files:**
- Create: `src/pages/[type]/[year].astro`, `src/components/photo-grid.astro`, `src/components/lightbox.astro`
- Modify: `tests/build.test.ts`

**Interfaces:**
- Consumes: lo mismo que el Task 6, más `viewer-controls.astro` e `indexFromHash`.
- Produces:
  - `photo-grid.astro` con props `{ photos: PhotoEntry[]; path: string; base: string }`. Cada celda es un `<a href="#<photoId>">` con un `<img>` `thumb`, `loading="lazy"`, `decoding="async"` y `width`/`height`.
  - `lightbox.astro`: un `<dialog>` que contiene `viewer-controls` y un botón "Cerrar".

- [ ] **Step 1: Tests que fallan** en `build.test.ts`, sobre `dist/conf/2025.html`:
  - Tiene 226 `<img` cuyo `src` contiene `/thumb/` y todas con `loading="lazy"`.
  - No hay ningún `<img` con `/original/` ni `/medium/` en el `src`.
  - Contiene `<dialog`.
  - El título `BoyaConf 2025` está en un `<h1>`.
- [ ] **Step 2: Correr** el build y el test. Debe fallar.
- [ ] **Step 3: Implementar.**
  - Encabezado con `OutlinedTitle` y `h1`, más la fecha y el número de fotos.
  - Grilla responsive: 2 columnas en móvil, 3 en `sm` y 4 en `lg`, con celdas `aspect-square` y `object-cover`, redondeadas.
  - Al hacer click en una celda (o al cargar con un hash válido) se abre el `<dialog>` con `showModal()` y el visor en ese índice, y `onChange` actualiza el hash con `history.replaceState`.
  - Esc cierra (comportamiento nativo de `<dialog>`), igual que el click en el backdrop; al cerrar se limpia el hash.
  - Con un hash inválido no se abre nada.
- [ ] **Step 4: Correr** el build y el test. Debe pasar.
- [ ] **Step 5: Verificación manual** en `pnpm preview`:
  - Abrir `/conf/2025#IMG_6030` abre el visor en esa foto.
  - `/conf/2025#no-existe` no abre nada y la consola queda sin errores.
  - Esc cierra el visor.
- [ ] **Step 6: Commit.** `feat: add event page with grid and lightbox`.

### Task 8: Portada y headers de Cloudflare Pages

**Files:**
- Modify: `src/pages/index.astro`
- Create: `src/components/event-card.astro`, `public/_headers`, `README.md`
- Modify: `tests/build.test.ts`

**Interfaces:**
- Consumes: `getEvents`, `getPhotos`, `photosBaseUrl`, `photoUrl`.

- [ ] **Step 1: Tests que fallan.**
  - `dist/index.html` enlaza a `/conf/2025` y muestra `BoyaConf 2025` y `226 fotos`.
  - `dist/_headers` contiene un bloque `/embed/*` con `Content-Security-Policy: frame-ancestors 'self' https://boyaca-dev.org https://*.boyaca-dev.org https://boyaconf.com https://*.boyaconf.com https://*.vercel.app` y sin `X-Frame-Options`, y un bloque `/*` con `X-Frame-Options: DENY`.
- [ ] **Step 2: Correr** el build y el test. Debe fallar.
- [ ] **Step 3: Implementar.**
  - Portada con un encabezado "Galería" de Boyacá Dev y tarjetas de `event-card` (portada `thumb`, título, fecha, número de fotos y color del evento).
  - `public/_headers`. Cloudflare Pages combina los bloques que coinciden, así que `/embed/*` debe quitar `X-Frame-Options` con `! X-Frame-Options`. En el bloque `/*` van los headers de seguridad de `../website/vercel.json` que aplican a un sitio estático: `X-Content-Type-Options`, `Referrer-Policy`, `Strict-Transport-Security`, `Permissions-Policy` y `X-Frame-Options: DENY`.
  - `README.md`: cómo agregar un evento (`photos/<tipo>/<año>`, `pnpm photos <tipo>/<año>`, la entrada en `events.ts`), las variables de entorno y la configuración de Cloudflare Pages (comando de build `pnpm build`, salida `dist`, variable `PUBLIC_PHOTOS_BASE_URL`).
- [ ] **Step 4: Correr** el build y el test. Debe pasar.
- [ ] **Step 5: Commit.** `feat: add home page and Cloudflare Pages headers`.

### Task 9: Subir BoyaConf 2025 a R2 y desplegar en Cloudflare Pages

Requiere a la persona con acceso a Cloudflare.

- [ ] **Step 1: Pedirle a la persona** que cree el bucket en R2, active el "Public Development URL" (`pub-<hash>.r2.dev`) y cree un API token de R2 con permiso de lectura y escritura sobre ese bucket.
- [ ] **Step 2: Credenciales.** Pedir cada valor con `se secret request` (timeout de 10 minutos o más) y escribirlos en `.env`. Nunca se piden por el chat ni se imprimen.
- [ ] **Step 3: Subir.** Correr `pnpm photos conf/2025`. Debe imprimir `226 fotos: 226 subidas, 0 ya estaban`. Al correrlo de nuevo debe imprimir `226 fotos: 0 subidas, 226 ya estaban`.
- [ ] **Step 4: Verificar las cabeceras en R2.**
  - `curl -sI <base>/conf/2025/original/IMG_6030.jpg` debe incluir `content-disposition: attachment; filename="boyaconf-2025-IMG_6030.jpg"` y `cache-control: public, max-age=31536000, immutable`.
  - `curl -sI <base>/conf/2025/thumb/IMG_6030.webp` debe responder 200 con `content-type: image/webp`.
- [ ] **Step 5: Revisar el diff** de `src/data/photos/conf-2025.json` contra el del Task 4 Step 6. Debe tener las mismas 226 entradas y las mismas dimensiones; si cambia algo, se revisa. Commit: `chore: sync BoyaConf 2025 photos to R2`.
- [ ] **Step 6: Desplegar.** Hacer push de `feat/astro-gallery`. La persona conecta el repo a Cloudflare Pages con build `pnpm build`, salida `dist`, `PUBLIC_PHOTOS_BASE_URL` = URL `r2.dev` y rama de producción `feat/astro-gallery`. Verificar en `https://<proyecto>.pages.dev`:
  - La portada, `/conf/2025` y `/embed/conf/2025` cargan con fotos reales.
  - Descargar baja el archivo con el nombre correcto.
  - `curl -sI https://<proyecto>.pages.dev/embed/conf/2025` trae el CSP con `frame-ancestors` y no trae `X-Frame-Options`.

### Task 10: Cambiar la web y apagar GitHub Pages

Repo `../website`, en un PR aparte.

- [ ] **Step 1: Rama en `../website`.** Leer primero `se instructions worktree`.
- [ ] **Step 2: Apuntar las páginas al embed nuevo.** En `src/content/conf/2025/details.json` y `src/content/conf/2026/details.json`, `gallery.photos` pasa a ser `https://<proyecto>.pages.dev/embed/conf/2025`. En `vercel.json`, agregar `https://<proyecto>.pages.dev` a `frame-src` (`embedr.flickr.com` se queda, porque 2019 y 2024 siguen en Flickr).
- [ ] **Step 3: Verificar.** `pnpm build` en `../website` debe pasar. En el preview de Vercel del PR, `/conf/2025` y `/conf/2026` deben mostrar el carrusel nuevo en "Revive el evento" / "Esto es lo que te espera", con flechas y Descargar funcionando. Hacer click en Descargar **dentro del iframe real**: Descargar abre en pestaña nueva (`target="_blank"`) justamente para que el `frame-src` de la web no bloquee la navegación a `r2.dev`; confirmar que baja el archivo.
- [ ] **Step 4: Commit y PR,** solo cuando la persona lo pida. Mensaje: `feat: use own photo gallery embed for BoyaConf 2025`.
- [ ] **Step 5: Cerrar en `gallery`**, después de mergear la web y con la confirmación de la persona:
  - Desactivar GitHub Pages: `gh api -X DELETE repos/boyaca-dev/gallery/pages`.
  - Mergear `feat/astro-gallery` a `master`.
  - Cambiar la rama de producción de Cloudflare Pages a `master`.
  - Verificar que `https://<proyecto>.pages.dev` sigue sirviendo lo mismo.
