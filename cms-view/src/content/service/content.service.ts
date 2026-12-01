import type {
  Category,
  PostForm,
  PostStatus,
  PostSummary,
  SingleTypeId,
  SingleTypeValues,
} from '@content/model/content.model';
import { SINGLE_TYPES } from '@content/service/content-schema.service';
import { formatService } from '@shared/service/format.service';
import { strapiClient } from '@shared/service/strapi-client.service';

interface StrapiPost {
  documentId: string;
  title?: string;
  slug?: string;
  excerpt?: string;
  authorName?: string;
  content?: string;
  coverAlt?: string;
  isFeatured?: boolean;
  featuredOrder?: number | null;
  archivedAt?: string | null;
  updatedAt: string;
  category?: { documentId: string; name: string } | null;
}

interface ListResponse<T> {
  data: T[];
}

const PAGE = { 'pagination[pageSize]': 100 };

export const EMPTY_POST: PostForm = {
  documentId: null,
  title: '',
  slug: '',
  excerpt: '',
  authorName: '',
  content: '',
  coverAlt: '',
  categoryId: '',
  isFeatured: false,
  featuredOrder: '',
  archived: false,
};

/** Estado editorial: compara la versión borrador con la publicada (Strapi 5 guarda ambas). */
export function postStatus(draft: StrapiPost, published: Map<string, string>): PostStatus {
  if (draft.archivedAt) return 'archived';
  const publishedAt = published.get(draft.documentId);
  if (!publishedAt) return 'draft';
  return new Date(draft.updatedAt).getTime() - new Date(publishedAt).getTime() > 1000 ? 'modified' : 'published';
}

export function validatePost(form: PostForm): string | null {
  if (!form.title.trim()) return 'El título es obligatorio.';
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug)) return 'El slug solo puede tener minúsculas, números y guiones.';
  if (!form.content.trim()) return 'El contenido es obligatorio.';
  if (form.featuredOrder && !/^\d+$/.test(form.featuredOrder)) return 'El orden destacado debe ser un número entero.';
  return null;
}

function postPayload(form: PostForm) {
  return {
    title: form.title.trim(),
    slug: form.slug || formatService.slugify(form.title),
    excerpt: form.excerpt.trim() || null,
    authorName: form.authorName.trim() || null,
    content: form.content,
    coverAlt: form.coverAlt.trim() || null,
    isFeatured: form.isFeatured,
    featuredOrder: form.featuredOrder ? Number(form.featuredOrder) : null,
    archivedAt: form.archived ? new Date().toISOString() : null,
    category: { set: form.categoryId ? [form.categoryId] : [] },
  };
}

export const contentService = {
  async listPosts(token: string): Promise<PostSummary[]> {
    const [drafts, published] = await Promise.all([
      strapiClient.request<ListResponse<StrapiPost>>('/posts', {
        token,
        query: { status: 'draft', populate: 'category', sort: 'updatedAt:desc', ...PAGE },
      }),
      strapiClient.request<ListResponse<StrapiPost>>('/posts', {
        token,
        query: { status: 'published', 'fields[0]': 'updatedAt', ...PAGE },
      }),
    ]);
    const publishedMap = new Map(published.data.map((post) => [post.documentId, post.updatedAt]));
    return drafts.data.map((post) => ({
      documentId: post.documentId,
      title: post.title || '(Sin título)',
      slug: post.slug || '',
      excerpt: post.excerpt || '',
      categoryName: post.category?.name ?? null,
      updatedAt: post.updatedAt,
      status: postStatus(post, publishedMap),
    }));
  },

  async loadPost(token: string, documentId: string): Promise<PostForm> {
    const response = await strapiClient.request<{ data: StrapiPost }>(`/posts/${documentId}`, {
      token,
      query: { status: 'draft', populate: 'category' },
    });
    const post = response.data;
    return {
      documentId: post.documentId,
      title: post.title || '',
      slug: post.slug || '',
      excerpt: post.excerpt || '',
      authorName: post.authorName || '',
      content: post.content || '',
      coverAlt: post.coverAlt || '',
      categoryId: post.category?.documentId || '',
      isFeatured: Boolean(post.isFeatured),
      featuredOrder: post.featuredOrder == null ? '' : String(post.featuredOrder),
      archived: Boolean(post.archivedAt),
    };
  },

  async savePost(token: string, form: PostForm, publish: boolean): Promise<string> {
    const query = { status: publish ? 'published' : 'draft' };
    const body = { data: postPayload(form) };
    const response = form.documentId
      ? await strapiClient.request<{ data: StrapiPost }>(`/posts/${form.documentId}`, { token, method: 'PUT', query, body })
      : await strapiClient.request<{ data: StrapiPost }>('/posts', { token, method: 'POST', query, body });
    return response.data.documentId;
  },

  async unpublishPost(token: string, documentId: string): Promise<void> {
    await strapiClient.request(`/posts/${documentId}/unpublish`, { token, method: 'POST' });
  },

  async deletePost(token: string, documentId: string): Promise<void> {
    await strapiClient.request(`/posts/${documentId}`, { token, method: 'DELETE' });
  },

  async listCategories(token: string): Promise<Category[]> {
    const response = await strapiClient.request<ListResponse<Category>>('/categories', {
      token,
      query: { 'fields[0]': 'name', sort: 'name:asc', ...PAGE },
    });
    return response.data.map(({ documentId, name }) => ({ documentId, name }));
  },

  async loadSingle(token: string, id: SingleTypeId): Promise<{ values: SingleTypeValues; exists: boolean }> {
    const fields = SINGLE_TYPES[id].fields;
    const query: Record<string, string> = { status: 'draft' };
    fields.forEach((field, index) => {
      query[`fields[${index}]`] = field.name;
    });
    try {
      const response = await strapiClient.request<{ data: Record<string, unknown> | null }>(`/${id}`, { token, query });
      const data = response?.data || {};
      const values = Object.fromEntries(fields.map((field) => [field.name, typeof data[field.name] === 'string' ? (data[field.name] as string) : '']));
      return { values, exists: Boolean(response?.data) };
    } catch (error) {
      if ((error as { status?: number }).status === 404) {
        return { values: Object.fromEntries(fields.map((field) => [field.name, ''])), exists: false };
      }
      throw error;
    }
  },

  async saveSingle(token: string, id: SingleTypeId, values: SingleTypeValues, publish: boolean): Promise<void> {
    const data = Object.fromEntries(
      SINGLE_TYPES[id].fields.map((field) => [field.name, values[field.name]?.trim() ? values[field.name] : null]),
    );
    await strapiClient.request(`/${id}`, {
      token,
      method: 'PUT',
      query: { status: publish ? 'published' : 'draft' },
      body: { data },
    });
  },
};
