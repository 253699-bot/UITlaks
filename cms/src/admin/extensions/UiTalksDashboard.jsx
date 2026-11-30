import React, { useEffect, useState } from 'react';
import { useFetchClient, Widget } from '@strapi/strapi/admin';

const adminRoutes = [
  {
    title: 'Blog',
    description: 'Publicaciones, categorías y contenido destacado.',
    href: '/admin/content-manager/collection-types/api::post.post?page=1&pageSize=10',
  },
  {
    title: 'Landing profesional',
    description: 'Perfil, servicios, experiencia, portafolio y contacto.',
    href: '/admin/content-manager/single-types/api::landing-profesional.landing-profesional',
  },
  {
    title: 'Landing de producto',
    description: 'Producto, imágenes, beneficios, planes y preguntas frecuentes.',
    href: '/admin/content-manager/single-types/api::landing-producto.landing-producto',
  },
  {
    title: 'Configuración del blog',
    description: 'Portada, archivo editorial y metadatos del blog.',
    href: '/admin/content-manager/single-types/api::blog-settings.blog-settings',
  },
  {
    title: 'Categorías',
    description: 'Organiza los temas de las publicaciones.',
    href: '/admin/content-manager/collection-types/api::category.category?page=1&pageSize=10',
  },
  {
    title: 'Biblioteca multimedia',
    description: 'Imágenes y archivos usados por los tres proyectos.',
    href: '/admin/plugins/upload',
  },
];

const entryCount = (response) => {
  const data = response?.data;
  const total = data?.pagination?.total ?? data?.meta?.pagination?.total;
  return Number.isInteger(total) ? total : null;
};

const UiTalksDashboard = () => {
  const { get } = useFetchClient();
  const [counts, setCounts] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;

    Promise.all([
      get('/content-manager/collection-types/api::post.post?page=1&pageSize=1&status=published'),
      get('/content-manager/collection-types/api::post.post?page=1&pageSize=1&status=draft'),
    ])
      .then(([published, drafts]) => {
        if (!active) return;
        setCounts({ published: entryCount(published), drafts: entryCount(drafts) });
      })
      .catch(() => {
        if (active) setError(true);
      });

    return () => {
      active = false;
    };
  }, [get]);

  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      <div style={{ display: 'grid', gap: '0.25rem' }}>
        <strong>Panel de administración</strong>
        <span>Gestiona los tres proyectos desde el Content Manager de Strapi.</span>
      </div>

      {counts ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }} aria-live="polite">
          <span><strong>{counts.published ?? '—'}</strong> posts publicados</span>
          <span><strong>{counts.drafts ?? '—'}</strong> borradores</span>
        </div>
      ) : error ? (
        <span role="status">No se pudo cargar el recuento de publicaciones. Puedes usar los accesos directos.</span>
      ) : (
        <Widget.Loading />
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
        {adminRoutes.map((route) => (
          <a
            key={route.href}
            href={route.href}
            style={{
              display: 'grid',
              gap: '0.35rem',
              padding: '1rem',
              color: 'inherit',
              textDecoration: 'none',
              border: '1px solid var(--strapi-neutral-200, #e8d8c7)',
              borderRadius: '8px',
            }}
          >
            <strong>{route.title}</strong>
            <span>{route.description}</span>
          </a>
        ))}
      </div>
    </div>
  );
};

export default UiTalksDashboard;
