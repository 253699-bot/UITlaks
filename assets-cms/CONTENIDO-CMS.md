# UI Talks: contenido para capturar en Strapi

Todo se captura en el panel de Strapi (http://localhost:1337/admin). Después de llenar cada pantalla,
presiona **Save** y luego **Publish**. Las imágenes están en la carpeta del proyecto
`assets-blog/` (las copio a tu computadora en `UITalks-Local/assets-cms/`).

---

## 1. Biblioteca multimedia (Media Library)

Sube estos archivos desde **Media Library > Add new assets**:

| Archivo | Uso |
|---|---|
| `aiko-sobre-mi-4x5.jpg` | Foto de Sobre mí |
| `portadas/*.jpg` (8 archivos) | Portadas de los posts |
| `producto/kit-hero.jpg` | Imagen principal del Kit |
| `producto/kit-checklist.jpg`, `kit-plantillas.jpg`, `kit-tokens.jpg` | Galería del Kit |

---

## 2. Landing profesional (Sobre mí)

Content Manager > Single types > **Landing profesional**

- **profileImage:** `aiko-sobre-mi-4x5.jpg`
- Lo demás ya está capturado. Save y Publish.

---

## 3. Portadas de los posts

Content Manager > Collection types > **Post**. Abre cada post, elige la portada en **coverImage**,
escribe el **coverAlt**, Save y Publish.

| Post | coverImage | coverAlt |
|---|---|---|
| El valor de una buena tipografía | `buena-tipografia.jpg` | Muestra tipográfica Aa con escala de tamaños en tonos café |
| ¿Minimalismo o simplicidad? | `minimalismo-simplicidad.jpg` | Un círculo y un cuadrado sobre fondo claro con la frase menos no es simple |
| Las preguntas correctas para una entrevista de usuario | `entrevista-usuario.jpg` | Dos globos de diálogo con preguntas de entrevista |
| Color, contraste y accesibilidad | `color-contraste.jpg` | Paleta de cuatro colores con la relación de contraste 4.5 a 1 |
| El regreso de las interfaces editoriales | `interfaces-editoriales.jpg` | Composición de revista con el título Diseñar para leer |
| Investigar antes de diseñar: una guía práctica | `investigar-antes.jpg` | Notas de investigación y una lupa con la pregunta por qué |
| Cómo crear interfaces que se sienten simples | `interfaces-simples.jpg` | Tarjeta de interfaz con un solo botón Continuar |
| Guía definitiva para documentar Tokens de Diseño en producción | `articulo-tokens.jpg` | Archivo de tokens de diseño con colores y su traducción a CSS |

---

## 4. Configuración del blog (portada de Inicio)

Content Manager > Single types > **Configuración del blog**. Hoy no está publicada, por eso
la página de Inicio se ve casi vacía.

| Campo | Valor |
|---|---|
| editionLabel | • EDICIÓN N.º 49 — DICIEMBRE 2026 |
| editorialLabel | • Curaduría Editorial Independiente |
| updatedLabel | ◷ Actualizado cada semana |
| heroKicker | DESTACADO DEL MES · UI TALKS MANIFIESTO |
| heroTitle | Ideas, tendencias y recursos para crear mejores experiencias digitales. |
| heroDescription | Artículos en profundidad, guías de diseño de interfaz, arquitectura de sistemas y reflexión pausada sobre el futuro del diseño digital. |
| heroCtaLabel | Explorar artículos → |
| heroCtaUrl | articulos.html |
| newsletterTitle | UI Talks Dispatch |
| newsletterDescription | Reflexiones semanales sobre arquitectura de información, diseño de interacción y tecnología. |
| articleSectionLabel | LECTURAS RECIENTES |
| articleSectionTitle | Ideas para llevar al diseño |
| articleSectionLinkLabel | Ver todos los artículos → |
| editorialQuote | Una buena interfaz no se nota: se siente clara, útil y cuidada en cada detalle. |
| quoteAttribution | Aíko Del Valle, UI Talks |
| compendiumTitle | UI TALKS KIT |
| compendiumDescription | Plantillas, checklist y tokens para aplicar lo que lees en tus propios proyectos. |
| compendiumLinkLabel | Ver artículos → |
| archiveTitle | Archivo de artículos |
| archiveDescription | Todas las publicaciones de UI Talks sobre diseño de interfaces, sistemas de diseño, tendencias e investigación UX. |
| footerCopyright | © 2026 UI Talks · Aíko Del Valle · UP Chiapas |
| footerLinks | (1) Artículos → `articulos.html` · (2) Sobre mí → `sobre-mi.html` · (3) UI Talks Kit → `producto.html` |
| seo.metaTitle | UI Talks · Diseño de interfaces y experiencia de usuario |
| seo.metaDescription | Blog de UI/UX: diseño de interfaces, sistemas de diseño, tendencias e investigación de usuarios. |

---

## 5. Landing de producto: UI Talks Kit

Content Manager > Single types > **Landing de producto**

**Identidad**

| Campo | Valor |
|---|---|
| name | UI Talks Kit |
| tagline | RECURSOS DE UI/UX LISTOS PARA USAR |
| heroImage | `kit-hero.jpg` |

**description** (texto enriquecido):

> UI Talks Kit reúne en un solo paquete las plantillas, el checklist y los tokens de diseño que uso en los artículos del blog. Está pensado para estudiantes y personas que empiezan en diseño de interfaces y quieren aplicar buenas prácticas de UI/UX desde el primer proyecto, sin partir de cero.

**gallery** (3 elementos)

| image | title | alt |
|---|---|---|
| `kit-checklist.jpg` | Checklist UI/UX | Checklist con criterios de jerarquía, contraste, estados y accesibilidad |
| `kit-plantillas.jpg` | Plantillas | Tres plantillas de página: blog, landing y producto |
| `kit-tokens.jpg` | Tokens de diseño | Archivo de tokens de color, espacio y radio listos para CSS |

**features** (Características)

| title | description |
|---|---|
| Checklist de 30 puntos | Revisa jerarquía, contraste, estados vacíos y de error, accesibilidad y navegación antes de entregar. |
| 3 plantillas de página | Estructuras para blog, landing profesional y landing de producto, listas para adaptar. |
| Tokens de diseño | Paleta, tipografía, espacios y radios en JSON y variables CSS. |
| Guía de uso | Explicación breve de cada recurso con ejemplos tomados de UI Talks. |

**benefits** (Beneficios)

| title | description |
|---|---|
| Empieza más rápido | Parte de una base probada en lugar de una hoja en blanco. |
| Decisiones con criterio | Cada recurso explica el porqué, no solo el cómo. |
| Interfaces más accesibles | El checklist incluye contraste AA y navegación por teclado desde el inicio. |

**plans** (Planes)

| name | price | billingPeriod | description | includedItems | actionLabel | actionUrl | featured |
|---|---|---|---|---|---|---|---|
| Básico | Gratis | siempre | Para conocer el kit. | Checklist UI/UX · Tokens de color | Descargar gratis | mailto:contacto@uitalks.com?subject=UI%20Talks%20Kit%20B%C3%A1sico | no |
| Completo | $149 MXN | pago único | Todo el kit y sus actualizaciones. | Checklist completo · 3 plantillas · Tokens en JSON y CSS · Guía de uso | Quiero el kit | mailto:contacto@uitalks.com?subject=UI%20Talks%20Kit%20Completo | sí |

**actions** (Llamadas a la acción)

| label | url | style |
|---|---|---|
| Quiero el kit | mailto:contacto@uitalks.com?subject=UI%20Talks%20Kit | primary |
| Leer el blog | articulos.html | secondary |

**faqs** (Preguntas frecuentes)

| question | answer |
|---|---|
| ¿Para quién es el kit? | Para estudiantes y personas que empiezan en diseño de interfaces o desarrollo web y quieren aplicar buenas prácticas de UI/UX. |
| ¿Necesito Figma? | No. Las plantillas y tokens se pueden usar directamente en HTML y CSS; Figma es opcional. |
| ¿Cómo lo recibo? | Escríbenos con el botón del plan que elijas y te enviamos el kit por correo. |
| ¿Se actualiza? | Sí. Cada nuevo artículo de UI Talks puede sumar recursos al kit. |

**testimonials:** déjalo vacío. Solo agrega testimonios reales y con permiso de la persona.

**seo**

| Campo | Valor |
|---|---|
| metaTitle | UI Talks Kit · Plantillas, checklist y tokens de UI/UX |
| metaDescription | Recursos de UI/UX listos para usar: checklist, plantillas de página y tokens de diseño creados por UI Talks. |
| shareImage | `kit-hero.jpg` |

> El precio y el correo de contacto son una propuesta. Cámbialos si quieres otros valores.

---

## 6. Token de solo lectura

Settings > Global settings > **API Tokens** > Create new API Token

- Name: `quarto-build`
- Token duration: Unlimited
- Token type: **Read-only**
- Guarda. Copia el token y pégalo en `cms/.env` en la línea `STRAPI_READ_TOKEN=`.
  No lo pegues en el chat.
