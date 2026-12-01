import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fetchCmsContent, legacyHtmlToMarkdown, loadEnvironment, parseEnvFile, renderFragments } from './sync-cms-content.mjs';

const post = (overrides = {}) => ({
  documentId: 'doc-1',
  title: 'A <post>',
  slug: 'a-post',
  excerpt: 'Resumen & más',
  content: 'Línea uno\nlínea dos\n\nSegundo párrafo <script>',
  publishedAt: '2026-10-01T12:00:00.000Z',
  archivedAt: null,
  isFeatured: true,
  featuredOrder: 1,
  category: { name: 'Diseño UI', slug: 'diseno-ui' },
  coverImage: { url: '/uploads/cover.jpg', alternativeText: 'Portada' },
  coverAlt: 'Portada accesible',
  ...overrides,
});

async function createProject() {
  const rootDir = await mkdtemp(path.join(os.tmpdir(), 'uitalks-sync-'));
  await writeFile(path.join(rootDir, 'articulos.qmd'), '<section class="article-list"></section>');
  await mkdir(path.join(rootDir, 'cms'), { recursive: true });
  return rootDir;
}

test('lee STRAPI_URL y STRAPI_READ_TOKEN de cms/.env en local sin mostrar valores', async () => {
  const rootDir = await createProject();
  try {
    await writeFile(
      path.join(rootDir, 'cms', '.env'),
      'STRAPI_URL=https://cms.example.test\nSTRAPI_READ_TOKEN="local-secret-value"\n'
    );
    const config = await loadEnvironment(rootDir, { NODE_ENV: 'development' });
    assert.equal(config.baseUrl, 'https://cms.example.test');
    assert.equal(config.token, 'local-secret-value');
    assert.deepEqual(parseEnvFile('A=uno # nota\nB="dos # tres"\n'), { A: 'uno', B: 'dos # tres' });
  } finally {
    await rm(rootDir, { recursive: true, force: true });
  }
});

test('en producción exige variables del entorno y no lee cms/.env', async () => {
  const rootDir = await createProject();
  try {
    await writeFile(
      path.join(rootDir, 'cms', '.env'),
      'STRAPI_URL=https://local.example.test\nSTRAPI_READ_TOKEN=local-only\n'
    );
    await assert.rejects(
      loadEnvironment(rootDir, { NODE_ENV: 'production' }),
      /Falta STRAPI_URL en las variables del entorno de despliegue/
    );
    const config = await loadEnvironment(rootDir, {
      NODE_ENV: 'production',
      STRAPI_URL: 'https://production.example.test',
      STRAPI_READ_TOKEN: 'deployment-value',
    });
    assert.equal(config.baseUrl, 'https://production.example.test');
    assert.equal(config.token, 'deployment-value');
  } finally {
    await rm(rootDir, { recursive: true, force: true });
  }
});

test('consulta Strapi con borradores/archivados excluidos, populate explícito y paginación', async () => {
  const requests = [];
  const fetchImpl = async (url, options) => {
    const parsed = new URL(url);
    requests.push({ url: parsed, options });
    if (['/api/landing-profesional', '/api/blog-settings', '/api/landing-producto'].includes(parsed.pathname)) {
      return Response.json({ data: null, meta: {} });
    }
    if (parsed.pathname === '/api/categories') {
      return Response.json({
        data: [{ name: 'Diseño UI', slug: 'diseno-ui' }],
        meta: { pagination: { page: 1, pageCount: 1, total: 1 } },
      });
    }
    const page = Number(parsed.searchParams.get('pagination[page]'));
    if (page === 1) {
      return Response.json({
        data: [post(), post({ documentId: 'draft', publishedAt: null }), post({ documentId: 'archived', archivedAt: '2026-10-02' })],
        meta: { pagination: { page: 1, pageCount: 2, total: 4 } },
      });
    }
    return Response.json({
      data: [post({ documentId: 'doc-2', slug: 'otro-post' })],
      meta: { pagination: { page: 2, pageCount: 2, total: 4 } },
    });
  };

  const result = await fetchCmsContent({ baseUrl: 'http://cms.test', token: 'test-token', fetchImpl });
  const postRequests = requests.filter(({ url }) => url.pathname === '/api/posts');
  assert.equal(postRequests.length, 2);
  assert.equal(result.posts.length, 2);
  assert.equal(result.categories.length, 1);
  assert.equal(result.blogSettings, null);
  assert.equal(result.product, null);
  assert(postRequests.every(({ options }) => options.headers.Authorization === 'Bearer test-token'));
  for (const { url } of postRequests) {
    assert.equal(url.searchParams.get('status'), 'published');
    assert.equal(url.searchParams.get('filters[archivedAt][$null]'), 'true');
    assert.equal(url.searchParams.get('populate[category]'), 'true');
    assert.equal(url.searchParams.get('populate[coverImage]'), 'true');
    assert.equal(url.searchParams.get('pagination[pageSize]'), '100');
    assert.equal(url.searchParams.get('pagination[withCount]'), 'true');
  }

  const landingRequest = requests.find(({ url }) => url.pathname === '/api/landing-profesional');
  assert.equal(landingRequest.url.searchParams.get('status'), 'published');
  assert.equal(landingRequest.url.searchParams.get('populate[profileImage]'), 'true');
  assert.equal(landingRequest.url.searchParams.get('populate[projects][populate][image]'), 'true');
  assert.equal(landingRequest.url.searchParams.get('populate[services][populate]'), '*');

  const settingsRequest = requests.find(({ url }) => url.pathname === '/api/blog-settings');
  assert.equal(settingsRequest.url.searchParams.get('status'), 'published');
  assert.equal(settingsRequest.url.searchParams.get('populate[seo][populate][shareImage]'), 'true');

  const productRequest = requests.find(({ url }) => url.pathname === '/api/landing-producto');
  assert.equal(productRequest.url.searchParams.get('status'), 'published');
  assert.equal(productRequest.url.searchParams.get('populate[heroImage]'), 'true');
  assert.equal(productRequest.url.searchParams.get('populate[plans][populate]'), '*');
});

test('falla con un error de autenticación sin incluir el token en el mensaje', async () => {
  const secret = 'never-print-this-token';
  const fetchImpl = async () =>
    Response.json(
      { data: null, error: { status: 403, name: 'ForbiddenError', message: 'Forbidden' } },
      { status: 403 }
    );
  await assert.rejects(
    fetchCmsContent({ baseUrl: 'http://cms.test', token: secret, fetchImpl }),
    (error) => /STRAPI_READ_TOKEN/.test(error.message) && !error.message.includes(secret)
  );
});

test('genera fragmentos deterministas y seguros solo con contenido publicado de Strapi', async () => {
  const rootDir = await createProject();
  const articlesPath = path.join(rootDir, 'articulos.qmd');
  try {
    const input = {
      posts: [
        post(),
        post(),
        post({ documentId: 'draft', slug: 'draft-post', publishedAt: null }),
        post({ documentId: 'archived', slug: 'archived-post', archivedAt: '2026-10-02' }),
      ],
      categories: [{ name: 'Diseño UI' }, { name: 'Accesibilidad' }],
      landing: {
        projects: [{ title: 'Proyecto & 1', description: '<script>', url: 'https://example.test', image: { url: '/uploads/project.jpg' } }],
      },
      blogSettings: {
        heroTitle: 'Inicio <UI>',
        heroDescription: 'Ideas & diseño',
        newsletterTitle: 'Boletín editorial',
        archiveTitle: 'Archivo <UI>',
        editorialQuote: 'Leer con calma',
        seo: { metaTitle: 'Inicio UI', metaDescription: 'Una descripción', noIndex: true },
      },
      product: {
        name: 'Producto & 1',
        tagline: 'Una herramienta',
        description: 'Texto **seguro**',
        heroImage: { url: '/uploads/product.jpg' },
        actions: [
          { label: 'Comprar', url: 'https://shop.example.test/buy', style: 'primary' },
          { label: 'Enlace no seguro', url: 'javascript:alert(1)', style: 'secondary' },
        ],
        features: [{ title: 'Rápido', description: 'Ahorra tiempo.' }],
        plans: [{ name: 'Básico', price: '$10', billingPeriod: 'mes', includedItems: '- Soporte\n- Actualizaciones' }],
        faqs: [{ question: '¿Está disponible?', answer: '<script>alert(1)</script>' }],
        testimonials: [{ name: 'Ana', quote: 'Me ayudó mucho.' }],
        seo: { metaTitle: 'Producto UI', metaDescription: 'Descripción del producto', noIndex: true },
      },
      baseUrl: 'https://cms.test',
      articlesPath,
    };
    const fragments = await renderFragments(input);

    assert.equal(fragments['cms-count.html'], '1');
    assert.equal((fragments['cms-article-cards.html'].match(/<article\b/g) || []).length, 1);
    assert.match(fragments['cms-article-cards.html'], /A &lt;post&gt;/);
    assert.match(fragments['cms-article-cards.html'], /https:\/\/cms\.test\/uploads\/cover\.jpg/);
    assert.doesNotMatch(fragments['cms-article-cards.html'], /draft-post|archived-post/);
    assert.match(fragments['cms-article-details.html'], /class="cms-detail-image" src="https:\/\/cms\.test\/uploads\/cover\.jpg"/);
    assert.match(fragments['cms-article-details.html'], /Línea uno<br>línea dos/);
    assert.doesNotMatch(fragments['cms-article-details.html'], /<script>/);
    assert.match(fragments['cms-filters.html'], /Accesibilidad/);
    assert.match(fragments['cms-filters.html'], /Diseño UI/);
    assert.match(fragments['cms-featured-cards.html'], /DESTACADO/);
    assert.match(fragments['cms-landing-profile.html'], /Proyecto &amp; 1/);
    assert.match(fragments['cms-blog-home.html'], /Inicio &lt;UI&gt;/);
    assert.match(fragments['cms-blog-archive.html'], /Archivo &lt;UI&gt;/);
    assert.match(fragments['cms-meta-blog.html'], /name="robots" content="noindex,nofollow"/);
    assert.match(fragments['cms-landing-product.html'], /Producto &amp; 1/);
    assert.match(fragments['cms-landing-product.html'], /<strong>seguro<\/strong>/);
    assert.doesNotMatch(fragments['cms-landing-product.html'], /javascript:|<script>/);
    assert.match(fragments['cms-meta-producto.html'], /og:title" content="Producto UI"/);
    assert.match(fragments['cms-meta-producto.html'], /robots/);

    assert.match(fragments['cms-fragments.html'], /<script src="https:\/\/cms\.test\/api\/metrics\/beacon\.js" data-site="auto" defer><\/script>$/);

    const repeated = await renderFragments(input);
    assert.deepEqual(repeated, fragments);

    const emptyProduct = await renderFragments({ ...input, product: null });
    assert.match(emptyProduct['cms-landing-product.html'], /La información de este producto está pendiente de publicación/);
    assert.doesNotMatch(emptyProduct['cms-landing-product.html'], /Producto &amp; 1/);
  } finally {
    await rm(rootDir, { recursive: true, force: true });
  }
});

test('legacyHtmlToMarkdown convierte el HTML importado y quita la cabecera duplicada', () => {
  const html = `<p class="detail-meta">Autora · 08 oct</p>
<div class="category-label">DISEÑO UI</div>
<h1>Título</h1>
<p class="detail-intro">Intro.</p>
<h2>Sección &amp; más</h2>
<p>Usa <code>surface.canvas</code> y <strong>contraste</strong>.</p>
<ul><li>uno</li><li>dos</li></ul>`;
  assert.equal(
    legacyHtmlToMarkdown(html),
    '# Sección & más\n\nUsa `surface.canvas` y **contraste**.\n\n- uno\n- dos',
  );
  assert.equal(legacyHtmlToMarkdown('## Hola\n\nTexto **md**'), '## Hola\n\nTexto **md**');
});
