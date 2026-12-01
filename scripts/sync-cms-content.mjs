import { readFile, mkdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PAGE_SIZE = 100;
const MAX_PAGES = 20;
const SYNC_TIMEOUT_MS = 55_000;

export function parseEnvFile(contents) {
  const values = {};

  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match) continue;

    let value = match[2];
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, '').trim();
    }

    values[match[1]] = value;
  }

  return values;
}

export async function loadEnvironment(rootDir, environment = process.env) {
  let localValues = {};

  if (environment.NODE_ENV !== 'production') {
    try {
      localValues = parseEnvFile(await readFile(path.join(rootDir, 'cms', '.env'), 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw new Error(`No se pudo leer cms/.env: ${error.message}`, { cause: error });
      }
    }
  }

  const value = (name) => environment[name] || localValues[name];
  const baseUrl = value('STRAPI_URL') || (environment.NODE_ENV === 'production' ? '' : 'http://localhost:1337');
  const token = value('STRAPI_READ_TOKEN');

  if (!baseUrl) {
    throw new Error('Falta STRAPI_URL en las variables del entorno de despliegue.');
  }

  let parsedBaseUrl;
  try {
    parsedBaseUrl = new URL(baseUrl);
  } catch {
    throw new Error('STRAPI_URL debe ser una URL absoluta de Strapi.');
  }

  if (!['http:', 'https:'].includes(parsedBaseUrl.protocol) || parsedBaseUrl.username || parsedBaseUrl.password) {
    throw new Error('STRAPI_URL debe usar HTTP o HTTPS y no debe incluir credenciales.');
  }

  if (!token) {
    throw new Error(
      environment.NODE_ENV === 'production'
        ? 'Falta STRAPI_READ_TOKEN en las variables del entorno de despliegue.'
        : 'Falta STRAPI_READ_TOKEN. Configura un token de API de solo lectura en cms/.env o en el entorno local.'
    );
  }

  return { baseUrl: parsedBaseUrl.origin, token };
}

function appendParams(url, entries) {
  for (const [key, value] of entries) {
    url.searchParams.set(key, value);
  }
  return url;
}

function postQuery(page) {
  return [
    ['status', 'published'],
    ['filters[archivedAt][$null]', 'true'],
    ['populate[category]', 'true'],
    ['populate[coverImage]', 'true'],
    ['populate[seo][populate][shareImage]', 'true'],
    ['sort[0]', 'publishedAt:desc'],
    ['pagination[page]', String(page)],
    ['pagination[pageSize]', String(PAGE_SIZE)],
    ['pagination[withCount]', 'true'],
  ];
}

function categoryQuery(page) {
  return [
    ['pagination[page]', String(page)],
    ['pagination[pageSize]', String(PAGE_SIZE)],
    ['pagination[withCount]', 'true'],
    ['sort[0]', 'name:asc'],
  ];
}

function landingQuery() {
  return [
    ['status', 'published'],
    ['populate[profileImage]', 'true'],
    ['populate[projects][populate][image]', 'true'],
    ['populate[services][populate]', '*'],
    ['populate[experience][populate]', '*'],
    ['populate[testimonials][populate][image]', 'true'],
    ['populate[links][populate]', '*'],
    ['populate[seo][populate][shareImage]', 'true'],
  ];
}

function productQuery() {
  return [
    ['status', 'published'],
    ['populate[heroImage]', 'true'],
    ['populate[gallery][populate][image]', 'true'],
    ['populate[features][populate]', '*'],
    ['populate[benefits][populate]', '*'],
    ['populate[plans][populate]', '*'],
    ['populate[actions][populate]', '*'],
    ['populate[faqs][populate]', '*'],
    ['populate[testimonials][populate][image]', 'true'],
    ['populate[seo][populate][shareImage]', 'true'],
  ];
}

function blogSettingsQuery() {
  return [
    ['status', 'published'],
    ['populate[seo][populate][shareImage]', 'true'],
    ['populate[footerLinks][populate]', '*'],
  ];
}

async function requestJson({ baseUrl, token, endpoint, params = [], fetchImpl = fetch, allowNotFound = false, deadlineAt }) {
  const url = appendParams(new URL(endpoint, `${baseUrl}/`), params);
  let response;
  const remainingMs = deadlineAt === undefined ? 10_000 : deadlineAt - Date.now();
  if (remainingMs <= 0) {
    throw new Error(`Se agotó el límite total de sincronización antes de consultar ${endpoint}.`);
  }

  try {
    response = await fetchImpl(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(Math.min(10_000, Math.max(1, Math.floor(remainingMs)))),
    });
  } catch (error) {
    throw new Error(`No se pudo conectar con Strapi (${endpoint}): ${error.message}`, { cause: error });
  }

  console.log(`Strapi ${endpoint}: HTTP ${response.status}`);

  let body;
  try {
    body = await response.json();
  } catch (error) {
    throw new Error(`Strapi devolvió una respuesta JSON inválida para ${endpoint}.`, { cause: error });
  }

  if (allowNotFound && response.status === 404 && body?.error?.status === 404) {
    return null;
  }

  if (!response.ok) {
    const reason =
      response.status === 401 || response.status === 403
        ? 'Autenticación o permisos insuficientes; verifica STRAPI_READ_TOKEN.'
        : `Strapi respondió HTTP ${response.status}.`;
    throw new Error(`${reason} Endpoint: ${endpoint}.`);
  }

  return body;
}

async function fetchAllPages({ baseUrl, token, endpoint, query, fetchImpl, deadlineAt }) {
  const results = [];
  let expectedPages;

  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const body = await requestJson({
      baseUrl,
      token,
      endpoint,
      params: query(page),
      fetchImpl,
      deadlineAt,
    });

    if (!Array.isArray(body?.data)) {
      throw new Error(`La respuesta de ${endpoint} no contiene una lista JSON en "data".`);
    }

    const pagination = body.meta?.pagination;
    if (pagination?.pageCount !== undefined) {
      if (!Number.isInteger(pagination.pageCount) || pagination.pageCount < 0) {
        throw new Error(`Strapi devolvió metadatos de paginación inválidos en ${endpoint}.`);
      }
      expectedPages = pagination.pageCount;
    }

    results.push(...body.data);
    console.log(`${endpoint}: ${body.data.length} registros recibidos (acumulado ${results.length}, página ${page}).`);

    if (expectedPages !== undefined ? page >= expectedPages : body.data.length < PAGE_SIZE) {
      return results;
    }
  }

  throw new Error(`La paginación de ${endpoint} excedió el límite de seguridad de ${MAX_PAGES} páginas.`);
}

export async function fetchCmsContent({ baseUrl, token, fetchImpl = fetch, deadlineAt }) {
  console.log('Consultando posts publicados y no archivados.');
  const posts = await fetchAllPages({
    baseUrl,
    token,
    endpoint: '/api/posts',
    query: postQuery,
    fetchImpl,
    deadlineAt,
  });
  console.log('Consultando categorías.');
  const categories = await fetchAllPages({
    baseUrl,
    token,
    endpoint: '/api/categories',
    query: categoryQuery,
    fetchImpl,
    deadlineAt,
  });
  console.log('Consultando landing profesional.');
  const landingResponse = await requestJson({
    baseUrl,
    token,
    endpoint: '/api/landing-profesional',
    params: landingQuery(),
    fetchImpl,
    allowNotFound: true,
    deadlineAt,
  });

  console.log('Consultando configuración editorial del blog.');
  const blogSettingsResponse = await requestJson({
    baseUrl,
    token,
    endpoint: '/api/blog-settings',
    params: blogSettingsQuery(),
    fetchImpl,
    allowNotFound: true,
    deadlineAt,
  });

  console.log('Consultando landing de producto.');
  const productResponse = await requestJson({
    baseUrl,
    token,
    endpoint: '/api/landing-producto',
    params: productQuery(),
    fetchImpl,
    allowNotFound: true,
    deadlineAt,
  });

  console.log(`Landing profesional: ${landingResponse?.data ? 1 : 0} registro recibido.`);
  console.log(`Configuración del blog: ${blogSettingsResponse?.data ? 1 : 0} registro recibido.`);
  console.log(`Landing de producto: ${productResponse?.data ? 1 : 0} registro recibido.`);

  return {
    posts: uniquePublishedPosts(posts),
    categories,
    landing: landingResponse?.data ?? null,
    blogSettings: blogSettingsResponse?.data ?? null,
    product: productResponse?.data ?? null,
  };
}

function relationValue(value) {
  if (value && typeof value === 'object' && 'data' in value) return value.data;
  return value;
}

function uniquePublishedPosts(posts) {
  const unique = new Map();

  for (const post of posts) {
    if (!post || typeof post !== 'object') {
      throw new Error('Strapi devolvió un post con formato inválido.');
    }

    if (!post.publishedAt || post.archivedAt) continue;

    if (typeof post.documentId !== 'string' || !post.documentId || typeof post.title !== 'string' || !post.title) {
      throw new Error('Strapi devolvió un post publicado sin documentId o título.');
    }

    if (typeof post.slug !== 'string' || !post.slug) {
      throw new Error(`El post "${post.title}" no tiene un slug válido.`);
    }

    unique.set(post.documentId, post);
  }

  return [...unique.values()];
}

function normalizeLabel(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[-_]+/g, ' ')
    .toLocaleLowerCase('es')
    .trim()
    .replace(/\s+/g, ' ');
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => {
    const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return entities[character];
  });
}

function safeSlug(value) {
  return (
    String(value)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('en')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'post'
  );
}

function unwrapSingleRelation(value) {
  const unwrapped = relationValue(value);
  return Array.isArray(unwrapped) ? unwrapped[0] || null : unwrapped || null;
}

function publicMediaUrl(media, baseUrl) {
  const item = unwrapSingleRelation(media);
  if (!item?.url) return '';

  let url;
  try {
    url = new URL(item.url, `${baseUrl}/`);
  } catch {
    throw new Error('Strapi devolvió una URL de imagen inválida.');
  }

  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Strapi devolvió una URL de imagen no segura.');
  }

  return url.href;
}

function publicProjectUrl(value) {
  if (!value) return '';

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Landing profesional contiene una URL de proyecto inválida.');
  }

  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Landing profesional contiene una URL de proyecto no segura.');
  }

  return url.href;
}

function publicActionUrl(value) {
  if (!value) return '';

  const text = String(value).trim();
  if (!text || text.startsWith('//')) return '';

  let url;
  try {
    url = new URL(text, 'https://uitalks.invalid');
  } catch {
    return '';
  }

  if (url.origin === 'https://uitalks.invalid') return text;
  if (!['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol) || url.username || url.password) return '';
  return url.href;
}

function renderImage(media, alt, baseUrl, className = '') {
  const src = publicMediaUrl(media, baseUrl);
  if (!src) return '';
  return `<img${className ? ` class="${className}"` : ''} src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy">`;
}

function formatPublishedDate(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.valueOf())
    ? ''
    : new Intl.DateTimeFormat('es', { dateStyle: 'long', timeZone: 'UTC' }).format(date);
}

function renderProjectLink(url, label, className = '') {
  const safeUrl = publicActionUrl(url);
  if (!safeUrl) return '';
  return `<a${className ? ` class="${className}"` : ''} href="${escapeHtml(safeUrl)}"${safeUrl.startsWith('http') ? ' rel="noopener noreferrer"' : ''}>${escapeHtml(label)}</a>`;
}

function renderInlineMarkdown(value) {
  const pattern = /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_|`[^`]+`)/g;
  const output = [];
  let cursor = 0;

  for (const match of value.matchAll(pattern)) {
    const [token] = match;
    const start = match.index;
    output.push(escapeHtml(value.slice(cursor, start)));

    const link = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const href = publicActionUrl(link[2]);
      output.push(href ? `<a href="${escapeHtml(href)}" rel="noopener noreferrer">${escapeHtml(link[1])}</a>` : escapeHtml(link[1]));
    } else if (token.startsWith('**') || token.startsWith('__')) {
      output.push(`<strong>${escapeHtml(token.slice(2, -2))}</strong>`);
    } else if (token.startsWith('`')) {
      output.push(`<code>${escapeHtml(token.slice(1, -1))}</code>`);
    } else {
      output.push(`<em>${escapeHtml(token.slice(1, -1))}</em>`);
    }

    cursor = start + token.length;
  }

  output.push(escapeHtml(value.slice(cursor)));
  return output.join('');
}

function decodeHtmlEntities(value) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, code) => {
    if (code[0] === '#') {
      const point = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(point) && point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : entity;
    }
    return named[code.toLowerCase()] ?? entity;
  });
}

// Los posts importados del sitio estático guardaron HTML en `content`, pero el campo es Markdown.
// Se convierte a Markdown (y se quitan la cabecera duplicada: categoría, título, metadatos e intro)
// para que renderContent lo escape y lo dibuje igual que un post escrito en el CMS.
export function legacyHtmlToMarkdown(content) {
  const source = String(content || '');
  if (!/<\/?(p|h[1-6]|div|ul|ol|li|blockquote|br)\b[^>]*>/i.test(source)) return source;

  const inline = (html) => decodeHtmlEntities(
    html
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**')
      .replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*')
      .replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
      .replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim(),
  );

  const blocks = [];
  const blockPattern = /<(h[1-6]|p|div|li|blockquote)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
  for (const [, tag, attributes, inner] of source.matchAll(blockPattern)) {
    const name = tag.toLowerCase();
    if (name === 'h1' || /class="[^"]*\b(detail-meta|detail-intro|category-label)\b/i.test(attributes)) continue;
    const text = inline(inner);
    if (!text) continue;
    if (/^h[2-6]$/.test(name)) blocks.push(`${'#'.repeat(Math.min(Number(name[1]) - 1, 3))} ${text}`);
    else if (name === 'li') blocks.push(`- ${text}`);
    else if (name === 'blockquote') blocks.push(`> ${text}`);
    else blocks.push(text);
  }
  return blocks
    .map((block, index) => (index && !(block.startsWith('- ') && blocks[index - 1].startsWith('- ')) ? '\n\n' : index ? '\n' : '') + block)
    .join('');
}

function renderContent(content) {
  const lines = legacyHtmlToMarkdown(content).replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let paragraph = [];
  let list = [];
  let quote = [];

  const flushParagraph = () => {
    if (!paragraph.length) return;
    blocks.push(`<p>${paragraph.map(renderInlineMarkdown).join('<br>')}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (!list.length) return;
    blocks.push(`<ul>${list.map((item) => `<li>${renderInlineMarkdown(item)}</li>`).join('')}</ul>`);
    list = [];
  };
  const flushQuote = () => {
    if (!quote.length) return;
    blocks.push(`<blockquote><p>${quote.map(renderInlineMarkdown).join('<br>')}</p></blockquote>`);
    quote = [];
  };

  for (const line of lines) {
    const heading = line.match(/^\s{0,3}(#{1,3})\s+(.+)$/);
    const listItem = line.match(/^\s*[-*+]\s+(.+)$/);
    const quoteLine = line.match(/^\s*>\s?(.*)$/);

    if (!line.trim()) {
      flushParagraph();
      flushList();
      flushQuote();
    } else if (heading) {
      flushParagraph();
      flushList();
      flushQuote();
      const level = Math.min(heading[1].length + 1, 4);
      blocks.push(`<h${level}>${renderInlineMarkdown(heading[2])}</h${level}>`);
    } else if (listItem) {
      flushParagraph();
      flushQuote();
      list.push(listItem[1]);
    } else if (quoteLine) {
      flushParagraph();
      flushList();
      quote.push(quoteLine[1]);
    } else {
      flushList();
      flushQuote();
      paragraph.push(line);
    }
  }

  flushParagraph();
  flushList();
  flushQuote();
  return blocks.join('\n');
}

function renderSeoMeta(seo, baseUrl, fallbackTitle = '', fallbackDescription = '', fallbackImage = null) {
  if (!seo && !fallbackTitle && !fallbackDescription) return '';

  const component = seo && typeof seo === 'object' ? seo : {};
  const title = typeof component.metaTitle === 'string' && component.metaTitle.trim()
    ? component.metaTitle.trim()
    : fallbackTitle;
  const description = typeof component.metaDescription === 'string' && component.metaDescription.trim()
    ? component.metaDescription.trim()
    : fallbackDescription;
  const image = publicMediaUrl(component.shareImage || fallbackImage, baseUrl);
  const canonicalUrl = component.canonicalUrl ? publicProjectUrl(component.canonicalUrl) : '';
  const tags = [];

  if (title) {
    tags.push(`<meta property="og:title" content="${escapeHtml(title)}">`);
    tags.push(`<meta name="twitter:title" content="${escapeHtml(title)}">`);
    const safeTitle = JSON.stringify(title).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');
    tags.push(`<script>document.title = ${safeTitle};</script>`);
  }
  if (description) {
    tags.push(`<meta name="description" content="${escapeHtml(description)}">`);
    tags.push(`<meta property="og:description" content="${escapeHtml(description)}">`);
    tags.push(`<meta name="twitter:description" content="${escapeHtml(description)}">`);
  }
  if (image) {
    tags.push(`<meta property="og:image" content="${escapeHtml(image)}">`);
    tags.push(`<meta name="twitter:image" content="${escapeHtml(image)}">`);
  }
  tags.push('<meta property="og:type" content="website">');
  if (image) tags.push('<meta name="twitter:card" content="summary_large_image">');
  if (canonicalUrl) tags.push(`<link rel="canonical" href="${escapeHtml(canonicalUrl)}">`);
  if (component.noIndex === true) tags.push('<meta name="robots" content="noindex,nofollow">');
  return tags.join('\n');
}

async function readArticleArtwork(articlesPath, indexPath) {
  const [articlesSource, indexSource] = await Promise.all([
    articlesPath ? readFile(articlesPath, 'utf8') : '',
    indexPath ? readFile(indexPath, 'utf8') : '',
  ]);
  const collect = (source, pattern) => {
    const artwork = new Map();
    for (const [, slug, markup] of source.matchAll(pattern)) artwork.set(slug, markup.trim());
    return artwork;
  };

  return {
    articles: collect(articlesSource, /<template id="cms-artwork-([a-z0-9-]+)">([\s\S]*?)<\/template>/g),
    home: collect(indexSource, /<template id="cms-home-artwork-([a-z0-9-]+)">([\s\S]*?)<\/template>/g),
  };
}

function renderArticleCard(post, baseUrl, { featured = false, home = false, articleArtwork = new Map(), homeArtwork = new Map() } = {}) {
  const slug = safeSlug(post.slug);
  const category = unwrapSingleRelation(post.category);
  const categoryName = category?.name || 'Sin categoría';
  const image = renderImage(post.coverImage, post.coverAlt || post.title, baseUrl);
  const visual = image
    ? `<div class="article-visual cms-article-visual">${image}</div>`
    : (home ? homeArtwork.get(slug) : null) || articleArtwork.get(slug) || `<div class="article-visual cms-article-visual"><span class="cms-image-placeholder" aria-hidden="true">UI Talks</span></div>`;
  const classes = ['article-card', 'searchable-card', home ? 'cms-home-card' : 'cms-article-card'];
  if (featured && !home) classes.push('article-card--featured');
  const heading = home ? 'h3' : 'h2';
  const destination = home ? `articulos.html#detail-cms-${slug}` : `#detail-cms-${slug}`;
  const byline = [post.authorName, formatPublishedDate(post.publishedAt)].filter(Boolean).join(' · ');

  return `<article id="cms-${slug}" class="${classes.join(' ')}" data-category="${escapeHtml(categoryName)}">
        ${visual}
        <div class="article-body">
          <div class="article-card-top"><span class="category-label">${escapeHtml(categoryName)}</span>${featured ? '<span class="featured-tag">DESTACADO</span>' : ''}</div>
          <${heading}>${escapeHtml(post.title)}</${heading}>
          ${post.excerpt ? `<p>${escapeHtml(post.excerpt)}</p>` : '<p></p>'}
          <div class="article-footer">
            ${byline ? `<div class="author-meta"><span>${escapeHtml(byline)}</span></div>` : '<span></span>'}
            <a class="read-link" href="${destination}">Leer artículo →</a>
          </div>
        </div>
      </article>`;
}

function renderArticleDetail(post, baseUrl) {
  const slug = safeSlug(post.slug);
  const category = unwrapSingleRelation(post.category);
  const categoryName = category?.name || 'Sin categoría';
  const body = renderContent(post.content);
  const image = renderImage(post.coverImage, post.coverAlt || post.title, baseUrl, 'cms-detail-image');
  const excerpt = post.excerpt ? `<p class="detail-intro">${escapeHtml(post.excerpt)}</p>` : '';
  const date = formatPublishedDate(post.publishedAt);
  const byline = [post.authorName, date].filter(Boolean).join(' · ');
  const seo = post.seo && typeof post.seo === 'object' ? post.seo : {};
  const seoTitle = seo.metaTitle || post.title;
  const seoDescription = seo.metaDescription || post.excerpt || '';
  const seoImage = publicMediaUrl(seo.shareImage || post.coverImage, baseUrl);
  const canonicalUrl = seo.canonicalUrl ? publicProjectUrl(seo.canonicalUrl) : '';

  return `<article class="article-detail cms-article-detail" id="detail-cms-${slug}" data-source-card="cms-${slug}" data-seo-title="${escapeHtml(seoTitle)}" data-seo-description="${escapeHtml(seoDescription)}" data-seo-image="${escapeHtml(seoImage)}" data-seo-canonical="${escapeHtml(canonicalUrl)}" data-seo-no-index="${seo.noIndex === true}" hidden>
        <a class="detail-back" href="#lista-articulos">← Volver a los artículos</a>
        <div class="detail-image">${image}</div>
        <div class="detail-copy">
          <div class="category-label">${escapeHtml(categoryName)}</div>
          <h1>${escapeHtml(post.title)}</h1>
          ${byline ? `<p class="detail-meta">${escapeHtml(byline)}</p>` : ''}
          ${excerpt}
          ${body}
        </div>
      </article>`;
}

function renderServiceCards(items) {
  return (Array.isArray(items) ? items : [])
    .filter((item) => typeof item?.title === 'string' && item.title.trim())
    .map((item) => `<article class="cms-service-card"><h3>${escapeHtml(item.title)}</h3>${item.description ? renderContent(item.description) : ''}</article>`)
    .join('\n');
}

function renderExperience(items) {
  return (Array.isArray(items) ? items : [])
    .filter((item) => typeof item?.role === 'string' && item.role.trim())
    .map((item) => {
      const dates = [item.startDate, item.current ? 'Actualidad' : item.endDate]
        .filter(Boolean)
        .map((date) => date === 'Actualidad' ? date : String(date).slice(0, 4))
        .join(' — ');
      return `<article class="cms-experience-item"><div class="cms-experience-heading"><h3>${escapeHtml(item.role)}</h3>${dates ? `<span>${escapeHtml(dates)}</span>` : ''}</div>${item.organization ? `<p class="cms-experience-organization">${escapeHtml(item.organization)}</p>` : ''}${item.description ? renderContent(item.description) : ''}</article>`;
    })
    .join('\n');
}

function renderTestimonials(items, baseUrl) {
  return (Array.isArray(items) ? items : [])
    .filter((item) => typeof item?.quote === 'string' && item.quote.trim() && typeof item?.name === 'string' && item.name.trim())
    .map((item) => {
      const image = renderImage(item.image, item.name, baseUrl, 'cms-testimonial-image');
      return `<figure class="cms-testimonial-card">${image ? `<div>${image}</div>` : ''}<blockquote>${renderContent(item.quote)}</blockquote><figcaption><strong>${escapeHtml(item.name)}</strong>${item.role ? `<span>${escapeHtml(item.role)}</span>` : ''}</figcaption></figure>`;
    })
    .join('\n');
}

function compareFeatured(a, b) {
  const orderA = Number.isInteger(a.featuredOrder) ? a.featuredOrder : Number.MAX_SAFE_INTEGER;
  const orderB = Number.isInteger(b.featuredOrder) ? b.featuredOrder : Number.MAX_SAFE_INTEGER;
  if (orderA !== orderB) return orderA - orderB;
  return String(b.publishedAt).localeCompare(String(a.publishedAt));
}

function blogHomeMarkup(settings, categories) {
  const value = (name) => typeof settings?.[name] === 'string' ? settings[name].trim() : '';
  const meta = [value('editionLabel'), value('editorialLabel'), value('updatedLabel')]
    .filter(Boolean)
    .map((label) => `<span>${escapeHtml(label)}</span>`)
    .join('');
  const hero = value('heroTitle') || value('heroDescription')
    ? `<section class="hero-card">${value('heroKicker') ? `<div class="hero-kicker">${escapeHtml(value('heroKicker'))}</div>` : ''}${value('heroTitle') ? `<h1>${escapeHtml(value('heroTitle'))}</h1>` : ''}${value('heroDescription') ? `<p class="hero-description">${escapeHtml(value('heroDescription'))}</p>` : ''}${renderProjectLink(value('heroCtaUrl'), value('heroCtaLabel'), 'primary-button')}</section>`
    : '';
  const newsletter = value('newsletterTitle') || value('newsletterDescription')
    ? `<section class="newsletter-card"><div class="newsletter-heading"><h2>${escapeHtml(value('newsletterTitle'))}</h2></div>${value('newsletterDescription') ? `<p>${escapeHtml(value('newsletterDescription'))}</p>` : ''}</section>`
    : '';
  const articleHeading = value('articleSectionTitle') || value('articleSectionLabel')
    ? `<div class="home-section-heading">${value('articleSectionLabel') ? `<span class="eyebrow">${escapeHtml(value('articleSectionLabel'))}</span>` : ''}${value('articleSectionTitle') ? `<h2>${escapeHtml(value('articleSectionTitle'))}</h2>` : ''}${renderProjectLink('articulos.html', value('articleSectionLinkLabel'))}</div>`
    : '';
  const topics = categories
    .filter((category) => category?.name)
    .map((category) => `<a href="articulos.html?category=${encodeURIComponent(category.name)}#archivo-articulos">${escapeHtml(category.name)}</a>`)
    .join('');
  const topicsSection = topics
    ? `<section class="topics-card" aria-labelledby="cms-topics-title"><div class="eyebrow" id="cms-topics-title">EXPLORAR TEMAS</div><div class="topic-pills">${topics}</div></section>`
    : '';
  const quote = value('editorialQuote')
    ? `<blockquote class="editorial-quote"><span aria-hidden="true">“</span><p>${escapeHtml(value('editorialQuote'))}</p>${value('quoteAttribution') ? `<cite>${escapeHtml(value('quoteAttribution'))}</cite>` : ''}</blockquote>`
    : '';
  const compendium = value('compendiumTitle') || value('compendiumDescription')
    ? `<section class="compendium-card"><div><div class="eyebrow">${escapeHtml(value('compendiumTitle'))}</div>${value('compendiumDescription') ? `<p>${escapeHtml(value('compendiumDescription'))}</p>` : ''}</div>${renderProjectLink('articulos.html', value('compendiumLinkLabel'), 'compendium-link')}</section>`
    : '';
  const footerLinks = (Array.isArray(settings?.footerLinks) ? settings.footerLinks : [])
    .map((link) => renderProjectLink(link.url, link.label))
    .filter(Boolean)
    .join('');
  const footer = value('footerCopyright') || footerLinks
    ? `<footer class="site-footer">${value('footerCopyright') ? `<span>${escapeHtml(value('footerCopyright'))}</span>` : ''}${footerLinks ? `<nav aria-label="Enlaces del pie de página">${footerLinks}</nav>` : ''}</footer>`
    : '';
  const archiveNewsletter = value('newsletterTitle') || value('newsletterDescription')
    ? `<section class="newsletter-card archive-newsletter" aria-label="${escapeHtml(value('newsletterTitle'))}"><div class="newsletter-copy"><div class="newsletter-heading"><h2>${escapeHtml(value('newsletterTitle'))}</h2></div>${value('newsletterDescription') ? `<p>${escapeHtml(value('newsletterDescription'))}</p>` : ''}</div></section>`
    : '';

  return {
    markup: `<main class="page-content home-page">${meta ? `<div class="meta-line">${meta}</div>` : ''}${hero}${newsletter}<section class="home-articles" aria-label="Artículos destacados">${articleHeading}<div class="home-article-grid"><div id="cms-featured-card-slot"></div></div></section>${topicsSection || quote || compendium ? `<section class="home-editorial-grid">${topicsSection}${quote}${compendium}</section>` : ''}${footer}</main>`,
    archiveNewsletter,
  };
}

function professionalMarkup(landing, baseUrl) {
  if (!landing) return '';

  const heroTitle = typeof landing.heroTitle === 'string' ? landing.heroTitle.trim() : '';
  const heroSubtitle = typeof landing.heroSubtitle === 'string' ? landing.heroSubtitle.trim() : '';
  const aboutText = typeof landing.aboutText === 'string' ? landing.aboutText.trim() : '';
  const skills = typeof landing.skills === 'string' ? landing.skills.trim() : '';
  const contactEmail = typeof landing.contactEmail === 'string' ? landing.contactEmail.trim() : '';
  const contactPhone = typeof landing.contactPhone === 'string' ? landing.contactPhone.trim() : '';
  const contactLocation = typeof landing.contactLocation === 'string' ? landing.contactLocation.trim() : '';
  const profileImage = renderImage(landing.profileImage, heroTitle || 'Imagen de perfil', baseUrl, 'cms-profile-image');
  const profileCard = heroTitle || heroSubtitle || profileImage
    ? `<section class="profile-card" aria-label="Perfil profesional"><div class="profile-art"${profileImage ? '' : ' aria-hidden="true"'}>${profileImage || '<div class="profile-art-grid"></div><div class="profile-art-ring"></div>'}</div><div class="profile-intro">${heroTitle ? `<h1 id="profile-title">${escapeHtml(heroTitle)}</h1>` : ''}${heroSubtitle ? `<p class="profile-subtitle">${escapeHtml(heroSubtitle)}</p>` : ''}</div></section>`
    : '';
  const aboutSection = aboutText
    ? `<section class="history-card" aria-labelledby="cms-about-title"><div class="eyebrow">SOBRE MÍ</div><h2 id="cms-about-title">Sobre mí</h2>${renderContent(aboutText)}</section>`
    : '';
  const skillsSection = skills
    ? `<section class="history-card cms-skills" aria-labelledby="cms-skills-title"><div class="eyebrow">HABILIDADES</div><h2 id="cms-skills-title">Habilidades</h2>${renderContent(skills)}</section>`
    : '';
  const contactItems = [
    contactEmail ? `<a href="mailto:${escapeHtml(contactEmail)}">${escapeHtml(contactEmail)}</a>` : '',
    contactPhone ? `<a href="tel:${escapeHtml(contactPhone.replace(/[^+\d]/g, ''))}">${escapeHtml(contactPhone)}</a>` : '',
    contactLocation ? `<span>${escapeHtml(contactLocation)}</span>` : '',
  ].filter(Boolean);
  const externalLinks = (Array.isArray(landing.links) ? landing.links : [])
    .map((link) => renderProjectLink(link.url, link.label))
    .filter(Boolean)
    .join('');
  const contactSection = contactItems.length || externalLinks
    ? `<aside class="about-side-column"><section class="contact-card" aria-labelledby="cms-contact-title"><div class="eyebrow">CONTACTO</div><h2 id="cms-contact-title">Contacto</h2>${contactEmail ? `<a class="contact-button" href="mailto:${escapeHtml(contactEmail)}">Enviar correo →</a>` : ''}<div class="contact-email">${contactItems.join('')}${externalLinks ? `<div class="cms-external-links">${externalLinks}</div>` : ''}</div></section></aside>`
    : '';
  const aboutGrid = aboutSection || skillsSection || contactSection
    ? `<div class="about-grid${contactSection ? '' : ' about-grid--single'}"><div class="about-main-column">${aboutSection}${skillsSection}</div>${contactSection}</div>`
    : '';
  const services = renderServiceCards(landing.services);
  const servicesSection = services
    ? `<section class="cms-content-section" aria-labelledby="cms-services-title"><div class="eyebrow">SERVICIOS</div><h2 id="cms-services-title">Servicios</h2><div class="cms-service-grid">${services}</div></section>`
    : '';
  const experiences = renderExperience(landing.experience);
  const experienceSection = experiences
    ? `<section class="cms-content-section" aria-labelledby="cms-experience-title"><div class="eyebrow">TRAYECTORIA</div><h2 id="cms-experience-title">Experiencia</h2><div class="cms-experience-list">${experiences}</div></section>`
    : '';
  const projectCards = (Array.isArray(landing.projects) ? landing.projects : [])
    .filter((project) => project && typeof project.title === 'string' && project.title.trim())
    .map((project) => {
      const image = renderImage(project.image, project.imageAlt || project.title, baseUrl, 'cms-project-image');
      const link = project.url ? publicProjectUrl(project.url) : '';
      const title = escapeHtml(project.title);
      return `<article class="cms-project-card"><h3>${link ? `<a href="${escapeHtml(link)}" rel="noopener noreferrer">${title}</a>` : title}</h3>${project.description ? renderContent(project.description) : ''}${image}</article>`;
    })
    .join('\n');
  const projectsSection = projectCards
    ? `<section class="cms-projects" aria-labelledby="cms-projects-title"><div class="eyebrow">PORTAFOLIO</div><h2 id="cms-projects-title">Proyectos destacados</h2><div class="cms-project-grid">${projectCards}</div></section>`
    : '';
  const testimonials = renderTestimonials(landing.testimonials, baseUrl);
  const testimonialsSection = testimonials
    ? `<section class="cms-content-section" aria-labelledby="cms-profile-testimonials-title"><div class="eyebrow">RECOMENDACIONES</div><h2 id="cms-profile-testimonials-title">Testimonios</h2><div class="cms-testimonial-grid">${testimonials}</div></section>`
    : '';

  return `${profileCard}${aboutGrid}${servicesSection}${experienceSection}${projectsSection}${testimonialsSection}`;
}

function productMarkup(product, baseUrl) {
  if (!product) {
    return '<section class="product-empty-state" aria-labelledby="product-empty-title"><div class="eyebrow">INFORMACIÓN PENDIENTE</div><h1 id="product-empty-title">Producto</h1><p>La información de este producto está pendiente de publicación.</p></section>';
  }

  const name = typeof product.name === 'string' ? product.name.trim() : '';
  const image = renderImage(product.heroImage, name, baseUrl, 'cms-product-hero-image');
  const actions = (Array.isArray(product.actions) ? product.actions : [])
    .map((action) => {
      const label = typeof action?.label === 'string' ? action.label.trim() : '';
      const url = publicActionUrl(action?.url);
      if (!label || !url) return '';
      const style = action.style === 'secondary' ? 'secondary-button' : 'primary-button';
      return renderProjectLink(url, label, style);
    })
    .filter(Boolean)
    .join('');
  const hero = name || product.tagline || product.description || image
    ? `<section class="product-hero"><div class="product-hero-copy">${product.tagline ? `<div class="eyebrow">${escapeHtml(product.tagline)}</div>` : ''}${name ? `<h1>${escapeHtml(name)}</h1>` : ''}${product.description ? `<div class="product-description">${renderContent(product.description)}</div>` : ''}${actions ? `<div class="product-actions">${actions}</div>` : ''}</div>${image ? `<div class="product-hero-media">${image}</div>` : ''}</section>`
    : '';
  const gallery = (Array.isArray(product.gallery) ? product.gallery : [])
    .map((item) => {
      const photo = renderImage(item.image, item.alt || item.title || name, baseUrl, 'cms-product-gallery-image');
      return photo ? `<figure>${photo}${item.title ? `<figcaption>${escapeHtml(item.title)}</figcaption>` : ''}</figure>` : '';
    })
    .filter(Boolean)
    .join('');
  const gallerySection = gallery
    ? `<section class="cms-content-section"><div class="eyebrow">GALERÍA</div><div class="cms-product-gallery">${gallery}</div></section>`
    : '';
  const renderValues = (items) => (Array.isArray(items) ? items : [])
    .filter((item) => typeof item?.title === 'string' && item.title.trim())
    .map((item) => `<article class="cms-service-card"><h3>${escapeHtml(item.title)}</h3>${item.description ? renderContent(item.description) : ''}</article>`)
    .join('');
  const features = renderValues(product.features);
  const featureSection = features
    ? `<section class="cms-content-section"><div class="eyebrow">CARACTERÍSTICAS</div><h2>Características</h2><div class="cms-service-grid">${features}</div></section>`
    : '';
  const benefits = renderValues(product.benefits);
  const benefitSection = benefits
    ? `<section class="cms-content-section"><div class="eyebrow">BENEFICIOS</div><h2>Beneficios</h2><div class="cms-service-grid">${benefits}</div></section>`
    : '';
  const plans = (Array.isArray(product.plans) ? product.plans : [])
    .filter((plan) => typeof plan?.name === 'string' && plan.name.trim())
    .map((plan) => {
      const planUrl = publicActionUrl(plan.actionUrl);
      const included = plan.includedItems ? renderContent(plan.includedItems) : '';
      return `<article class="cms-plan-card${plan.featured ? ' is-featured' : ''}"><h3>${escapeHtml(plan.name)}</h3>${plan.price ? `<p class="cms-plan-price">${escapeHtml(plan.price)}${plan.billingPeriod ? `<span> / ${escapeHtml(plan.billingPeriod)}</span>` : ''}</p>` : ''}${plan.description ? renderContent(plan.description) : ''}${included ? `<div class="cms-plan-includes">${included}</div>` : ''}${planUrl && plan.actionLabel ? renderProjectLink(planUrl, plan.actionLabel, 'primary-button') : ''}</article>`;
    })
    .join('');
  const plansSection = plans
    ? `<section class="cms-content-section"><div class="eyebrow">PLANES</div><h2>Precios y planes</h2><div class="cms-plan-grid">${plans}</div></section>`
    : '';
  const faqs = (Array.isArray(product.faqs) ? product.faqs : [])
    .filter((faq) => typeof faq?.question === 'string' && faq.question.trim() && typeof faq.answer === 'string' && faq.answer.trim())
    .map((faq) => `<details class="cms-faq-item"><summary>${escapeHtml(faq.question)}</summary>${renderContent(faq.answer)}</details>`)
    .join('');
  const faqSection = faqs
    ? `<section class="cms-content-section"><div class="eyebrow">PREGUNTAS FRECUENTES</div><h2>Preguntas frecuentes</h2><div class="cms-faq-list">${faqs}</div></section>`
    : '';
  const testimonials = renderTestimonials(product.testimonials, baseUrl);
  const testimonialsSection = testimonials
    ? `<section class="cms-content-section"><div class="eyebrow">OPINIONES</div><h2>Testimonios</h2><div class="cms-testimonial-grid">${testimonials}</div></section>`
    : '';

  return `${hero}${gallerySection}${featureSection}${benefitSection}${plansSection}${faqSection}${testimonialsSection}`;
}

export async function renderFragments({ posts, categories, landing, blogSettings, product, baseUrl, articlesPath, indexPath }) {
  const slugs = new Set();
  const retainedPosts = uniquePublishedPosts(posts);
  const artwork = await readArticleArtwork(articlesPath, indexPath);

  for (const post of retainedPosts) {
    const slug = safeSlug(post.slug);
    if (slugs.has(slug)) throw new Error(`Hay más de un post publicado con el slug "${post.slug}".`);
    slugs.add(slug);
  }

  const dynamicCategories = categories
    .filter((category) => category?.name)
    .filter((category, index, all) => all.findIndex((other) => normalizeLabel(other.name) === normalizeLabel(category.name)) === index)
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
    .map(
      (category) =>
        `<button class="filter-pill" type="button" data-filter="${escapeHtml(category.name)}" aria-pressed="false">${escapeHtml(category.name)}</button>`
    )
    .join('\n      ');

  const featuredPosts = retainedPosts.filter((post) => post.isFeatured === true).sort(compareFeatured);
  const blogTitle = typeof blogSettings?.heroTitle === 'string' ? blogSettings.heroTitle.trim() : '';
  const blogDescription = typeof blogSettings?.heroDescription === 'string' ? blogSettings.heroDescription.trim() : '';
  const archiveTitle = typeof blogSettings?.archiveTitle === 'string' ? blogSettings.archiveTitle.trim() : '';
  const archiveDescription = typeof blogSettings?.archiveDescription === 'string' ? blogSettings.archiveDescription.trim() : '';
  const blogHome = blogHomeMarkup(blogSettings, categories);
  const archiveMarkup = `${archiveTitle ? `<h1>${escapeHtml(archiveTitle)}</h1>` : ''}${archiveDescription ? `<p>${escapeHtml(archiveDescription)}</p>` : ''}`;
  const landingProfile = professionalMarkup(landing, baseUrl);
  const landingProduct = productMarkup(product, baseUrl);
  const blogMeta = renderSeoMeta(blogSettings?.seo, baseUrl, blogTitle || 'UI Talks', blogDescription);
  const professionalMeta = renderSeoMeta(landing?.seo, baseUrl, landing?.heroTitle || 'Sobre mí', landing?.heroSubtitle || landing?.aboutText);
  const productMeta = renderSeoMeta(product?.seo, baseUrl, product?.name || 'Producto', product?.tagline || product?.description, product?.heroImage);

  const fragments = {
    'cms-count.html': String(retainedPosts.length),
    'cms-filters.html': dynamicCategories,
    'cms-article-cards.html': retainedPosts
      .map((post) => renderArticleCard(post, baseUrl, { featured: post.isFeatured === true, articleArtwork: artwork.articles }))
      .join('\n'),
    'cms-article-details.html': retainedPosts.map((post) => renderArticleDetail(post, baseUrl)).join('\n'),
    'cms-featured-cards.html': featuredPosts
      .map((post) => renderArticleCard(post, baseUrl, { featured: true, home: true, articleArtwork: artwork.articles, homeArtwork: artwork.home }))
      .join('\n'),
    'cms-landing-profile.html': landingProfile,
    'cms-blog-home.html': blogHome.markup,
    'cms-blog-archive.html': archiveMarkup,
    'cms-article-newsletter.html': blogHome.archiveNewsletter,
    'cms-landing-product.html': landingProduct,
    'cms-meta-blog.html': blogMeta,
    'cms-meta-profesional.html': professionalMeta,
    'cms-meta-producto.html': productMeta,
  };

  const templates = {
    'cms-template-count': fragments['cms-count.html'],
    'cms-template-filters': fragments['cms-filters.html'],
    'cms-template-article-cards': fragments['cms-article-cards.html'],
    'cms-template-article-details': fragments['cms-article-details.html'],
    'cms-template-featured-cards': fragments['cms-featured-cards.html'],
    'cms-template-landing-profile': fragments['cms-landing-profile.html'],
    'cms-template-blog-home': fragments['cms-blog-home.html'],
    'cms-template-blog-archive': fragments['cms-blog-archive.html'],
    'cms-template-article-newsletter': fragments['cms-article-newsletter.html'],
    'cms-template-landing-product': fragments['cms-landing-product.html'],
  };

  // Baliza de métricas de navegación servida por el CMS (detecta el sitio por la ruta).
  const beacon = `<script src="${escapeHtml(new URL('/api/metrics/beacon.js', baseUrl).href)}" data-site="auto" defer></script>`;

  fragments['cms-fragments.html'] = `${Object.entries(templates)
    .map(([id, content]) => `<template id="${id}">${content}</template>`)
    .join('\n')}\n${beacon}`;

  return fragments;
}

async function writeFragmentsAtomically(outputDir, fragments) {
  await mkdir(outputDir, { recursive: true });
  const staged = [];

  try {
    for (const [name, content] of Object.entries(fragments)) {
      const target = path.join(outputDir, name);
      const temporary = `${target}.${process.pid}.tmp`;
      await writeFile(temporary, content, 'utf8');
      staged.push({ temporary, target });
    }

    for (const file of staged) {
      await rename(file.temporary, file.target);
    }
  } catch (error) {
    await Promise.all(staged.map(({ temporary }) => rm(temporary, { force: true })));
    throw new Error(`No se pudieron guardar los datos generados de Strapi: ${error.message}`, { cause: error });
  }
}

export async function syncCmsContent({ rootDir, environment = process.env, fetchImpl = fetch } = {}) {
  const resolvedRoot = rootDir || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const deadlineAt = Date.now() + SYNC_TIMEOUT_MS;
  console.log('Inicio de sincronización con Strapi.');
  const { baseUrl, token } = await loadEnvironment(resolvedRoot, environment);
  const { posts, categories, landing, blogSettings, product } = await fetchCmsContent({ baseUrl, token, fetchImpl, deadlineAt });
  const fragments = await renderFragments({
    posts,
    categories,
    landing,
    blogSettings,
    product,
    baseUrl,
    articlesPath: path.join(resolvedRoot, 'articulos.qmd'),
    indexPath: path.join(resolvedRoot, 'index.qmd'),
  });
  console.log(`Generando ${Object.keys(fragments).length} archivos en _generated/.`);
  await writeFragmentsAtomically(path.join(resolvedRoot, '_generated'), fragments);
  console.log(`Archivos generados: ${Object.keys(fragments).join(', ')}.`);
  console.log(
    `Sincronización Strapi completada: ${posts.length} posts, ${categories.length} categorías, ${Array.isArray(landing?.projects) ? landing.projects.length : 0} proyectos profesionales y ${Array.isArray(product?.plans) ? product.plans.length : 0} planes de producto.`
  );
  console.log('Fin de sincronización con Strapi.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  syncCmsContent().catch((error) => {
    console.error(`Error al sincronizar contenido de Strapi: ${error.message}`);
    process.exitCode = 1;
  });
}
