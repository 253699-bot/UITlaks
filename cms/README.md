# CMS de UI Talks

Strapi 5.59.0 centraliza el contenido de tres experiencias Quarto. El proyecto conserva los modelos y registros que ya existían. Las nuevas estructuras son aditivas.

## Panel de administración

Abre `/admin` e inicia sesión con una cuenta administradora de Strapi. La portada incluye un widget de accesos a Blog, Landing profesional, Landing de producto, Configuración del blog, Categorías y Biblioteca multimedia. El widget consulta el recuento de posts mediante la sesión autenticada del panel; no usa tokens en el navegador.

El Content Manager de Strapi resuelve las operaciones de crear, leer, editar, borrar, guardar como borrador y publicar. La Media Library administra las imágenes. Los roles de administración controlan quién puede leer, cambiar, borrar o publicar cada modelo. No se agregó un segundo backend ni un sistema de autenticación independiente.

Informe de la fase final: [`FASE-FINAL.md`](./FASE-FINAL.md) documenta la verificaciÃ³n contra la base local original, las pruebas, los datos que faltan para el producto y la configuraciÃ³n pendiente.

### Modelos

| Modelo | Tipo | Contenido |
| --- | --- | --- |
| `Post` | Colección, Draft & Publish | título, slug, Markdown, autor opcional, extracto, categoría, portada, destacado, fecha y SEO |
| `Category` | Colección | nombre, slug y descripción |
| `Blog settings` | Tipo único, Draft & Publish | textos de portada y archivo, newsletter informativo, temas desde las categorías, cita, compendio, pie y SEO |
| `Landing profesional` | Tipo único, Draft & Publish | perfil, habilidades, servicios, experiencia, portafolio, testimonios, contacto, enlaces y SEO |
| `Landing de producto` | Tipo único, Draft & Publish | producto, imagen y galería, características, beneficios, planes, CTA, preguntas frecuentes, testimonios y SEO |

Los posts que ya usaban el campo `content` conservan sus valores. Ese mismo campo ahora se presenta como Markdown enriquecido y el sitio renderiza sus formatos básicos con escape HTML. `archivedAt` permite retirar un post sin borrarlo.

## APIs de lectura pública

Base local: `http://localhost:1337`. Las rutas de lectura de contenido fuerzan `status=published`; el endpoint de posts también excluye registros archivados. Los parámetros `populate` evitan omitir imágenes y componentes anidados.

| Método y ruta | Uso |
| --- | --- |
| `GET /api/posts?status=published&filters[archivedAt][$null]=true&populate[category]=true&populate[coverImage]=true&populate[seo][populate][shareImage]=true` | Posts publicados, categorías, portada y SEO. Acepta la paginación REST de Strapi. |
| `GET /api/posts/:documentId?populate[category]=true&populate[coverImage]=true` | Un post publicado por `documentId`; los archivados y borradores no se devuelven. |
| `GET /api/categories?pagination[page]=1&pagination[pageSize]=100` | Categorías y filtros del blog. |
| `GET /api/blog-settings?status=published&populate[seo][populate][shareImage]=true` | Textos de la portada y el archivo. |
| `GET /api/landing-profesional?status=published&populate[profileImage]=true&populate[projects][populate][image]=true&populate[services][populate]=*&populate[experience][populate]=*&populate[testimonials][populate][image]=true&populate[links][populate]=*&populate[seo][populate][shareImage]=true` | Perfil profesional con secciones, medios y SEO. |
| `GET /api/landing-producto?status=published&populate[heroImage]=true&populate[gallery][populate][image]=true&populate[features][populate]=*&populate[benefits][populate]=*&populate[plans][populate]=*&populate[actions][populate]=*&populate[faqs][populate]=*&populate[testimonials][populate][image]=true&populate[seo][populate][shareImage]=true` | Producto y sus secciones relacionadas. |
| `GET /_health` | Health check de Strapi. |

Resultados de las pruebas con la base original copiada a una base aislada:

| Método | Endpoint | Resultado |
| --- | --- | --- |
| `GET` | `/api/posts` | `200`; 8 publicaciones, todas con categoría; no hay `coverImage` CMS en estas publicaciones. |
| `GET` | `/api/posts/:documentId` | `200` para un post publicado y `404` para uno archivado. |
| `GET` | `/api/categories` | `200`; 4 categorías. |
| `GET` | `/api/blog-settings` | `404` al inicio porque el tipo único no tiene versión publicada; `200` luego de crear/publicar contenido de prueba en la copia. |
| `GET` | `/api/landing-profesional` | `200`; contenido publicado existente; una solicitud de borrador siguió limitada a la versión publicada. |
| `GET` | `/api/landing-producto` | `404` al inicio porque el tipo único no tiene versión publicada; `200` luego de crear/publicar contenido de prueba en la copia. |
| `GET` | `/_health` | `204` con Strapi iniciado. |

Las rutas de Content API no dan acceso a borradores aunque la solicitud especifique `status=draft`. Mantén sin permisos de lectura al rol `Public` de Users & Permissions. La compilación estática usa el token de API de solo lectura guardado como `STRAPI_READ_TOKEN` en el entorno de compilación; no lo incluyas en archivos de navegador, HTML ni commits.

Los tipos únicos no tienen registro hasta que un administrador guarda su primera versión. Si no existe una versión publicada de **Blog settings** o **Landing de producto**, su endpoint responde `404`; crea y publica el contenido inicial desde Content Manager. El generador de Quarto tolera esos dos casos vacíos. El blog conserva sus contenidos y la página de producto muestra que la información está pendiente, sin presentar datos inventados.

La landing profesional ya tiene contenido publicado en la base local. Para completar la landing de producto con información real, el propietario debe proporcionar nombre y descripción, imágenes, características y beneficios confirmados, planes y precios con moneda y periodo, enlaces de compra o contacto, respuestas a preguntas frecuentes y testimonios con autorización. No hay registro de producto ni estos datos en la base local actual.

### Edición y publicación

Los administradores gestionan el contenido desde `/admin` → **Content Manager**. Strapi maneja las escrituras en sus rutas administrativas autenticadas: crear/actualizar borradores, publicar, retirar de publicación y borrar registros. El sitio público no usa esas rutas y no necesita tokens de escritura. Para el contenido con Draft & Publish, las versiones publicadas son las únicas que se sincronizan.

En Strapi 5, usa `documentId` en las operaciones de documentos. No cambies permisos del rol Public para habilitar escritura. La administración de usuarios, roles, API tokens y webhooks queda en la configuración de administrador de Strapi.

Las rutas de Content Manager se probaron con sesión administrativa. Las escrituras públicas sin sesión permanecen bloqueadas:

| Método y endpoint | Prueba |
| --- | --- |
| `POST/GET/PUT/DELETE /content-manager/collection-types/api::post.post[/:documentId]`; `POST .../:documentId/actions/publish` | Crear borrador (`201`), editar/publicar/borrar (`200`); el borrador no apareció en API pública y el publicado sí. Sin sesión: `401`. |
| `POST/GET/PUT/DELETE /content-manager/collection-types/api::category.category[/:documentId]` | Crear/editar/leer/borrar verificados (`201`/`200`). |
| `GET/PUT/DELETE /content-manager/single-types/api::blog-settings.blog-settings`; `POST .../actions/publish` | Borrador, edición y publicación verificados; la API pública devolvió `404` antes de publicar y `200` después. |
| `GET/PUT/DELETE /content-manager/single-types/api::landing-profesional.landing-profesional`; `POST .../actions/publish` | Edición/publicación verificadas con un registro de prueba en la copia; la API devolvió habilidades, servicios, experiencia y proyectos, y esos cambios aparecieron en `sobre-mi.html`. |
| `GET/PUT/DELETE /content-manager/single-types/api::landing-producto.landing-producto`; `POST .../actions/publish` | Borrador no visible (`404`); publicado visible (`200`) con datos de prueba aislados. |
| `GET /upload/files` | Biblioteca multimedia con sesión `200`; sin sesión `401`. No se cargó ni modificó ningún archivo. |

## Compilación y despliegues

Desde la raíz, `quarto render` ejecuta `scripts/sync-cms-content.mjs`. El generador consulta el CMS servidor a servidor, aplica el filtro de publicados/archivados, escapa el contenido, genera las páginas y escribe los fragmentos en `_generated/`. El token no forma parte de la salida.

Quarto produce HTML estático; un cambio en Strapi no altera una versión ya desplegada. Para Vercel, usa **Framework Preset: Other**, comando `bash scripts/vercel-build.sh` y salida `_site`. El script instala Quarto 1.12.0 y valida su SHA-256 antes de ejecutar el render. Añade `STRAPI_URL` y el token de solo lectura `STRAPI_READ_TOKEN` como variables privadas de compilación.

Para conectar la reconstrucción automática, crea el Deploy Hook en **Vercel → Project → Settings → Git → Deploy Hooks** y el webhook saliente en **Strapi → Settings → Global settings → Webhooks**. Selecciona `entry.create`, `entry.update`, `entry.delete`, `entry.publish`, `entry.unpublish` y los eventos de medios `media.create`, `media.update`, `media.delete`; pega la URL de Vercel como destino en Strapi. Esa URL permite iniciar una compilación y debe permanecer solo en el panel de Strapi.

La conexión del webhook y las variables de los paneles siguen pendientes porque no hay acceso a las cuentas externas. No se desplegó el sitio desde este repositorio.

## Base de datos y archivos

`DATABASE_CLIENT=sqlite` y `DATABASE_FILENAME=.tmp/data.db` se usan en desarrollo local. La base está ignorada por Git y no debe sustituirse durante la evolución de los modelos. Este CMS local contiene los datos existentes.

En producción, aloja Strapi como servicio Node persistente y usa una base PostgreSQL administrada con `DATABASE_CLIENT=postgres` y `DATABASE_URL`. El driver `pg` ya está en las dependencias. Configura SSL y las credenciales en el gestor de secretos del proveedor. La Media Library local también requiere almacenamiento persistente o un proveedor de medios antes del despliegue.

## Comprobaciones

```sh
npm run test:sync
npm run build
```

`test:sync` valida las consultas, filtros y la generación HTML. `build` valida la configuración y compila el panel de administración. No ejecuta migraciones de base de datos.
