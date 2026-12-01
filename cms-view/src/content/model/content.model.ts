export type ContentSection = 'posts' | 'blog-settings' | 'landing-profesional' | 'landing-producto' | 'landing-cms';

export type SingleTypeId = Exclude<ContentSection, 'posts'>;

export type FieldKind = 'string' | 'text' | 'markdown' | 'email' | 'url';

export interface FieldDef {
  name: string;
  label: string;
  kind: FieldKind;
  hint?: string;
}

export interface SectionDef {
  id: ContentSection;
  label: string;
  description: string;
  publicPath: string;
}

export interface SingleTypeDef extends SectionDef {
  id: SingleTypeId;
  fields: FieldDef[];
  strapiPath: string;
}

export type SingleTypeValues = Record<string, string>;

export interface Category {
  documentId: string;
  name: string;
}

export type PostStatus = 'published' | 'modified' | 'draft' | 'archived';

export interface PostSummary {
  documentId: string;
  title: string;
  slug: string;
  excerpt: string;
  categoryName: string | null;
  updatedAt: string;
  status: PostStatus;
}

export interface PostForm {
  documentId: string | null;
  title: string;
  slug: string;
  excerpt: string;
  authorName: string;
  content: string;
  coverAlt: string;
  categoryId: string;
  isFeatured: boolean;
  featuredOrder: string;
  archived: boolean;
}
