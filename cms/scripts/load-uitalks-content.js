'use strict';
/**
 * Carga en Strapi el contenido final de UI Talks: imágenes (assets-cms/), foto de Sobre mí,
 * portadas de los posts publicados, Configuración del blog y landing del UI Talks Kit.
 * También crea un API token de solo lectura y lo guarda en cms/.env (sin imprimirlo).
 *
 * Uso (con el servidor de Strapi APAGADO):  cd cms && node scripts/load-uitalks-content.js
 * Es idempotente: si una imagen ya existe en la biblioteca, la reutiliza.
 */
const fs = require('node:fs');
const path = require('node:path');
const { createStrapi } = require('@strapi/strapi');

const CMS_DIR = path.resolve(__dirname, '..');
const ROOT = path.resolve(CMS_DIR, '..');
const ASSETS = path.join(ROOT, 'assets-cms');

const COVERS = [
  ['El valor de una buena tipografía', 'buena-tipografia', 'Muestra tipográfica Aa con escala de tamaños en tonos café'],
  ['¿Minimalismo o simplicidad?', 'minimalismo-simplicidad', 'Un círculo y un cuadrado sobre fondo claro con la frase menos no es simple'],
  ['Las preguntas correctas para una entrevista de usuario', 'entrevista-usuario', 'Dos globos de diálogo con preguntas de entrevista'],
  ['Color, contraste y accesibilidad', 'color-contraste', 'Paleta de cuatro colores con la relación de contraste 4.5 a 1'],
  ['El regreso de las interfaces editoriales', 'interfaces-editoriales', 'Composición de revista con el título Diseñar para leer'],
  ['Investigar antes de diseñar: una guía práctica', 'investigar-antes', 'Notas de investigación y una lupa con la pregunta por qué'],
  ['Cómo crear interfaces que se sienten simples', 'interfaces-simples', 'Tarjeta de interfaz con un solo botón Continuar'],
  ['Guía definitiva para documentar Tokens de Diseño en producción', 'articulo-tokens', 'Archivo de tokens de diseño con colores y su traducción a CSS'],
];

const norm = (v) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const log = (msg) => console.log(`• ${msg}`);

async function uploadImage(strapi, relPath, alt) {
  const filePath = path.join(ASSETS, relPath);
  const name = path.basename(filePath);
  const existing = await strapi.db.query('plugin::upload.file').findOne({ where: { name } });
  if (existing) {
    log(`Imagen ya existente: ${name}`);
    return existing;
  }
  const stats = fs.statSync(filePath);
  const [file] = await strapi.plugin('upload').service('upload').upload({
    data: { fileInfo: { name, alternativeText: alt, caption: alt } },
    files: { filepath: filePath, originalFilename: name, mimetype: 'image/jpeg', size: stats.size },
  });
  log(`Imagen subida: ${name}`);
  return file;
}

async function upsertSingle(strapi, uid, data) {
  const docs = strapi.documents(uid);
  const current = await docs.findFirst({ status: 'draft' });
  const saved = current
    ? await docs.update({ documentId: current.documentId, data })
    : await docs.create({ data });
  await docs.publish({ documentId: saved.documentId });
  return saved;
}

function readOnlyTokenToEnv(accessKey) {
  const envPath = path.join(CMS_DIR, '.env');
  let text = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  if (/^STRAPI_READ_TOKEN=.*$/m.test(text)) {
    text = text.replace(/^STRAPI_READ_TOKEN=.*$/m, `STRAPI_READ_TOKEN=${accessKey}`);
  } else {
    if (text && !text.endsWith(eol)) text += eol;
    text += `STRAPI_READ_TOKEN=${accessKey}${eol}`;
  }
  if (!/^STRAPI_URL=/m.test(text)) text += `STRAPI_URL=http://localhost:1337${eol}`;
  fs.writeFileSync(envPath, text);
}

async function main() {
  const strapi = await createStrapi({ appDir: CMS_DIR, distDir: CMS_DIR }).load();
  strapi.log.level = 'error';
  try {
    // 1. Imágenes
    const photo = await uploadImage(strapi, 'aiko-sobre-mi-4x5.jpg', 'Retrato en blanco y negro de Aíko Del Valle');
    const covers = {};
    for (const [, key, alt] of COVERS) covers[key] = await uploadImage(strapi, `portadas/${key}.jpg`, alt);
    const kitHero = await uploadImage(strapi, 'producto/kit-hero.jpg', 'Portada del UI Talks Kit con tarjetas apiladas en tonos café');
    const kitChecklist = await uploadImage(strapi, 'producto/kit-checklist.jpg', 'Checklist con criterios de jerarquía, contraste, estados y accesibilidad');
    const kitTemplates = await uploadImage(strapi, 'producto/kit-plantillas.jpg', 'Tres plantillas de página: blog, landing y producto');
    const kitTokens = await uploadImage(strapi, 'producto/kit-tokens.jpg', 'Archivo de tokens de color, espacio y radio listos para CSS');

    // 2. Foto de Sobre mí
    const profDocs = strapi.documents('api::landing-profesional.landing-profesional');
    const prof = await profDocs.findFirst({ status: 'draft' });
    if (prof) {
      await profDocs.update({ documentId: prof.documentId, data: { profileImage: photo.id } });
      await profDocs.publish({ documentId: prof.documentId });
      log('Landing profesional: foto agregada y publicada.');
    } else {
      log('AVISO: no existe la Landing profesional; no se agregó la foto.');
    }

    // 3. Portadas de los posts publicados
    const postDocs = strapi.documents('api::post.post');
    const published = await postDocs.findMany({ status: 'published', limit: 200 });
    let coversDone = 0;
    for (const [title, key, alt] of COVERS) {
      const post = published.find((p) => norm(p.title) === norm(title) || norm(p.slug).includes(norm(key)));
      if (!post) {
        log(`AVISO: no encontré el post publicado "${title}".`);
        continue;
      }
      await postDocs.update({ documentId: post.documentId, data: { coverImage: covers[key].id, coverAlt: alt } });
      await postDocs.publish({ documentId: post.documentId });
      coversDone += 1;
    }
    log(`Portadas asignadas y publicadas: ${coversDone} de ${COVERS.length}.`);

    // 4. Configuración del blog
    await upsertSingle(strapi, 'api::blog-settings.blog-settings', {
      editionLabel: '• EDICIÓN N.º 49 — DICIEMBRE 2026',
      editorialLabel: '• Curaduría Editorial Independiente',
      updatedLabel: '◷ Actualizado cada semana',
      heroKicker: 'DESTACADO DEL MES · UI TALKS MANIFIESTO',
      heroTitle: 'Ideas, tendencias y recursos para crear mejores experiencias digitales.',
      heroDescription: 'Artículos en profundidad, guías de diseño de interfaz, arquitectura de sistemas y reflexión pausada sobre el futuro del diseño digital.',
      heroCtaLabel: 'Explorar artículos →',
      heroCtaUrl: 'articulos.html',
      newsletterTitle: 'UI Talks Dispatch',
      newsletterDescription: 'Reflexiones semanales sobre arquitectura de información, diseño de interacción y tecnología.',
      articleSectionLabel: 'LECTURAS RECIENTES',
      articleSectionTitle: 'Ideas para llevar al diseño',
      articleSectionLinkLabel: 'Ver todos los artículos →',
      editorialQuote: 'Una buena interfaz no se nota: se siente clara, útil y cuidada en cada detalle.',
      quoteAttribution: 'Aíko Del Valle, UI Talks',
      compendiumTitle: 'UI TALKS KIT',
      compendiumDescription: 'Plantillas, checklist y tokens para aplicar lo que lees en tus propios proyectos.',
      compendiumLinkLabel: 'Ver artículos →',
      archiveTitle: 'Archivo de artículos',
      archiveDescription: 'Todas las publicaciones de UI Talks sobre diseño de interfaces, sistemas de diseño, tendencias e investigación UX.',
      footerCopyright: '© 2026 UI Talks · Aíko Del Valle · UP Chiapas',
      footerLinks: [
        { label: 'Artículos', url: 'articulos.html' },
        { label: 'Sobre mí', url: 'sobre-mi.html' },
        { label: 'UI Talks Kit', url: 'producto.html' },
      ],
      seo: {
        metaTitle: 'UI Talks · Diseño de interfaces y experiencia de usuario',
        metaDescription: 'Blog de UI/UX: diseño de interfaces, sistemas de diseño, tendencias e investigación de usuarios.',
        shareImage: covers['interfaces-editoriales'].id,
      },
    });
    log('Configuración del blog guardada y publicada.');

    // 5. Landing de producto: UI Talks Kit
    const mail = (subject) => `mailto:contacto@uitalks.com?subject=${encodeURIComponent(subject)}`;
    await upsertSingle(strapi, 'api::landing-producto.landing-producto', {
      name: 'UI Talks Kit',
      tagline: 'RECURSOS DE UI/UX LISTOS PARA USAR',
      description: 'UI Talks Kit reúne en un solo paquete las plantillas, el checklist y los tokens de diseño que uso en los artículos del blog. Está pensado para estudiantes y personas que empiezan en diseño de interfaces y quieren aplicar buenas prácticas de UI/UX desde el primer proyecto, sin partir de cero.',
      heroImage: kitHero.id,
      gallery: [
        { title: 'Checklist UI/UX', alt: 'Checklist con criterios de jerarquía, contraste, estados y accesibilidad', image: kitChecklist.id },
        { title: 'Plantillas', alt: 'Tres plantillas de página: blog, landing y producto', image: kitTemplates.id },
        { title: 'Tokens de diseño', alt: 'Archivo de tokens de color, espacio y radio listos para CSS', image: kitTokens.id },
      ],
      features: [
        { title: 'Checklist de 30 puntos', description: 'Revisa jerarquía, contraste, estados vacíos y de error, accesibilidad y navegación antes de entregar.' },
        { title: '3 plantillas de página', description: 'Estructuras para blog, landing profesional y landing de producto, listas para adaptar.' },
        { title: 'Tokens de diseño', description: 'Paleta, tipografía, espacios y radios en JSON y variables CSS.' },
        { title: 'Guía de uso', description: 'Explicación breve de cada recurso con ejemplos tomados de UI Talks.' },
      ],
      benefits: [
        { title: 'Empieza más rápido', description: 'Parte de una base probada en lugar de una hoja en blanco.' },
        { title: 'Decisiones con criterio', description: 'Cada recurso explica el porqué, no solo el cómo.' },
        { title: 'Interfaces más accesibles', description: 'El checklist incluye contraste AA y navegación por teclado desde el inicio.' },
      ],
      plans: [
        { name: 'Básico', price: 'Gratis', billingPeriod: 'siempre', description: 'Para conocer el kit.', includedItems: '- Checklist UI/UX\n- Tokens de color', actionLabel: 'Descargar gratis', actionUrl: mail('UI Talks Kit Básico'), featured: false },
        { name: 'Completo', price: '$149 MXN', billingPeriod: 'pago único', description: 'Todo el kit y sus actualizaciones.', includedItems: '- Checklist completo\n- 3 plantillas\n- Tokens en JSON y CSS\n- Guía de uso', actionLabel: 'Quiero el kit', actionUrl: mail('UI Talks Kit Completo'), featured: true },
      ],
      actions: [
        { label: 'Quiero el kit', url: mail('UI Talks Kit'), style: 'primary' },
        { label: 'Leer el blog', url: 'articulos.html', style: 'secondary' },
      ],
      faqs: [
        { question: '¿Para quién es el kit?', answer: 'Para estudiantes y personas que empiezan en diseño de interfaces o desarrollo web y quieren aplicar buenas prácticas de UI/UX.' },
        { question: '¿Necesito Figma?', answer: 'No. Las plantillas y tokens se pueden usar directamente en HTML y CSS; Figma es opcional.' },
        { question: '¿Cómo lo recibo?', answer: 'Escríbenos con el botón del plan que elijas y te enviamos el kit por correo.' },
        { question: '¿Se actualiza?', answer: 'Sí. Cada nuevo artículo de UI Talks puede sumar recursos al kit.' },
      ],
      seo: {
        metaTitle: 'UI Talks Kit · Plantillas, checklist y tokens de UI/UX',
        metaDescription: 'Recursos de UI/UX listos para usar: checklist, plantillas de página y tokens de diseño creados por UI Talks.',
        shareImage: kitHero.id,
      },
    });
    log('Landing de producto (UI Talks Kit) guardada y publicada.');

    // 6. Token de solo lectura para la sincronización local
    const tokenService = strapi.service('admin::api-token');
    const name = `quarto-build-local-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}`;
    const token = await tokenService.create({ name, description: 'Lectura para sync-cms-content.mjs', type: 'read-only', lifespan: null });
    readOnlyTokenToEnv(token.accessKey);
    log(`Token de solo lectura "${name}" creado y guardado en cms/.env.`);
  } finally {
    await strapi.destroy();
  }
}

main().then(
  () => { console.log('Listo. Inicia Strapi con: npm.cmd run develop'); process.exit(0); },
  (error) => { console.error(`Error: ${error.message}`); process.exit(1); },
);
