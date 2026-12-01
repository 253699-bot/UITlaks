# UI Talks CMS (cms-view)

CMS propio de UI Talks en **React 19 + TypeScript + Vite**, con la misma arquitectura **MVVM por módulos**
del repo de la materia `cms-view` (`model / service / view / viewmodel`). Strapi queda como backend headless.

| Ruta | Módulo | Qué hace |
|---|---|---|
| `#/` | `landing` | Landing pública del CMS. Su texto se edita desde el propio CMS (tipo `landing-cms`). Tiene la baliza de métricas. |
| `#/login` | `auth` | Entrada con un API token de Strapi de acceso total (se guarda solo en la pestaña). |
| `#/dashboard` | `dashboard` | Métricas de navegación: visitas, únicos, permanencia, rebote, tráfico por sitio, retención, origen, dispositivos y ranking de páginas. |
| `#/contenido` | `content` | Administra el **blog** (artículos: borrador, publicar, despublicar, archivar, eliminar), la **landing del blog**, **Sobre mí**, **Producto** y la **landing del CMS**. |

```
src/
  core/       AppShell, rutas por hash, tema y sesión
  shared/     cliente REST de Strapi, formato, Markdown seguro, tokens.css
  landing/    landing pública del CMS
  auth/       inicio de sesión con token
  dashboard/  tablero de métricas (estilo metrics-navigation)
  content/    edición de contenido
```

## Métricas (estilo metrics-navigation)

Strapi expone las rutas en `src/api/page-view` del repositorio [UITalks-API](https://github.com/253699-bot/UITalks-API):

- `GET /api/metrics/beacon.js`: baliza sin cookies. Sesión en `sessionStorage`, visitante = hash diario
  de IP + navegador con sal (no se guarda la IP). Registra vistas, cambios de `#hash` y tiempo visible.
- `POST /api/metrics/collect`: ingesta pública y validada.
- `GET /api/metrics/summary?period=1d|1w|1m|3m`: resumen para el dashboard (requiere token).
- `GET /api/metrics/documents/:id`: mismo contrato REST que `metrics-navigation`
  (`views_total`, `unique_visitors`, `avg_dwell_time_sec`, `bounce_rate_bp`, `post_lifecycle_stage`).

Los bots y agentes de IA se detectan por *user agent* y se excluyen de las métricas.

## Desarrollo

```sh
cp .env.example .env.local   # VITE_STRAPI_URL y VITE_BLOG_URL
npm install
npm run dev                  # http://localhost:5173
npm run build && npm run lint && npm test
```

Strapi debe estar corriendo (`cd ../cms && npm run start`). Para entrar, crea un API token **Full access**
en Strapi (Settings → API Tokens).
