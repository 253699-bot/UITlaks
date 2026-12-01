export interface LandingFeature {
  title: string;
  description: string;
}

export interface LandingContent {
  heroKicker: string;
  heroTitle: string;
  heroDescription: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
  secondaryCtaUrl: string;
  featuresTitle: string;
  features: LandingFeature[];
  metricsTitle: string;
  metricsDescription: string;
  footerText: string;
}

export interface ManagedPiece {
  id: string;
  name: string;
  description: string;
  href: string;
}

export type LandingSource = 'cms' | 'default';
