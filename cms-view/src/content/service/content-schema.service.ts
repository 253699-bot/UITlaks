import type { SectionDef, SingleTypeDef, SingleTypeId } from '@content/model/content.model';

/** Campos editables desde cms-view. Imágenes y listas repetibles se editan en Strapi (avanzado). */
export const SINGLE_TYPES: Record<SingleTypeId, SingleTypeDef> = {
  'blog-settings': {
    id: 'blog-settings',
    label: 'Landing del blog',
    description: 'Portada del blog: mensaje principal, llamados a la acción y secciones de inicio.',
    publicPath: '/',
    strapiPath: 'api::blog-settings.blog-settings',
    fields: [
      { name: 'heroKicker', label: 'Antetítulo', kind: 'string' },
      { name: 'heroTitle', label: 'Título principal', kind: 'string' },
      { name: 'heroDescription', label: 'Descripción', kind: 'text' },
      { name: 'heroCtaLabel', label: 'Texto del botón', kind: 'string' },
      { name: 'heroCtaUrl', label: 'Enlace del botón', kind: 'url' },
      { name: 'articleSectionTitle', label: 'Título de la sección de artículos', kind: 'string' },
      { name: 'editorialQuote', label: 'Cita editorial', kind: 'text' },
      { name: 'quoteAttribution', label: 'Autor de la cita', kind: 'string' },
      { name: 'newsletterTitle', label: 'Título del boletín', kind: 'string' },
      { name: 'newsletterDescription', label: 'Descripción del boletín', kind: 'text' },
      { name: 'archiveTitle', label: 'Título del archivo de artículos', kind: 'string' },
      { name: 'archiveDescription', label: 'Descripción del archivo', kind: 'text' },
      { name: 'footerCopyright', label: 'Pie de página', kind: 'string' },
    ],
  },
  'landing-profesional': {
    id: 'landing-profesional',
    label: 'Sobre mí',
    description: 'Landing profesional: presentación, habilidades y contacto.',
    publicPath: '/sobre-mi.html',
    strapiPath: 'api::landing-profesional.landing-profesional',
    fields: [
      { name: 'heroTitle', label: 'Título', kind: 'string' },
      { name: 'heroSubtitle', label: 'Subtítulo', kind: 'string' },
      { name: 'aboutText', label: 'Sobre mí', kind: 'markdown' },
      { name: 'skills', label: 'Habilidades', kind: 'markdown' },
      { name: 'contactEmail', label: 'Correo de contacto', kind: 'email' },
      { name: 'contactPhone', label: 'Teléfono', kind: 'string' },
      { name: 'contactLocation', label: 'Ubicación', kind: 'string' },
    ],
  },
  'landing-producto': {
    id: 'landing-producto',
    label: 'Producto',
    description: 'Landing del kit: nombre, propuesta de valor y descripción.',
    publicPath: '/producto.html',
    strapiPath: 'api::landing-producto.landing-producto',
    fields: [
      { name: 'name', label: 'Nombre del producto', kind: 'string' },
      { name: 'tagline', label: 'Frase principal', kind: 'string' },
      { name: 'description', label: 'Descripción', kind: 'markdown' },
    ],
  },
  'landing-cms': {
    id: 'landing-cms',
    label: 'Landing del CMS',
    description: 'La página pública de este CMS.',
    publicPath: '#/',
    strapiPath: 'api::landing-cms.landing-cms',
    fields: [
      { name: 'heroKicker', label: 'Antetítulo', kind: 'string' },
      { name: 'heroTitle', label: 'Título principal', kind: 'string' },
      { name: 'heroDescription', label: 'Descripción', kind: 'text' },
      { name: 'primaryCtaLabel', label: 'Botón principal', kind: 'string' },
      { name: 'secondaryCtaLabel', label: 'Botón secundario', kind: 'string' },
      { name: 'secondaryCtaUrl', label: 'Enlace del botón secundario', kind: 'url' },
      { name: 'featuresTitle', label: 'Título de funciones', kind: 'string', hint: 'Las tarjetas de funciones se editan en Strapi.' },
      { name: 'metricsTitle', label: 'Título de métricas', kind: 'string' },
      { name: 'metricsDescription', label: 'Descripción de métricas', kind: 'text' },
      { name: 'footerText', label: 'Pie de página', kind: 'string' },
    ],
  },
};

export const SECTIONS: SectionDef[] = [
  { id: 'posts', label: 'Blog', description: 'Artículos del blog.', publicPath: '/articulos.html' },
  ...Object.values(SINGLE_TYPES),
];
