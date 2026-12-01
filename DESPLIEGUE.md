# UI Talks: publicar Strapi y el blog

## Dos repositorios

| Repositorio | Qué contiene | Dónde se despliega |
|---|---|---|
| [`253699-bot/UITlaks`](https://github.com/253699-bot/UITlaks) | Frontend: blog Quarto, landings y `cms-view` | Vercel (dos proyectos) |
| [`253699-bot/UITalks-API`](https://github.com/253699-bot/UITalks-API) | API del CMS (Strapi), `render.yaml` y `assets-cms/` | Render |

Las rutas `cms/...` de abajo ahora están en la raíz de UITalks-API (por ejemplo `cms/config/server.js` es `config/server.js`).

Arquitectura final:

```
Panel Strapi (Render)  ->  API de Strapi  ->  Vercel corre sync-cms-content.mjs + Quarto  ->  sitio estático
        |                                          ^
        +-- Webhook al publicar --------------------+  (Deploy Hook de Vercel)
Base de datos: Neon (PostgreSQL)    Imágenes: Cloudinary
```

Todo es gratis. El único detalle: en Render gratis el CMS se duerme tras 15 minutos sin uso
y tarda cerca de un minuto en despertar. El build de Vercel ya lo despierta solo.

## Archivos nuevos o cambiados (carpeta `deploy/`)

| Archivo | Para qué |
|---|---|
| `render.yaml` (en UITalks-API) | Crea el servicio de Strapi en Render con un clic (Blueprint). |
| `vercel.json` y `.vercelignore` | Configuran el build de Vercel sin tocar el panel. |
| `scripts/vercel-build.sh` | Despierta Strapi antes de sincronizar; corrige un hash de Quarto para ARM. |
| `cms/config/server.js` | URL pública y confianza en el proxy HTTPS de Render. |
| `cms/config/plugins.js` | Usa Cloudinary en producción y la carpeta local en tu equipo. |
| `cms/config/middlewares.js` | Permite ver las imágenes de Cloudinary en el panel. |
| `cms/package.json` y `package-lock.json` | Agregan `@strapi/provider-upload-cloudinary` 5.59.0. |
| `cms/.gitignore` | Deja versionar `cms/build`, el panel ya compilado. |

Por qué se sube `cms/build`: compilar el panel necesita unos 2 GB de memoria y el plan gratis
de Render tiene 512 MB. Strapi ya compilado usa unos 200 MB. Si cambias algo del panel
(`cms/src/admin`), corre `npm.cmd run build` en `cms` y vuelve a subir `cms/build`.

Importante: `npm.cmd run develop` borra cms/build al arrancar. Para editar contenido en local usa `npm.cmd run start` (el panel compilado), o vuelve a correr `npm.cmd run build` antes de hacer commit.

## Pasos

### 1. En tu computadora
1. Copiar los archivos de `deploy/` a `UITalks-Local` (lo hago yo si conectas la computadora).
2. En `cms`: `npm.cmd install` y luego `npm.cmd run build`.
3. Commit y `git push origin main`.

### 2. Neon (base de datos)
1. Crea un proyecto llamado `uitalks`, región **US East**.
2. En **Connect**, copia la *connection string* (empieza con `postgresql://`). Es tu `DATABASE_URL`.

### 3. Cloudinary (imágenes)
1. En **Settings > API Keys** anota: *Cloud name*, *API Key* y *API Secret*.

### 4. Render (Strapi)
1. **New > Blueprint**, conecta GitHub y elige `253699-bot/UITalks-API`. Render lee `render.yaml`.
2. Llena los valores que pide:
   - `PUBLIC_URL`: `https://uitalks-cms.onrender.com` (o la URL que Render te asigne).
   - `DATABASE_URL`: la de Neon.
   - `CLOUDINARY_NAME`, `CLOUDINARY_KEY`, `CLOUDINARY_SECRET`.
3. **Apply**. Cuando termine, abre `https://uitalks-cms.onrender.com/admin` y crea tu
   cuenta de administradora (la de producción es nueva, distinta a la local).

### 5. Pasar tu contenido local a producción
1. En el Strapi de Render: **Settings > Transfer Tokens > Create**, tipo **Push**, duración 7 días.
2. En tu computadora, en `cms` (con el Strapi local apagado):
   ```
   npm.cmd run strapi -- transfer --to https://uitalks-cms.onrender.com/admin
   ```
   Pega el token cuando lo pida y confirma. Copia posts, categorías, landings, configuración
   e imágenes (las imágenes terminan en Cloudinary).
3. Revisa en el panel de Render que estén los posts y las imágenes. Si alguna imagen no pasó,
   súbela de nuevo desde la biblioteca multimedia de producción.
4. Las cuentas de administración y los API tokens no se copian: por eso se crean aparte.

### 6. Token de lectura para Vercel
En el Strapi de Render: **Settings > API Tokens > Create**, nombre `vercel-build`,
duración Unlimited, tipo **Read-only**. Cópialo para el paso 7. No lo pegues en el chat.

### 7. Vercel (sitio)
1. **Add New > Project**, importa `253699-bot/UITlaks`.
2. La configuración del build sale sola de `vercel.json`.
3. En **Environment Variables** agrega:
   - `STRAPI_URL` = `https://uitalks-cms.onrender.com`
   - `STRAPI_READ_TOKEN` = el token del paso 6
4. **Deploy**. El sitio queda en `https://<proyecto>.vercel.app`.

### 8. Reconstruir el sitio al publicar
1. Vercel: **Settings > Git > Deploy Hooks**, nombre `strapi`, rama `main`. Copia la URL.
2. Strapi (Render): **Settings > Webhooks > Create**, nombre `Vercel`, URL = la del Deploy Hook,
   eventos: Entry (create, update, delete, publish, unpublish) y Media (create, update, delete).
3. Guarda y presiona **Trigger** para probar: en Vercel debe empezar un deploy nuevo.

### 9. Prueba final (para la demo)
1. Edita un post en el panel de Render y presiona **Publish**.
2. En Vercel aparece un deploy nuevo; en uno o dos minutos el cambio se ve en el sitio.
3. Repite con Sobre mí y con el UI Talks Kit.

## Parte 2: CMS propio (cms-view) y dashboard de métricas

Esta parte sigue los repos de la materia: `cms-view` (React + TypeScript con MVVM),
`static-sites-generator` (Quarto como motor estático) y `metrics-navigation` (baliza + API de métricas).

```
Blog Quarto (Vercel) ──beacon.js──┐
Landing del CMS (Vercel) ─────────┼──> Strapi /api/metrics/collect ──> tabla page_views (Neon)
                                  │
cms-view (Vercel) ── token ──> Strapi /api/metrics/summary  → Dashboard
                         └──> Strapi /api/posts, /api/blog-settings, ... → Contenido
```

### 10. Subir los cambios
1. En `UITalks-Local`, revisa la rama `feature/cms-view-metricas` y súbela:
   `git push -u origin feature/cms-view-metricas`. Luego haz merge a `main` (o abre un PR).
2. Render vuelve a desplegar Strapi solo. **No hace falta recompilar `cms/build`**: no se tocó el panel.
3. En Render, si el servicio ya existía, agrega la variable `METRICS_SALT` con un valor aleatorio largo
   (Environment > Add). Si no la pones, se usa la primera de `APP_KEYS`.

### 11. Token de acceso total para cms-view
En el Strapi de Render: **Settings > API Tokens > Create**, nombre `cms-view`, tipo **Full access**,
duración la que prefieras. Este token es la "contraseña" del CMS: guárdalo tú, no lo subas a Git ni lo
pegues en el chat. El token `vercel-build` sigue siendo de solo lectura.

### 12. Vercel: segundo proyecto para cms-view
1. **Add New > Project**, importa otra vez `253699-bot/UITlaks`.
2. **Root Directory**: `cms-view`. Framework: Vite (sale solo de `cms-view/vercel.json`).
3. Variables de entorno:
   - `VITE_STRAPI_URL` = `https://uitalks-cms.onrender.com`
   - `VITE_BLOG_URL` = `https://uitalks-blog.vercel.app`
4. **Deploy**. Por ejemplo, queda en `https://uitalks-cms-view.vercel.app`.
5. Abre la landing del CMS, presiona **Entrar al panel** y pega el token del paso 11.

### 13. Reconstruir el blog para instalar la baliza
El script de sincronización ahora agrega `beacon.js` a todas las páginas del blog.
Haz un redeploy del proyecto del blog en Vercel (o publica cualquier cambio en Strapi).

### 14. Prueba final de métricas
1. Abre el blog, un artículo, Sobre mí y Producto desde tu celular y tu computadora.
2. En cms-view > Dashboard elige **24 h**: deben aparecer las visitas por sitio, la permanencia
   y el ranking. Las visitas de bots (y de navegadores automatizados) se cuentan aparte.
3. En cms-view > Contenido > Landing del CMS cambia el título, presiona **Publicar** y recarga la landing.
