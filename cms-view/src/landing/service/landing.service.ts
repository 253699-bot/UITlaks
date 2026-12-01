import type { LandingContent, ManagedPiece } from '@landing/model/landing.model';
import { appConfig } from '@shared/service/config.service';
import { strapiClient } from '@shared/service/strapi-client.service';

/** Texto de respaldo mientras la landing del CMS no se publica en Strapi. */
export const DEFAULT_LANDING: LandingContent = {
  heroKicker: 'CMS headless · UI Talks',
  heroTitle: 'Un solo panel para el blog, sus landings y sus métricas.',
  heroDescription:
    'UI Talks CMS administra el contenido que Quarto publica como sitio estático y mide cómo navegan las personas, sin cookies ni servicios de terceros.',
  primaryCtaLabel: 'Entrar al panel',
  secondaryCtaLabel: 'Ver el blog',
  secondaryCtaUrl: appConfig.blogUrl,
  featuresTitle: 'Qué puedes hacer',
  features: [
    { title: 'Escribir y publicar', description: 'Crea artículos en Markdown con vista previa, guárdalos como borrador y publícalos cuando estén listos.' },
    { title: 'Editar las landings', description: 'Cambia la portada del blog, la página Sobre mí, la de producto y esta misma landing sin tocar código.' },
    { title: 'Medir la navegación', description: 'Una baliza ligera registra visitas, visitantes únicos, permanencia y rebote en cada página.' },
    { title: 'Publicación automática', description: 'Cada cambio en Strapi dispara un webhook que reconstruye el sitio estático en Vercel.' },
  ],
  metricsTitle: 'Dashboard de métricas',
  metricsDescription:
    'Compara el tráfico del blog y de cada landing, descubre qué artículos retienen más a sus lectores y de dónde llegan.',
  footerText: 'UI Talks · Aplicaciones Web',
};

export const MANAGED_PIECES: ManagedPiece[] = [
  { id: 'blog-landing', name: 'Landing del blog', description: 'Portada, mensaje principal y secciones de inicio.', href: `${appConfig.blogUrl}/` },
  { id: 'blog', name: 'Blog', description: 'Artículos, categorías y destacados.', href: `${appConfig.blogUrl}/articulos.html` },
  { id: 'landings', name: 'Sobre mí y producto', description: 'Landing profesional y landing del kit.', href: `${appConfig.blogUrl}/sobre-mi.html` },
  { id: 'cms-landing', name: 'Landing del CMS', description: 'Esta página, también editable.', href: '#/' },
];

function textOr(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value : fallback;
}

export const landingService = {
  async load(signal?: AbortSignal): Promise<{ content: LandingContent; fromCms: boolean }> {
    try {
      const response = await strapiClient.request<{ data: Partial<LandingContent> | null }>('/landing-cms', {
        query: { populate: 'features' },
        signal,
      });
      const data = response?.data;
      if (!data) return { content: DEFAULT_LANDING, fromCms: false };
      const features = Array.isArray(data.features) && data.features.length
        ? data.features.map((item) => ({ title: textOr(item.title, ''), description: textOr(item.description, '') }))
        : DEFAULT_LANDING.features;
      const content = Object.fromEntries(
        Object.entries(DEFAULT_LANDING).map(([key, fallback]) => [
          key,
          key === 'features' ? features : textOr((data as Record<string, unknown>)[key], fallback as string),
        ]),
      ) as unknown as LandingContent;
      return { content, fromCms: true };
    } catch (error) {
      if ((error as Error).name === 'AbortError') throw error;
      return { content: DEFAULT_LANDING, fromCms: false };
    }
  },

  /** Instala la baliza de métricas del CMS en la landing pública. */
  installBeacon(): void {
    if (document.querySelector('script[data-uitalks-beacon]')) return;
    const script = document.createElement('script');
    script.src = `${appConfig.strapiUrl}/api/metrics/beacon.js`;
    script.defer = true;
    script.dataset.site = 'landing-cms';
    script.dataset.uitalksBeacon = 'true';
    document.body.appendChild(script);
  },
};
