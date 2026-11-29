# Galería de fotos de Boyacá Dev (Astro + R2): diseño

Fecha: 2026-11-29
Repo: `boyaca-dev/gallery` (este). Repo hermano relacionado: `boyaca-dev/website` (`../website`).

## Intención y porqué

Hoy la página de cada evento en boyaca-dev.org (sección "Revive el evento") muestra las fotos con un
iframe de Flickr (`embedr.flickr.com/photosets/...`). Queremos reemplazarlo por una galería propia:

- con la **marca de Boyacá Dev** (no la de Flickr), para que todo hable el mismo idioma visual que la web;
- con las fotos en **nuestro bucket de Cloudflare R2**, separadas por evento, sin depender de Flickr;
- donde lo más importante para quien la mira es **pasar las fotos con flechas y descargar la original**.

Además del embed, la galería tiene su propio sitio (portada con eventos + página completa por evento),
inspirado en https://gallery.jsconf.cl/ en estructura, pero con la marca de Boyacá Dev.

La razón de hacerlo en Astro es centralizar: misma tecnología, misma marca y misma configuración que
`../website`, para que quien mantiene la web pueda mantener la galería.

## Objetivos

1. **Embed por evento** que se pueda poner en un `<iframe>` exactamente donde hoy va el de Flickr
   (100% de ancho, 512 px de alto, bordes redondeados lo pone la web). Debe tener:
   - flechas anterior/siguiente, también con teclado (← →) y swipe en móvil;
   - botón **Descargar** que baja el archivo original;
   - nombre del evento y contador (`12 / 226`);
   - enlace "Ver galería completa" que abre la página del evento en una pestaña nueva.
2. **Página completa por evento**: grilla de miniaturas + visor a pantalla completa con flechas,
   teclado, swipe, cerrar con Esc / click fuera, y botón Descargar.
3. **Portada**: tarjetas de los eventos que tienen fotos.
4. **Pipeline de fotos**: un comando que toma una carpeta local de fotos de un evento, genera los
   tamaños, los sube a R2 y deja en el repo el listado de fotos que el sitio usa para construirse.
5. Versión inicial con **un solo evento: BoyaConf 2025** (las 226 fotos de `boyaconf-2025/`).

## No-objetivos (por ahora)

- Migrar los álbumes que hoy viven en Flickr (2019, 2024, 2026, meetups, express).
- Subir fotos desde una interfaz web o un CMS. Agregar un evento es correr un comando.
- Búsqueda, filtros, reconocimiento de caras, créditos por foto.
- Reescribir el historial de git para sacar las 872 MB ya commiteadas (operación destructiva; se
  decide aparte).

## Anti-objetivos (sería un fracaso aunque "funcione")

- Que la grilla o el carrusel carguen las fotos originales (4–9 MB cada una).
- Que el embed sea más pesado o más lento que el de Flickr.
- Que el look se sienta ajeno a boyaca-dev.org.
- Que el botón Descargar abra la foto en el navegador en vez de descargarla.

## Restricciones y hechos encontrados

- `../website` es Astro 7 + Tailwind 4 (`@tailwindcss/vite`) + pnpm, desplegado en **Vercel**,
  alias `@/*` → `src/*`. Tiene `sharp` como dependencia. No tiene configuración de Claude
  (`CLAUDE.md`, `.claude/`), así que no hay nada de eso que traer.
- Marca (en `../website/src/styles/global.css` y `public/fonts/`):
  - Fuentes: Inter (`InterVariable.woff2`) para texto, Manrope (`ManropeVariable.woff2`) para títulos.
  - Colores: `bycd #00202b`, `bycd-green #22C68D`, `bycd-red #F43F5E`, `bycd-orange #F97316`,
    `bycd-yellow #EAB308`; por tipo de evento `--color-conf #2B182F`, `--color-express #00202b`,
    `--color-meetup #102E23`. Cada evento tiene además su `color` en `details.json`
    (BoyaConf 2025: `#241909`).
  - Componente `OutlinedTitle` y utilidades `logo-clip` / `logo-mask` (forma del logo).
- La web renderiza el embed en `src/components/event/gallery-section.astro` como
  `<iframe src={gallery.photos} width="100%" height="512" ...>`, y `gallery.photos` sale de
  `src/content/<tipo>/<año>/details.json` (`gallery.photos`, validado como `z.url()`).
  Cambiar a la galería propia = cambiar esa URL.
- `../website/vercel.json` manda `X-Frame-Options: DENY` y un CSP con `frame-src` que hoy permite
  `embedr.flickr.com`. Hay que agregar el dominio de la galería ahí.
- Las fotos originales están en otro origen (R2), así que el atributo `download` de `<a>` **no
  funciona** (los navegadores lo ignoran entre orígenes). La descarga debe forzarse con el header
  `Content-Disposition: attachment` en el objeto original de R2.
- El DNS de `boyaca-dev.org` está en **Porkbun**, no en Cloudflare. Un dominio propio para un bucket
  R2 exige que la zona esté en Cloudflare. Ver "Pendiente de decidir".
- Las fotos actuales son todas `.jpg`, de cámara; pueden traer orientación EXIF.

## Enfoques considerados

1. **Astro + script de Node, en este repo (elegido).** Mismo stack que la web: se copian tokens de
   marca, fuentes y configuración. Un script con `sharp` genera tamaños y sube a R2; Astro genera
   portada, páginas y embeds estáticos.
2. **Extender el script de Python actual.** Lo más rápido desde lo que existe, pero la marca se
   copia a mano en HTML suelto y no comparte nada con la web. Descartado por ir contra la idea de
   centralizar.
3. **Next.js + CMS (como gallery.jsconf.cl).** Permite subir fotos sin código, pero es demasiado
   para pocos eventos al año y no es el stack de la web. Descartado.

## Diseño

### Estructura de URLs

Mismas rutas que la web, para que sea obvio qué embed va con qué evento:

| Ruta | Qué es |
|------|--------|
| `/` | Portada: tarjetas de eventos con fotos |
| `/conf/2025` | Página completa del evento: grilla + visor |
| `/embed/conf/2025` | Carrusel para iframe |

Versión 1: el dominio que da Cloudflare Pages (`<proyecto>.pages.dev`). Más adelante se puede
agregar `galeria.boyaca-dev.org` con un CNAME en Porkbun, sin mover el DNS.

### Fotos: carpetas locales y R2

- Fuente local: `photos/<tipo>/<año>/*.jpg` (ej. `photos/conf/2025/`). La carpeta `photos/` va en
  `.gitignore`; las fotos dejan de vivir en git. `boyaconf-2025/` se mueve a `photos/conf/2025/` y
  se saca del índice de git (sin tocar el historial).
- En R2, por evento, tres variantes con el mismo nombre base:
  - `conf/2025/original/IMG_6030.jpg`: archivo original intacto, con
    `Content-Disposition: attachment; filename="boyaconf-2025-IMG_6030.jpg"`.
  - `conf/2025/medium/IMG_6030.webp`: ~1600 px de lado mayor, para carrusel y visor.
  - `conf/2025/thumb/IMG_6030.webp`: ~480 px de lado mayor, para la grilla.
- Todas las variantes con `Cache-Control: public, max-age=31536000, immutable`.
- Las variantes se generan aplicando la orientación EXIF (`sharp().rotate()`), y se guarda el ancho y
  alto resultantes.

### Script `pnpm photos <tipo>/<año>`

1. Lee `photos/<tipo>/<año>/`, filtra imágenes, ordena por nombre.
2. Por cada foto: genera `medium` y `thumb`, sube las tres variantes a R2 por la API S3
   (`@aws-sdk/client-s3`, endpoint `https://<account>.r2.cloudflarestorage.com`). Si el objeto ya
   existe con el mismo tamaño, lo salta (se puede correr de nuevo sin volver a subir todo).
3. Escribe `src/data/photos/<tipo>-<año>.json` con la lista `[{ name, width, height }]`. Este
   archivo **sí** se commitea: el sitio se construye solo con él, sin acceso a R2.
4. Credenciales por variables de entorno en `.env` (ignorado por git): `R2_ACCOUNT_ID`,
   `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`. La URL pública de las fotos va en
   `PUBLIC_PHOTOS_BASE_URL` y la usa el sitio al construir.

**URL pública de las fotos, versión 1:** el dominio público de desarrollo del bucket
(`https://pub-<hash>.r2.dev`). Cloudflare le pone límite de tráfico y no lo recomienda para
producción, pero alcanza para el tráfico de la galería en esta etapa. Como la URL sale de
`PUBLIC_PHOTOS_BASE_URL`, pasar después a `fotos.boyaca-dev.org` (que sí exige mover el DNS a
Cloudflare) es cambiar una variable y volver a construir, sin tocar código ni volver a subir fotos.

### Metadatos de eventos

`src/data/events.ts` escrito a mano, una entrada por evento con fotos: `type` (`conf`), `year`
(`2025`), `title` (`BoyaConf 2025`), `date` legible, `color` (el mismo `color` del `details.json` de
la web) y la portada (nombre de una foto del listado). Se agregan eventos a mano; no se lee
`../website` en tiempo de build para no acoplar los dos repos.

### Embed (`/embed/<tipo>/<año>`)

```
┌──────────────────────────────────────────────┐
│ BoyaConf 2025                    12 / 226    │
│                                              │
│ ‹              [ foto medium ]             › │
│                                              │
│ Ver galería completa ↗          ⬇ Descargar  │
└──────────────────────────────────────────────┘
```

- Ocupa el 100% del iframe (ancho y alto); fondo oscuro con el color del evento; la foto con
  `object-fit: contain`.
- Carga solo la foto actual y precarga la siguiente y la anterior. Nada de cargar las 226.
- Flechas, teclado (cuando el iframe tiene foco), swipe táctil; da la vuelta al final.
- "Descargar" apunta al `original` en R2.
- "Ver galería completa" abre `/<tipo>/<año>` con `target="_blank"`.
- JS mínimo, sin framework (script de Astro en el cliente).

### Página del evento (`/<tipo>/<año>`)

- Encabezado con el nombre del evento con el estilo de títulos de la web (Manrope, `OutlinedTitle`
  si aplica).
- Grilla responsive de miniaturas (`thumb`) con `loading="lazy"` y `width`/`height` para que no salte.
- Visor a pantalla completa con `medium`, mismos controles que el embed, Esc / click fuera para
  cerrar. La URL refleja la foto abierta (ej. `#IMG_6030`) para poder compartir una foto.

### Portada (`/`)

Tarjetas de eventos (portada `thumb`, nombre, fecha, número de fotos) con el color del evento,
enlazando a `/<tipo>/<año>`. Con un solo evento al inicio igual se muestra como lista.

### Marca y configuración traída de `../website`

- Copiar: `public/fonts/InterVariable.woff2`, `public/fonts/ManropeVariable.woff2`, los `@font-face`,
  el bloque `@theme` de colores/fuentes y las utilidades que se usen de `global.css`;
  `OutlinedTitle` si se usa; `tsconfig.json` (alias `@/*`); `.gitignore` como base;
  `pnpm-workspace.yaml` (`allowBuilds` para `sharp` y `esbuild`).
- Mismas versiones mayores que la web: Astro 7, Tailwind 4, pnpm.
- Sitio 100% estático (sin adapter de servidor).

### Hosting y seguridad

- Sitio en **Cloudflare Pages**, conectado al repo de GitHub. Se eligió en vez de Vercel porque el
  equipo tiene acceso a Cloudflare (R2) y no a Vercel. Pages genera un preview por cada rama que se
  sube y deja elegir cuál es la rama de producción, así que la rama de trabajo se puede publicar sin
  tocar `master` ni GitHub Pages.
- Headers en `public/_headers` (formato de Cloudflare Pages): mismos headers de seguridad que la web,
  **excepto** en `/embed/*`, donde no va `X-Frame-Options` y el CSP usa
  `frame-ancestors 'self' https://boyaca-dev.org https://*.boyaca-dev.org https://boyaconf.com https://*.boyaconf.com https://*.vercel.app`.
  `*.vercel.app` está para poder probar el cambio de la web en sus previews de Vercel; el riesgo es
  bajo porque el embed solo muestra fotos públicas y un enlace de descarga. El resto del sitio
  mantiene `X-Frame-Options: DENY`. `img-src` debe permitir el dominio de las fotos.

### Sitio viejo en GitHub Pages

Hoy `https://boyaca-dev.github.io/gallery/` sirve el `index.html` de `master` (build legacy desde la
raíz). Al pasar a Astro, `index.html`, `generate_gallery.py` y `boyaconf-2025/` se eliminan del repo.
Orden: el trabajo se hace en una rama; Cloudflare Pages publica esa rama (preview o como rama de
producción) y ahí se valida; **después** se desactiva GitHub Pages del repo, se mergea a `master` y
se pasa la rama de producción de Pages a `master`. Así el sitio viejo nunca queda roto ni sirviendo
el código fuente de Astro.

### Cambio en `../website` (PR aparte, después de desplegar la galería)

- `src/content/conf/2025/details.json`: `gallery.photos` → `https://<dominio-galería>/embed/conf/2025`.
- `src/content/conf/2026/details.json`: `gallery.photos` → la misma URL (hoy apunta al álbum de 2025
  en Flickr, bajo "Esto es lo que te espera").
- `vercel.json`: agregar `https://<dominio-galería>` a `frame-src`.
- No hace falta tocar `gallery-section.astro`.

## Decisiones ya tomadas con el equipo

- Enfoque 1 (Astro + script de Node), en este repo.
- Seguir la marca de Boyacá Dev, no el look de JSConf.
- Lo importante del embed: flechas y descargar.
- Fotos en Cloudflare R2, separadas por evento.
- Versión inicial solo con BoyaConf 2025; no migrar Flickr todavía.
- Versión 1 sin mover el DNS: fotos en `*.r2.dev`, sitio en `*.pages.dev`.
- La página de BoyaConf 2026 también usa el embed nuevo de 2025.
- Quien tiene acceso a R2 crea el bucket y las credenciales; no hay acceso a Vercel.

## Decisiones mías (revisables)

- Rutas espejo de la web (`/conf/2025`, `/embed/conf/2025`).
- Tamaños `medium` ~1600 px y `thumb` ~480 px en WebP.
- Metadatos de eventos a mano en `src/data/events.ts`, sin leer `../website`.
- Las fotos salen del índice de git pero el historial no se toca.
- Nombre de descarga `boyaconf-2025-IMG_6030.jpg`.
- `frame-ancestors` incluye `boyaconf.com` y `*.vercel.app` (previews).
- Se eliminan `index.html` y `generate_gallery.py`; GitHub Pages se desactiva después de que la
  galería nueva esté en línea y antes de mergear a `master`.

## Para después de la versión 1

- Mover el DNS de `boyaca-dev.org` a Cloudflare y servir las fotos en `fotos.boyaca-dev.org`
  (sin el límite de `r2.dev`).
- `galeria.boyaca-dev.org` para el sitio (CNAME en Porkbun o en Cloudflare, según lo anterior).
- Migrar los álbumes de Flickr.

## Queda a criterio de quien construya

- Librerías de UI para el carrusel/visor (o ninguna), animaciones y detalles visuales finos dentro
  de la marca.
- Calidad WebP exacta y concurrencia de subida.
- Estructura interna de componentes.
