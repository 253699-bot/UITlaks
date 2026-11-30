import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnvFile } from '../../scripts/sync-cms-content.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CMS_DIR = path.join(ROOT, 'cms');
const TIMEOUT_MS = 10_000;
const PAGE_SIZE = 100;
const MAX_PAGES = 1000;
const OMITTED_FEATURED_TITLE = 'Diseño para IA: Patrones y estados para interfaces';
const CATEGORY_NAMES = new Map([
  ['sistemas de diseno', 'Sistemas de diseño'],
  ['diseno ui', 'Diseño UI'],
  ['ux research', 'UX Research'],
  ['tendencias', 'Tendencias'],
]);

const progress = {
  categoriesCreated: 0,
  postsCreated: 0,
  postsUpdated: 0,
  landingWritten: false,
};

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
    .trim()
    .replace(/\s+/g, ' ');
}

function slugify(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('en')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function decodeEntities(value) {
  return String(value || '').replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|#39|nbsp);/gi, (entity, code) => {
    const key = code.toLowerCase();
    if (key === 'amp') return '&';
    if (key === 'lt') return '<';
    if (key === 'gt') return '>';
    if (key === 'quot') return '"';
    if (key === 'apos' || key === '#39') return "'";
    if (key === 'nbsp') return '\u00a0';
    const number = key.startsWith('#x') ? Number.parseInt(key.slice(2), 16) : Number.parseInt(key.slice(1), 10);
    return Number.isFinite(number) ? String.fromCodePoint(number) : entity;
  });
}

function textFromHtml(value) {
  return decodeEntities(String(value || '').replace(/<[^>]+>/g, '').trim());
}

function requiredMatch(regex, source, description) {
  const result = source.match(regex);
  if (!result) throw new Error(`No se pudo extraer ${description} de los QMD originales.`);
  return result;
}

function parseStaticPosts(articlesSource, indexSource) {
  const articleList = requiredMatch(
    /<section class="article-list"[\s\S]*?<\/section>/,
    articlesSource,
    'la lista de artículos'
  )[0];
  const cards = [...articleList.matchAll(/<article id="([^"]+)" class="([^"]*)" data-category="([^"]+)">([\s\S]*?)<\/article>/g)];
  const details = [...articlesSource.matchAll(/<article class="article-detail" id="detail-([^"]+)" data-source-card="([^"]+)" hidden>([\s\S]*?)<\/article>/g)];

  if (cards.length !== 8 || details.length !== 8) {
    throw new Error(`Se esperaban ocho posts completos; se encontraron ${cards.length} tarjetas y ${details.length} detalles.`);
  }

  const detailsByCardId = new Map();
  for (const [, , cardId, html] of details) {
    if (detailsByCardId.has(cardId)) throw new Error(`Hay más de un detalle QMD para el artículo "${cardId}".`);
    const body = requiredMatch(/<div class="detail-copy">([\s\S]*?)<\/div>\s*$/, html, `el contenido de ${cardId}`)[1].trim();
    const metadata = html.match(/<p class="detail-meta">([\s\S]*?)<\/p>/)?.[1]?.trim();
    detailsByCardId.set(cardId, { body, metadata });
  }

  const posts = cards.map(([, id, , , html]) => {
    const title = textFromHtml(requiredMatch(/<h2>([\s\S]*?)<\/h2>/, html, `el título de ${id}`)[1]);
    const excerpt = textFromHtml(requiredMatch(/<div class="article-body">[\s\S]*?<p>([\s\S]*?)<\/p>/, html, `el resumen de ${id}`)[1]);
    const displayedCategory = textFromHtml(requiredMatch(/<span class="category-label">([\s\S]*?)<\/span>/, html, `la categoría de ${id}`)[1]);
    const category = CATEGORY_NAMES.get(normalize(displayedCategory));
    if (!category) throw new Error(`La categoría "${displayedCategory}" de "${id}" no está contemplada en el QMD.`);

    const visual = requiredMatch(/<div class="article-visual[^\"]*"[^>]*>/, html, `la ilustración de ${id}`)[0];
    const coverAlt = visual.match(/aria-label="([^"]+)"/)?.[1];
    const imageSource = visual.match(/<img\b[^>]*src="([^"]+)"/i)?.[1];
    if (imageSource) {
      throw new Error(`El post "${id}" referencia la imagen "${imageSource}"; no hay una imagen local importable verificada, se detuvo para evitar perderla.`);
    }

    const detail = detailsByCardId.get(id);
    if (!detail) throw new Error(`El post "${id}" no tiene contenido completo en articulos.qmd.`);
    const content = [detail.metadata ? `<p class="detail-meta">${detail.metadata}</p>` : '', detail.body]
      .filter(Boolean)
      .join('\n');

    return { title, slug: id, excerpt, category, coverAlt: coverAlt ? decodeEntities(coverAlt) : '', content };
  });

  const postsBySlug = new Map(posts.map((post) => [post.slug, post]));
  const homeCards = [...indexSource.matchAll(/<article class="article-card searchable-card">([\s\S]*?)<\/article>/g)];
  if (homeCards.length !== 6) throw new Error(`Se esperaban seis tarjetas en index.qmd; se encontraron ${homeCards.length}.`);

  const featuredOrderBySlug = new Map();
  const omittedCards = [];
  homeCards.forEach(([, html], index) => {
    const title = textFromHtml(requiredMatch(/<h3>([\s\S]*?)<\/h3>/, html, `el título de la tarjeta ${index + 1}`)[1]);
    const href = requiredMatch(/<a class="read-link" href="([^"]+)"/, html, `el enlace de la tarjeta ${index + 1}`)[1];
    const match = href.match(/#detail-([a-z0-9-]+)$/i);

    if (!match) {
      if (title !== OMITTED_FEATURED_TITLE) {
        throw new Error(`La tarjeta destacada "${title}" no apunta a un post conocido; se detuvo sin asignarla.`);
      }
      omittedCards.push({ order: index + 1, title });
      return;
    }

    const slug = match[1];
    if (!postsBySlug.has(slug)) throw new Error(`La tarjeta destacada "${title}" apunta a "${slug}", que no existe en articulos.qmd.`);
    if (featuredOrderBySlug.has(slug)) throw new Error(`El post "${slug}" aparece más de una vez entre los destacados.`);
    featuredOrderBySlug.set(slug, index + 1);
  });

  if (omittedCards.length !== 1 || featuredOrderBySlug.size !== 5) {
    throw new Error(`Se esperaban cinco destacados enlazados y una tarjeta omitida; se encontraron ${featuredOrderBySlug.size} y ${omittedCards.length}.`);
  }

  return {
    posts: posts.map((post) => ({
      ...post,
      featuredOrder: featuredOrderBySlug.get(post.slug) ?? null,
      isFeatured: featuredOrderBySlug.has(post.slug),
    })),
    omittedCards,
  };
}

function parseLanding(aboutSource) {
  const heroTitle = textFromHtml(requiredMatch(/<h1 id="profile-title">([\s\S]*?)<\/h1>/, aboutSource, 'heroTitle')[1]);
  const heroSubtitle = textFromHtml(requiredMatch(/<p class="profile-subtitle">([\s\S]*?)<\/p>/, aboutSource, 'heroSubtitle')[1]);
  const history = requiredMatch(/<section class="history-card"[\s\S]*?<\/section>/, aboutSource, 'Mi Historia')[0];
  const aboutText = [...history.matchAll(/<p>([\s\S]*?)<\/p>/g)].map(([, paragraph]) => textFromHtml(paragraph)).join('\n\n');
  const contactEmail = requiredMatch(/class="contact-email">[^<]*<a href="mailto:([^"]+)"/, aboutSource, 'contactEmail')[1];

  if (!aboutText || !heroTitle || !heroSubtitle) throw new Error('La landing no contiene todos los campos obligatorios hallados en sobre-mi.qmd.');

  return { heroTitle, heroSubtitle, aboutText, skills: '', contactEmail, projects: [] };
}

function apiError(body) {
  if (body?.error) return JSON.stringify(body.error);
  return 'respuesta de error sin detalle JSON';
}

async function request({ baseUrl, token, endpoint, method = 'GET', data }) {
  let response;
  try {
    response = await fetch(new URL(endpoint, `${baseUrl}/`), {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        ...(data === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(data === undefined ? {} : { body: JSON.stringify({ data }) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new Error(`No se pudo completar ${method} ${endpoint} en ${TIMEOUT_MS / 1000}s: ${error.message}`, { cause: error });
  }

  let body = null;
  try {
    const text = await response.text();
    body = text ? JSON.parse(text) : null;
  } catch (error) {
    throw new Error(`Strapi devolvió JSON inválido para ${method} ${endpoint} (HTTP ${response.status}).`, { cause: error });
  }

  return { response, body };
}

async function assertSuccessful({ baseUrl, token, endpoint, method = 'GET', data }) {
  const result = await request({ baseUrl, token, endpoint, method, data });
  if (result.response.status === 401 || result.response.status === 403) {
    throw new Error(`Strapi respondió HTTP ${result.response.status} para ${method} ${endpoint}: ${apiError(result.body)}`);
  }
  if (!result.response.ok) {
    throw new Error(`Strapi respondió HTTP ${result.response.status} para ${method} ${endpoint}: ${apiError(result.body)}`);
  }
  return result.body;
}

async function fetchAllPages({ baseUrl, token, endpoint, params = {} }) {
  const results = [];

  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const url = new URL(endpoint, `${baseUrl}/`);
    for (const [key, value] of Object.entries({ ...params, 'pagination[page]': page, 'pagination[pageSize]': PAGE_SIZE })) {
      url.searchParams.set(key, String(value));
    }

    const body = await assertSuccessful({ baseUrl, token, endpoint: `${url.pathname}${url.search}` });
    if (!Array.isArray(body?.data)) throw new Error(`Strapi no devolvió una lista JSON en ${endpoint}.`);
    results.push(...body.data);

    const pageCount = body.meta?.pagination?.pageCount;
    if (Number.isInteger(pageCount) ? page >= pageCount : body.data.length < PAGE_SIZE) return results;
  }

  throw new Error(`La paginación de ${endpoint} excedió ${MAX_PAGES} páginas.`);
}

async function fetchLanding({ baseUrl, token, status }) {
  const endpoint = `/api/landing-profesional?status=${status}&populate[projects][populate][image]=true`;
  const result = await request({ baseUrl, token, endpoint });
  if (result.response.status === 401 || result.response.status === 403) {
    throw new Error(`Strapi respondió HTTP ${result.response.status} para GET /api/landing-profesional: ${apiError(result.body)}`);
  }
  if (result.response.status === 404 && result.body?.error?.status === 404) return null;
  if (!result.response.ok) {
    throw new Error(`Strapi respondió HTTP ${result.response.status} para GET /api/landing-profesional: ${apiError(result.body)}`);
  }
  return result.body?.data ?? null;
}

async function verifyWritePermissions({ baseUrl, token }) {
  const probes = [
    { method: 'POST', endpoint: '/api/categories', data: {}, accepts: (status, body) => status === 400 && body?.error?.name === 'ValidationError' },
    { method: 'POST', endpoint: '/api/posts', data: {}, accepts: (status, body) => status === 400 && body?.error?.name === 'ValidationError' },
    { method: 'PUT', endpoint: '/api/posts/ui-talks-import-permission-probe', data: {}, accepts: (status, body) => (status === 400 && body?.error?.name === 'ValidationError') || (status === 404 && body?.error?.status === 404) },
    { method: 'PUT', endpoint: '/api/landing-profesional', data: {}, accepts: (status, body) => status === 400 && body?.error?.name === 'ValidationError' },
  ];

  for (const probe of probes) {
    const { response, body } = await request({ baseUrl, token, ...probe });
    if (response.status === 401 || response.status === 403) {
      throw new Error(`Strapi respondió HTTP ${response.status} para ${probe.method} ${probe.endpoint}: ${apiError(body)}`);
    }
    if (!probe.accepts(response.status, body)) {
      throw new Error(`No se pudo confirmar permiso para ${probe.method} ${probe.endpoint}: HTTP ${response.status}: ${apiError(body)}`);
    }
  }
}

function indexDocumentsBySlug(documents, resourceName) {
  const bySlug = new Map();
  for (const document of documents) {
    const slug = document?.slug;
    if (!slug) continue;
    const records = bySlug.get(slug) || new Map();
    if (!document.documentId) throw new Error(`Strapi devolvió un ${resourceName} sin documentId para el slug "${slug}".`);
    records.set(document.documentId, document);
    bySlug.set(slug, records);
  }
  for (const [slug, records] of bySlug) {
    if (records.size > 1) throw new Error(`Ya existen varios documentos Strapi ${resourceName} con el slug "${slug}"; se detuvo para no duplicar.`);
  }
  return new Map([...bySlug].map(([slug, records]) => [slug, [...records.values()][0]]));
}

async function saveDocument({ baseUrl, token, method, endpoint, data }) {
  const body = await assertSuccessful({ baseUrl, token, method, endpoint, data });
  if (!body?.data || typeof body.data !== 'object') throw new Error(`Strapi no devolvió el documento guardado para ${method} ${endpoint}.`);
  return body.data;
}

function unwrapRelation(value) {
  if (value && typeof value === 'object' && 'data' in value) return value.data;
  return value;
}

async function main() {
  const envPath = path.join(CMS_DIR, '.env');
  let localEnv;
  try {
    localEnv = parseEnvFile(await readFile(envPath, 'utf8'));
  } catch (error) {
    throw new Error(`No se pudo leer cms/.env: ${error.message}`, { cause: error });
  }

  const baseUrlValue = process.env.STRAPI_URL || localEnv.STRAPI_URL;
  const token = process.env.STRAPI_IMPORT_TOKEN || localEnv.STRAPI_IMPORT_TOKEN;
  if (!baseUrlValue) throw new Error('Falta STRAPI_URL en el entorno o en cms/.env.');
  if (!token) throw new Error('Falta STRAPI_IMPORT_TOKEN en el entorno o en cms/.env. Configúralo como token de API con permisos de lectura, creación y actualización.');

  let parsedUrl;
  try {
    parsedUrl = new URL(baseUrlValue);
  } catch {
    throw new Error('STRAPI_URL debe ser una URL absoluta de Strapi.');
  }
  if (!['http:', 'https:'].includes(parsedUrl.protocol) || parsedUrl.username || parsedUrl.password) {
    throw new Error('STRAPI_URL debe usar HTTP o HTTPS y no incluir credenciales.');
  }
  const baseUrl = parsedUrl.origin;

  const [articlesSource, indexSource, aboutSource] = await Promise.all([
    readFile(path.join(ROOT, 'articulos.qmd'), 'utf8'),
    readFile(path.join(ROOT, 'index.qmd'), 'utf8'),
    readFile(path.join(ROOT, 'sobre-mi.qmd'), 'utf8'),
  ]);
  const { posts: sourcePosts, omittedCards } = parseStaticPosts(articlesSource, indexSource);
  const sourceLanding = parseLanding(aboutSource);
  const categoryNames = [...new Set(sourcePosts.map((post) => post.category))];

  const publishedPosts = await fetchAllPages({ baseUrl, token, endpoint: '/api/posts', params: { status: 'published', 'populate[category]': 'true' } });
  const draftPosts = await fetchAllPages({ baseUrl, token, endpoint: '/api/posts', params: { status: 'draft', 'populate[category]': 'true' } });
  const existingPosts = indexDocumentsBySlug([...publishedPosts, ...draftPosts], 'posts');
  const existingCategories = await fetchAllPages({ baseUrl, token, endpoint: '/api/categories' });
  const publishedLanding = await fetchLanding({ baseUrl, token, status: 'published' });
  const draftLanding = publishedLanding ? null : await fetchLanding({ baseUrl, token, status: 'draft' });
  const existingLanding = publishedLanding || draftLanding;

  const landingSchema = JSON.parse(await readFile(path.join(CMS_DIR, 'src/api/landing-profesional/content-types/landing-profesional/schema.json'), 'utf8'));
  const landingHasDraftAndPublish = landingSchema.options?.draftAndPublish === true;
  const categorySchema = JSON.parse(await readFile(path.join(CMS_DIR, 'src/api/category/content-types/category/schema.json'), 'utf8'));
  const postSchema = JSON.parse(await readFile(path.join(CMS_DIR, 'src/api/post/content-types/post/schema.json'), 'utf8'));
  if (categorySchema.info?.pluralName !== 'categories' || postSchema.info?.pluralName !== 'posts' || landingSchema.info?.singularName !== 'landing-profesional') {
    throw new Error('Los API IDs locales no coinciden con /api/posts, /api/categories y /api/landing-profesional; se detuvo antes de escribir.');
  }

  const categoryByName = new Map();
  for (const category of existingCategories) {
    const candidates = [normalize(category.name), normalize(category.slug)];
    for (const candidate of candidates) {
      const current = categoryByName.get(candidate);
      if (current && current.documentId !== category.documentId) {
        throw new Error(`Hay categorías existentes ambiguas para "${category.name}"; se detuvo antes de escribir.`);
      }
      categoryByName.set(candidate, category);
    }
  }

  await verifyWritePermissions({ baseUrl, token });

  const categoryDocuments = new Map();
  for (const name of categoryNames) {
    const slug = slugify(name);
    const existing = categoryByName.get(normalize(name)) || categoryByName.get(normalize(slug));
    const category = existing || await saveDocument({
      baseUrl,
      token,
      method: 'POST',
      endpoint: '/api/categories',
      data: { name, slug },
    });
    if (!existing) progress.categoriesCreated += 1;
    categoryDocuments.set(name, category);
  }

  for (const post of sourcePosts) {
    const existing = existingPosts.get(post.slug);
    const category = categoryDocuments.get(post.category);
    if (!category?.documentId) throw new Error(`No se pudo resolver el documentId de la categoría "${post.category}".`);

    const data = {
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      content: post.content,
      coverAlt: post.coverAlt,
      archivedAt: null,
      category: category.documentId,
      isFeatured: post.isFeatured,
      featuredOrder: post.featuredOrder,
    };
    const status = postSchema.options?.draftAndPublish === true ? '?status=published' : '';
    const method = existing ? 'PUT' : 'POST';
    const endpoint = existing
      ? `/api/posts/${encodeURIComponent(existing.documentId)}${status}`
      : `/api/posts${status}`;

    await saveDocument({ baseUrl, token, method, endpoint, data });
    if (existing) progress.postsUpdated += 1;
    else progress.postsCreated += 1;
  }

  const landingData = {
    heroTitle: sourceLanding.heroTitle,
    heroSubtitle: sourceLanding.heroSubtitle,
    aboutText: sourceLanding.aboutText,
    contactEmail: sourceLanding.contactEmail,
  };
  if (!existingLanding) {
    landingData.skills = sourceLanding.skills;
    landingData.projects = sourceLanding.projects;
  }
  const landingStatus = landingHasDraftAndPublish ? '?status=published' : '';
  await saveDocument({
    baseUrl,
    token,
    method: 'PUT',
    endpoint: `/api/landing-profesional${landingStatus}`,
    data: landingData,
  });
  progress.landingWritten = true;

  const verifiedPublishedPosts = await fetchAllPages({ baseUrl, token, endpoint: '/api/posts', params: { status: 'published', 'populate[category]': 'true' } });
  const verifiedDraftPosts = await fetchAllPages({ baseUrl, token, endpoint: '/api/posts', params: { status: 'draft', 'populate[category]': 'true' } });
  const verifiedCategories = await fetchAllPages({ baseUrl, token, endpoint: '/api/categories' });
  const verifiedLanding = await fetchLanding({ baseUrl, token, status: 'published' });
  const documentsBySlug = indexDocumentsBySlug([...verifiedPublishedPosts, ...verifiedDraftPosts], 'posts');

  for (const sourcePost of sourcePosts) {
    const matches = verifiedPublishedPosts.filter((post) => post.slug === sourcePost.slug);
    if (matches.length !== 1) throw new Error(`Verificación: "${sourcePost.slug}" tiene ${matches.length} versiones publicadas, se esperaba una.`);
    const post = matches[0];
    const category = unwrapRelation(post.category);
    if (!post.publishedAt || post.archivedAt) throw new Error(`Verificación: "${sourcePost.slug}" no está publicado o sigue archivado.`);
    if (post.title !== sourcePost.title || post.excerpt !== sourcePost.excerpt || post.content !== sourcePost.content) {
      throw new Error(`Verificación: title, excerpt o content de "${sourcePost.slug}" no coincide con articulos.qmd.`);
    }
    if (normalize(category?.name) !== normalize(sourcePost.category)) {
      throw new Error(`Verificación: categoría incorrecta para "${sourcePost.slug}".`);
    }
    if (Boolean(post.isFeatured) !== sourcePost.isFeatured || (post.featuredOrder ?? null) !== sourcePost.featuredOrder) {
      throw new Error(`Verificación: isFeatured/featuredOrder incorrectos para "${sourcePost.slug}".`);
    }
    if (!documentsBySlug.has(sourcePost.slug)) throw new Error(`Verificación: no se encontró "${sourcePost.slug}" en Strapi.`);
  }

  const sourceSlugs = new Set(sourcePosts.map((post) => post.slug));
  for (const slug of sourceSlugs) {
    const publishedMatches = verifiedPublishedPosts.filter((post) => post.slug === slug);
    const allDocumentIds = new Set([...verifiedPublishedPosts, ...verifiedDraftPosts].filter((post) => post.slug === slug).map((post) => post.documentId));
    if (publishedMatches.length !== 1 || allDocumentIds.size !== 1) {
      throw new Error(`Verificación: hay publicaciones duplicadas para el slug "${slug}".`);
    }
  }

  const verifiedCategoryNames = new Set(verifiedCategories.map((category) => normalize(category.name)));
  if (verifiedCategories.length !== categoryNames.length) {
    throw new Error(`Verificación: Strapi devuelve ${verifiedCategories.length} categorías; se esperaban ${categoryNames.length} del contenido original.`);
  }
  for (const name of categoryNames) {
    if (!verifiedCategoryNames.has(normalize(name))) throw new Error(`Verificación: falta la categoría "${name}".`);
  }
  if (verifiedPublishedPosts.length !== sourcePosts.length) {
    throw new Error(`Verificación: Strapi devuelve ${verifiedPublishedPosts.length} posts publicados; se esperaban ${sourcePosts.length}.`);
  }

  if (!verifiedLanding) throw new Error('Verificación: GET /api/landing-profesional no devolvió contenido publicado.');
  for (const [field, expected] of Object.entries({
    heroTitle: sourceLanding.heroTitle,
    heroSubtitle: sourceLanding.heroSubtitle,
    aboutText: sourceLanding.aboutText,
    contactEmail: sourceLanding.contactEmail,
  })) {
    if (verifiedLanding[field] !== expected) throw new Error(`Verificación: el campo landing ${field} no coincide con sobre-mi.qmd.`);
  }
  if (!verifiedLanding.publishedAt) throw new Error('Verificación: la landing profesional no está publicada.');
  if (!existingLanding && (verifiedLanding.skills || (Array.isArray(verifiedLanding.projects) && verifiedLanding.projects.length > 0))) {
    throw new Error('Verificación: skills o projects contienen datos que no se extrajeron de sobre-mi.qmd.');
  }

  const verifiedFeatured = verifiedPublishedPosts.filter((post) => sourceSlugs.has(post.slug) && post.isFeatured === true);
  if (verifiedFeatured.length !== 5) throw new Error(`Verificación: hay ${verifiedFeatured.length} destacados migrados; se esperaban cinco tras omitir la tarjeta sin correspondencia.`);

  console.log(`Importación Strapi completada: ${progress.postsCreated} posts creados, ${progress.postsUpdated} actualizados, ${progress.categoriesCreated} categorías creadas y landing profesional publicada.`);
  console.log(`Verificación real: ${sourcePosts.length} posts publicados sin duplicados; ${categoryNames.length} categorías de origen; ${verifiedFeatured.length} destacados enlazados (órdenes 2–6).`);
  console.log(`Landing: heroTitle, heroSubtitle, aboutText y contactEmail importados; skills vacío y projects sin elementos concretos en sobre-mi.qmd.`);
  if (omittedCards.length) console.log(`Tarjeta omitida por instrucción: "${omittedCards[0].title}" (orden ${omittedCards[0].order}); no corresponde claramente a un post QMD.`);
}

main().catch((error) => {
  console.error(`Importación detenida: ${error.message}`);
  console.error(`Estado parcial: ${progress.categoriesCreated} categorías creadas, ${progress.postsCreated} posts creados, ${progress.postsUpdated} posts actualizados, landing escrita=${progress.landingWritten ? 'sí' : 'no'}.`);
  process.exitCode = 1;
});

