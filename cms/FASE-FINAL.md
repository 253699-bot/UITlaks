# UITalks — cierre de la fase final

Verificación realizada el 29 de noviembre de 2026. Este informe distingue las lecturas hechas contra la base local original de las pruebas de escritura hechas en una copia aislada.

## Panel y modelos

El dashboard personalizado conserva accesos al Blog, Landing profesional, Landing de producto, Configuración del blog, Categorías y Biblioteca multimedia. Las tres áreas de contenido usan el Content Manager y la autenticación administrativa existente de Strapi; no se añadió otro backend ni un segundo inicio de sesión. El build del panel pasó.

El esquema de producto ofrece campos editables para todas las secciones que consume `producto.qmd`: nombre, tagline, descripción, imagen principal, galería, características, beneficios, planes, llamadas a la acción, preguntas frecuentes, testimonios y SEO. Strapi genera el formulario administrativo a partir del esquema. No hay un registro de producto publicado en la base original, así que la landing muestra el estado pendiente y no inventa contenido.

### Información que falta para publicar el producto

Proporciona únicamente las secciones que correspondan al producto real; se pueden dejar vacías las demás:

- **Identidad:** `name` (obligatorio), `tagline` y `description` aprobados.
- **Imágenes:** archivo para `heroImage`; para cada elemento de `gallery`, archivo `image` y, si se desea, `title` y `alt` descriptivo. Incluye los archivos que puedan publicarse y sus textos alternativos. La biblioteca multimedia local está vacía.
- **Características y beneficios:** cada elemento lleva `title` y, opcionalmente, `description`; aporta los puntos confirmados para ambos grupos.
- **Planes:** por cada plan, `name`, `price` tal como debe mostrarse con moneda, `billingPeriod`, `description`, `includedItems`, `actionLabel`, `actionUrl` y si debe resaltarse (`featured`). Si no hay precio fijo, indica el texto aprobado o deja el precio vacío.
- **Acciones generales:** `label`, `url` y estilo (`primary` o `secondary`) para cada CTA.
- **Preguntas frecuentes:** texto exacto de `question` y `answer`.
- **Testimonios:** cita `quote`, nombre autorizado `name`, cargo opcional `role` y, si se proporciona, imagen `image`. Confirma autorización para publicar cada testimonio e imagen.
- **SEO:** `metaTitle`, `metaDescription`, `canonicalUrl`, `noIndex` y `shareImage` según corresponda.

Después de capturar esos datos en Content Manager, guarda y publica el tipo único. La consulta pública ya está configurada para devolverlo y el sincronizador incluye sus componentes e imágenes.

## APIs y métodos

Base local: `http://localhost:1337`. Las rutas de Content API se usan para lectura durante el build estático. Las escrituras editoriales se hacen desde Content Manager con sesión administrativa.

| Ruta | Métodos comprobados o disponibles | Resultado y acceso |
| --- | --- | --- |
| `/api/posts` y `/api/posts/:documentId` | `GET` | Devuelve publicaciones publicadas, no archivadas; incluye categoría, `coverImage` y SEO cuando existen. |
| `/api/categories` | `GET` | Categorías del blog. |
| `/api/blog-settings` | `GET` | `404` hasta guardar y publicar la configuración inicial. |
| `/api/landing-profesional` | `GET` | Devuelve la landing profesional publicada y sus secciones. |
| `/api/landing-producto` | `GET` | `404` hasta guardar y publicar el producto inicial. |
| `/_health` | `GET` | Health check de Strapi. |
| `/content-manager/collection-types/api::post.post[/:documentId]` | `GET`, `POST`, `PUT`, `DELETE`; acción administrativa `POST .../:documentId/actions/publish` | CRUD y publicación probados con sesión administrativa. Sin sesión, Content Manager devuelve `401`. |
| `/content-manager/collection-types/api::category.category[/:documentId]` | `GET`, `POST`, `PUT`, `DELETE` | CRUD probado con sesión administrativa. |
| `/content-manager/single-types/api::blog-settings.blog-settings` | `GET`, `PUT`, `DELETE`; acción administrativa de publicación por `POST` | Borrador y publicación probados en una base de prueba. |
| `/content-manager/single-types/api::landing-profesional.landing-profesional` | `GET`, `PUT`, `DELETE`; acción administrativa de publicación por `POST` | Edición y publicación probadas en una base de prueba. |
| `/content-manager/single-types/api::landing-producto.landing-producto` | `GET`, `PUT`, `DELETE`; acción administrativa de publicación por `POST` | Borrador y publicación probados con datos ficticios aislados. |
| `/upload/files` | `GET` | Biblioteca multimedia probada con sesión administrativa; sin sesión devuelve `401`. |

Los métodos `POST`, `PUT`, `DELETE` editoriales no están habilitados para el público ni para el token de solo lectura de compilación. El rol `Public` de Users & Permissions debe permanecer sin acceso de lectura al contenido.

## Resultados de pruebas

### Base local original

- Strapi `5.59.0` inició con `cms/.tmp/data.db` en `http://localhost:1337`.
- `GET /_health` respondió `204`.
- La sincronización real consultó Strapi con un token temporal de solo lectura: `GET /api/posts` `200` con 8 publicaciones, `/api/categories` `200` con 4 categorías y `/api/landing-profesional` `200` con una entrada publicada. `/api/blog-settings` y `/api/landing-producto` devolvieron `404` porque no tienen contenido publicado.
- Después de la sincronización, la base conservó 16 filas de posts y 4 categorías; `PRAGMA quick_check` respondió `ok`. La biblioteca `files` tiene 0 registros. No se crearon, editaron, publicaron ni borraron publicaciones o categorías reales.
- El token temporal se revocó al terminar. La cantidad de tokens quedó igual que antes de la prueba.
- El valor que ya estaba configurado como `STRAPI_READ_TOKEN` en `cms/.env` devolvió `401`. Para ejecutar la sincronización local de forma habitual, crea un token nuevo de tipo **Read-only** y actualiza la variable local; no copies el valor a documentación ni al repositorio.
- Una petición pública sin token a `/api/posts` devolvió `403`; Content Manager sin sesión devolvió `401`.
- Las consultas autenticadas `/api/posts?status=draft` y `/api/landing-profesional?status=draft` respondieron `200`, pero devolvieron solo las 8 publicaciones y el perfil publicados. El controlador profesional fuerza `status=published`, igual que el de posts. El borrador administrativo se consulta por las rutas autenticadas del Content Manager, separadas de la API del sitio.

### Escrituras aisladas

En una copia de la base se probaron login administrativo (`200`), CRUD de publicaciones y categorías, y guardar/editar/publicar/eliminar el contenido de prueba. Se comprobó que los posts en borrador no aparecen en la API pública y que sí aparecen tras publicar. La edición de la landing profesional llegó a `sobre-mi.html`; el producto de prueba llegó a su página; ambos tipos únicos quedan ocultos en la API pública hasta publicar. Esas pruebas no escribieron en `cms/.tmp/data.db`.

### Imágenes del blog

`Post.coverImage` es una relación de medio único que acepta imágenes. El sincronizador solicita `populate[coverImage]=true`; las respuestas actuales incluyen el campo cuando Strapi tiene una relación. Sin embargo, las 8 publicaciones públicas reales no tienen `coverImage` y la biblioteca multimedia local contiene 0 archivos. Por eso no se pudo completar una prueba positiva de seleccionar un archivo real, vincularlo a un post de prueba y observar su URL en la respuesta. Hace falta subir una imagen de prueba aislada o disponer de un archivo multimedia existente para cerrar esa comprobación; no se modificó ninguna publicación real.

### Quarto y `_site`

Se comprobaron las cuatro páginas `index.html`, `articulos.html`, `sobre-mi.html` y `producto.html`: existen y sus hashes coinciden con el render aislado de las cuatro páginas con los datos locales. Los fragmentos generados reflejan la sincronización real; la página de producto muestra el estado pendiente.

La ejecución de `quarto render` desde la raíz excedió 120 segundos sin llegar al pre-render. La ejecución dirigida `quarto render producto.qmd` excedió 90 segundos en este Windows con Quarto `1.10.18`. No la marco como render raíz exitoso. El render aislado sí completó las cuatro páginas y coincide con `_site`; queda investigar el bloqueo del render desde el checkout completo.

## Vercel y alojamiento de Strapi

### Vercel

El script `scripts/vercel-build.sh` instala Quarto `1.12.0`, valida el SHA-256 del archivo descargado y ejecuta `quarto render`. Requiere un entorno Linux compatible con Bash, `curl`, `sha256sum`, `tar` y Node; soporta `x86_64` y `aarch64`/`arm64`.

En **Project → Settings → Build and Deployment** configura:

- Framework Preset: **Other**.
- Build Command: `bash scripts/vercel-build.sh`.
- Output Directory: `_site`.
- Install Command: vacío; el script no instala dependencias Node.
- Variables privadas de build `STRAPI_URL` y `STRAPI_READ_TOKEN` en Production y en Preview si se usarán previews. Usa la URL HTTPS del Strapi alojado y un token **Read-only**.

Para conectar despliegues automáticos, crea primero el Deploy Hook en **Project → Settings → Git → Deploy Hooks** y copia su URL. Después, en Strapi abre **Settings → Global settings → Webhooks**, crea un webhook con esa URL como destino y selecciona `entry.create`, `entry.update`, `entry.delete`, `entry.publish`, `entry.unpublish`, `media.create`, `media.update` y `media.delete`. Guarda la URL únicamente en el panel de Strapi. No se ha conectado el hook ni se hizo un despliegue.

### Strapi alojado

Falta confirmar y configurar un servicio Strapi accesible por HTTPS, una base de datos persistente y almacenamiento persistente para medios. El `config/database.js` del proyecto admite SQLite, PostgreSQL y MySQL; para una instancia alojada, configura el motor y sus variables desde el proveedor, no con credenciales en Git. El proveedor multimedia actual es local; el alojamiento debe conservar `public/uploads` de forma persistente o sustituirse por un proveedor de medios persistente antes de depender de imágenes.

Configura en el panel de Strapi las claves de aplicación requeridas por `cms/.env.example` (`APP_KEYS`, `API_TOKEN_SALT`, `ADMIN_JWT_SECRET`, `JWT_SECRET`, `TRANSFER_TOKEN_SALT`, `ENCRYPTION_KEY`) y los datos de conexión de la base. Crea el token de lectura para Vercel desde Settings → Global settings → API Tokens. Mantén los tokens de escritura, las claves de Strapi y el Deploy Hook fuera del navegador, del HTML y del repositorio. No se verificó acceso a cuentas externas ni una instalación alojada.

El intento desde la raíz limpió `_site` antes de bloquearse. Restauré los 17 archivos desde la copia del render aislado exitoso y volví a comprobar sus hashes.

También restauré los índices de página y `xref/INDEX` de Quarto desde esa copia verificada. Los archivos previos de `.quarto` que ya estaban modificados antes de esta verificación se conservan como estaban.

## Limpieza y protección del repositorio

- **Conservar:** `cms/.tmp/data.db`, la base local original. No se eliminó.
- **Copias de prueba que son descartables:** `cms/.tmp/data.integration-test.db`, `cms/.tmp/data.final-check.db`, los scripts de prueba en `cms/.tmp/`, `_render-current-d8ccdb99edde/`, `_render-e2e-6fe3d55508ee/`, `_site.integration-test/`, `scripts/render-current-temp.cjs` y `scripts/render-e2e-temp.cjs`.
- `_generated/cms-landing-projects.html` es un fragmento generado antiguo; no lo consume el render actual. `_generated/` está ignorado.
- `cms/.env`, `cms/.tmp/` y `cms/public/uploads/` están ignorados. Se añadieron reglas para ignorar las carpetas y scripts temporales de render. No se agregó ni imprimió ningún secreto.
- Los intentos anteriores de borrar las copias y auxiliares recibieron un bloqueo de la revisión automática de filesystem; por eso quedan retenidos para que se eliminen desde el entorno de trabajo cuando esa revisión lo permita.

## Pasos locales

1. En `cms/`, instala dependencias si hace falta, ejecuta `npm run build` y después `npm run develop`. Abre `http://localhost:1337/admin` con la cuenta administradora existente.
2. En Settings → Global settings → API Tokens, crea un token **Read-only** y reemplaza localmente `STRAPI_READ_TOKEN` en `cms/.env`; configura `STRAPI_URL=http://localhost:1337`. El token actual de ese archivo no autentica.
3. Desde la raíz ejecuta `node scripts/sync-cms-content.mjs` para comprobar el CMS y generar `_generated/`.
4. Administra Blog, landing profesional y landing de producto desde esos accesos del dashboard. Publica una imagen de prueba en la biblioteca y relaciónala con una publicación de prueba para completar la prueba positiva de `coverImage`.
5. El render Quarto completo desde este checkout Windows queda pendiente por el bloqueo descrito arriba. Los HTML actuales de `_site` están verificados; en Vercel el build previsto usa Linux y Quarto `1.12.0` fijado por el script.
