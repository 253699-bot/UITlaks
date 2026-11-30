import type { Schema, Struct } from '@strapi/strapi';

export interface LandingExperience extends Struct.ComponentSchema {
  collectionName: 'components_landing_experiences';
  info: {
    displayName: 'Experiencia';
  };
  attributes: {
    current: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    description: Schema.Attribute.Text;
    endDate: Schema.Attribute.Date;
    organization: Schema.Attribute.String;
    role: Schema.Attribute.String & Schema.Attribute.Required;
    startDate: Schema.Attribute.Date;
  };
}

export interface LandingLink extends Struct.ComponentSchema {
  collectionName: 'components_landing_links';
  info: {
    displayName: 'Enlace externo';
  };
  attributes: {
    label: Schema.Attribute.String & Schema.Attribute.Required;
    url: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface LandingProject extends Struct.ComponentSchema {
  collectionName: 'components_landing_projects';
  info: {
    description: 'Featured project on the professional landing page.';
    displayName: 'Project';
  };
  attributes: {
    description: Schema.Attribute.String;
    image: Schema.Attribute.Media<'images'>;
    imageAlt: Schema.Attribute.String;
    title: Schema.Attribute.String & Schema.Attribute.Required;
    url: Schema.Attribute.String;
  };
}

export interface LandingService extends Struct.ComponentSchema {
  collectionName: 'components_landing_services';
  info: {
    displayName: 'Servicio';
  };
  attributes: {
    description: Schema.Attribute.Text;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface ProductAction extends Struct.ComponentSchema {
  collectionName: 'components_product_actions';
  info: {
    displayName: 'Llamada a la acci\u00F3n';
  };
  attributes: {
    label: Schema.Attribute.String & Schema.Attribute.Required;
    style: Schema.Attribute.Enumeration<['primary', 'secondary']> &
      Schema.Attribute.DefaultTo<'primary'>;
    url: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface ProductFaq extends Struct.ComponentSchema {
  collectionName: 'components_product_faqs';
  info: {
    displayName: 'Pregunta frecuente';
  };
  attributes: {
    answer: Schema.Attribute.Text & Schema.Attribute.Required;
    question: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface ProductGalleryImage extends Struct.ComponentSchema {
  collectionName: 'components_product_gallery_images';
  info: {
    displayName: 'Imagen de galer\u00EDa';
  };
  attributes: {
    alt: Schema.Attribute.String;
    image: Schema.Attribute.Media<'images'> & Schema.Attribute.Required;
    title: Schema.Attribute.String;
  };
}

export interface ProductPlan extends Struct.ComponentSchema {
  collectionName: 'components_product_plans';
  info: {
    displayName: 'Plan o precio';
  };
  attributes: {
    actionLabel: Schema.Attribute.String;
    actionUrl: Schema.Attribute.String;
    billingPeriod: Schema.Attribute.String;
    description: Schema.Attribute.Text;
    featured: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    includedItems: Schema.Attribute.Text;
    name: Schema.Attribute.String & Schema.Attribute.Required;
    price: Schema.Attribute.String;
  };
}

export interface ProductValue extends Struct.ComponentSchema {
  collectionName: 'components_product_values';
  info: {
    displayName: 'Caracter\u00EDstica o beneficio';
  };
  attributes: {
    description: Schema.Attribute.Text;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedSeo extends Struct.ComponentSchema {
  collectionName: 'components_shared_seos';
  info: {
    description: 'Metadatos para buscadores y vistas al compartir.';
    displayName: 'SEO';
  };
  attributes: {
    canonicalUrl: Schema.Attribute.String;
    metaDescription: Schema.Attribute.Text;
    metaTitle: Schema.Attribute.String;
    noIndex: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    shareImage: Schema.Attribute.Media<'images'>;
  };
}

export interface SharedTestimonial extends Struct.ComponentSchema {
  collectionName: 'components_shared_testimonials';
  info: {
    description: 'Testimonio reutilizable para perfiles y productos.';
    displayName: 'Testimonio';
  };
  attributes: {
    image: Schema.Attribute.Media<'images'>;
    name: Schema.Attribute.String & Schema.Attribute.Required;
    quote: Schema.Attribute.Text & Schema.Attribute.Required;
    role: Schema.Attribute.String;
  };
}

declare module '@strapi/strapi' {
  export namespace Public {
    export interface ComponentSchemas {
      'landing.experience': LandingExperience;
      'landing.link': LandingLink;
      'landing.project': LandingProject;
      'landing.service': LandingService;
      'product.action': ProductAction;
      'product.faq': ProductFaq;
      'product.gallery-image': ProductGalleryImage;
      'product.plan': ProductPlan;
      'product.value': ProductValue;
      'shared.seo': SharedSeo;
      'shared.testimonial': SharedTestimonial;
    }
  }
}
