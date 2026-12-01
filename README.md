# UI Talks

UI Talks conserva Quarto como generador estático y Strapi 5.59.0 como CMS central. El mismo sitio publica tres experiencias en rutas separadas:

- Blog: `/`, `/articulos.html`
- Landing profesional: `/sobre-mi.html`
- Landing de producto: `/producto.html`

Las páginas reciben el contenido publicado de Strapi antes de cada compilación. Los modelos de contenido y el panel están en `cms/`.

## Arquitectura según los repos de la materia

| Repo de ejemplo | En UI Talks |
|---|---|
| `cms-view` (React + TS, MVVM) | [`cms-view/`](./cms-view/README.md): landing del CMS, login, contenido y dashboard. |
| `static-sites-generator` (Astro/Hugo/**Quarto**) | Quarto compila el blog con el contenido publicado (`scripts/sync-cms-content.mjs`). |
| `metrics-navigation` (beacon + API de métricas) | `cms/src/api/page-view`: `beacon.js`, `/api/metrics/collect`, `/summary` y `/documents/:id`. |

Las cuatro piezas: **landing del blog** (`/`), **blog** (`/articulos.html`), **landing del CMS** (`cms-view`, ruta `#/`)
y el **CMS** que las administra con su **dashboard de métricas**. Despliegue paso a paso: [`DESPLIEGUE.md`](./DESPLIEGUE.md).

## Desarrollo local

Requisitos: Node.js 20 o posterior, npm, Quarto CLI y Git.

1. Inicia Strapi desde `cms/` con `npm run develop`.
2. Entra a `http://localhost:1337/admin` y administra los contenidos desde el Content Manager. La portada del panel incluye accesos rápidos y el recuento de posts publicados y borradores.
3. Configura un token de API de solo lectura en Strapi y las variables `STRAPI_URL` y `STRAPI_READ_TOKEN` en `cms/.env`.
4. Ejecuta `quarto render` desde la raíz para generar `_site/`.

No reemplaces un `cms/.env` existente al copiar `cms/.env.example`. Usa un token de lectura para la compilación; nunca uses un token de administrador. Los secretos se leen durante la compilación y no se copian al navegador ni al sitio generado.

Las APIs fuerzan respuestas publicadas para las páginas públicas. Posts archivados también quedan fuera de la salida. Los roles públicos de Strapi no necesitan permisos de lectura. El panel usa la autenticación y los permisos de administrador de Strapi.

Los tipos únicos **Blog settings** y **Landing de producto** deben guardarse y publicarse una vez desde Content Manager antes de mostrar su contenido en el sitio. El blog conserva su contenido cuando no existe configuración publicada; la landing de producto muestra que su información está pendiente, sin presentar datos inventados.

## Verificación local

```sh
node --test scripts/sync-cms-content.test.mjs
npm --prefix cms run build
quarto render
```

La sincronización falla si no puede autenticarse o si Strapi devuelve una respuesta incompleta. No conserva silenciosamente contenido antiguo en `_generated/`.

## Vercel y actualización del contenido

En Vercel, usa **Framework Preset: Other**, comando de compilación `bash scripts/vercel-build.sh` y directorio de salida `_site`. No hace falta un comando de instalación de Node. El script instala Quarto 1.12.0 desde la distribución oficial, valida su SHA-256 y luego renderiza el proyecto. Configura `STRAPI_URL` y `STRAPI_READ_TOKEN` como variables privadas de compilación en **Production** y, si corresponde, en **Preview**. El token debe ser de solo lectura.

Para reconstruir el sitio tras una publicación:

1. En Vercel, abre **Project → Settings → Git → Deploy Hooks**, crea un hook con la rama de producción y copia la URL.
2. En Strapi, abre **Settings → Global settings → Webhooks → Create new webhook**. Pega esa URL y selecciona `entry.create`, `entry.update`, `entry.delete`, `entry.publish`, `entry.unpublish` y los eventos de medios `media.create`, `media.update`, `media.delete`.
3. Guarda la URL solo en Strapi. Cualquiera que la tenga puede iniciar una compilación, así que no la guardes en Git, el CMS exportado, el frontend ni registros de consola.
4. Publica una actualización de prueba y comprueba en **Vercel → Deployments** que el hook inicia una compilación de producción y que esta consulta el CMS.

El código de compilación está preparado, pero el webhook y las variables de Vercel/Strapi requieren acceso a sus paneles. No se conectó ningún servicio externo ni se realizó un despliegue.

## Persistencia del CMS

SQLite en `cms/.tmp/data.db` es para desarrollo local; ese directorio está ignorado por Git. Strapi debe alojarse por separado de la página estática, en un servicio Node que mantenga el proceso activo, con PostgreSQL administrado y almacenamiento persistente para las imágenes. `cms/config/database.js` ya permite seleccionar PostgreSQL; el paquete `pg` está disponible para ese entorno. La configuración y credenciales de producción deben guardarse en el gestor de secretos del proveedor. No migres la base local sin una copia de seguridad y un plan de transferencia.

Más detalles de los modelos, endpoints, permisos y webhooks: [`cms/README.md`](./cms/README.md).
