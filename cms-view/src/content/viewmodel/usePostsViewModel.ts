import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Category, PostForm, PostSummary } from '@content/model/content.model';
import { EMPTY_POST, contentService, validatePost } from '@content/service/content.service';
import type { Notify } from '@shared/model/shared.model';
import { formatService } from '@shared/service/format.service';
import { markdownService } from '@shared/service/markdown.service';

export function usePostsViewModel(token: string, onNotify: Notify) {
  const [posts, setPosts] = useState<PostSummary[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<PostForm | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, cats] = await Promise.all([contentService.listPosts(token), contentService.listCategories(token)]);
      setPosts(list);
      setCategories(cats);
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return term ? posts.filter((post) => `${post.title} ${post.slug} ${post.categoryName ?? ''}`.toLowerCase().includes(term)) : posts;
  }, [posts, query]);

  const openNew = () => {
    setForm({ ...EMPTY_POST });
    setSlugTouched(false);
  };

  const openPost = async (documentId: string) => {
    try {
      setForm(await contentService.loadPost(token, documentId));
      setSlugTouched(true);
    } catch (reason) {
      onNotify((reason as Error).message, 'error');
    }
  };

  const update = <K extends keyof PostForm>(key: K, value: PostForm[K]) => {
    setForm((prev) => {
      if (!prev) return prev;
      const next = { ...prev, [key]: value };
      if (key === 'title' && !slugTouched) next.slug = formatService.slugify(String(value));
      return next;
    });
    if (key === 'slug') setSlugTouched(true);
  };

  const save = async (publish: boolean) => {
    if (!form) return;
    const problem = validatePost(form);
    if (problem) {
      onNotify(problem, 'error');
      return;
    }
    setSaving(true);
    try {
      const documentId = await contentService.savePost(token, form, publish);
      setForm({ ...form, documentId });
      onNotify(publish ? 'Publicado. El blog se reconstruirá en unos minutos.' : 'Borrador guardado.');
      await reload();
    } catch (reason) {
      onNotify((reason as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const unpublish = async () => {
    if (!form?.documentId) return;
    setSaving(true);
    try {
      await contentService.unpublishPost(token, form.documentId);
      onNotify('El artículo volvió a borrador y saldrá del blog.');
      await reload();
    } catch (reason) {
      onNotify((reason as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!form?.documentId) return;
    if (!window.confirm(`¿Eliminar "${form.title}"? No se puede deshacer.`)) return;
    setSaving(true);
    try {
      await contentService.deletePost(token, form.documentId);
      onNotify('Artículo eliminado.');
      setForm(null);
      await reload();
    } catch (reason) {
      onNotify((reason as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const preview = useMemo(() => markdownService.toHtml(form?.content || ''), [form?.content]);
  const currentStatus = posts.find((post) => post.documentId === form?.documentId)?.status ?? 'draft';

  return {
    posts: filtered,
    total: posts.length,
    categories,
    loading,
    error,
    query,
    setQuery,
    form,
    currentStatus,
    saving,
    preview,
    reload,
    openNew,
    openPost,
    close: () => setForm(null),
    update,
    save,
    unpublish,
    remove,
  };
}
