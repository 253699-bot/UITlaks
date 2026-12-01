import type { usePostsViewModel } from '@content/viewmodel/usePostsViewModel';
import { StatusBadge } from '@content/view/StatusBadge';

type PostsVm = ReturnType<typeof usePostsViewModel>;

export function PostEditor({ vm }: { vm: PostsVm }) {
  const form = vm.form!;
  const isNew = !form.documentId;

  return (
    <div className="editor-layout">
      <div className="card editor-pane">
        <div className="editor-head">
          <button type="button" className="btn btn-sm" onClick={vm.close}>← Volver</button>
          {!isNew ? <StatusBadge status={vm.currentStatus} /> : <span className="muted">Nuevo artículo</span>}
        </div>

        <label className="field">
          <span>Título</span>
          <input className="form-input" value={form.title} onChange={(event) => vm.update('title', event.target.value)} required />
        </label>
        <div className="field-row">
          <label className="field">
            <span>Slug (URL)</span>
            <input className="form-input mono" value={form.slug} onChange={(event) => vm.update('slug', event.target.value)} />
          </label>
          <label className="field">
            <span>Categoría</span>
            <select className="form-input" value={form.categoryId} onChange={(event) => vm.update('categoryId', event.target.value)}>
              <option value="">Sin categoría</option>
              {vm.categories.map((category) => (
                <option key={category.documentId} value={category.documentId}>{category.name}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="field">
          <span>Resumen</span>
          <input className="form-input" value={form.excerpt} maxLength={255} onChange={(event) => vm.update('excerpt', event.target.value)} />
        </label>
        <div className="field-row">
          <label className="field">
            <span>Autor</span>
            <input className="form-input" value={form.authorName} onChange={(event) => vm.update('authorName', event.target.value)} />
          </label>
          <label className="field">
            <span>Texto alternativo de la portada</span>
            <input className="form-input" value={form.coverAlt} onChange={(event) => vm.update('coverAlt', event.target.value)} />
          </label>
        </div>
        <label className="field">
          <span>Contenido (Markdown)</span>
          <textarea className="form-input editor-textarea" value={form.content} onChange={(event) => vm.update('content', event.target.value)} />
        </label>
        <div className="field-row checks">
          <label className="check">
            <input type="checkbox" checked={form.isFeatured} onChange={(event) => vm.update('isFeatured', event.target.checked)} />
            Destacado en la portada
          </label>
          <label className="field">
            <span>Orden destacado</span>
            <input className="form-input" inputMode="numeric" value={form.featuredOrder} onChange={(event) => vm.update('featuredOrder', event.target.value)} />
          </label>
          <label className="check">
            <input type="checkbox" checked={form.archived} onChange={(event) => vm.update('archived', event.target.checked)} />
            Archivar (se oculta del blog al publicar)
          </label>
        </div>
        <p className="muted small">La imagen de portada y el SEO se editan en Strapi (avanzado).</p>

        <div className="editor-actions">
          {!isNew ? (
            <>
              <button type="button" className="btn btn-danger-ghost" disabled={vm.saving} onClick={() => void vm.remove()}>Eliminar</button>
              {vm.currentStatus !== 'draft' ? (
                <button type="button" className="btn" disabled={vm.saving} onClick={() => void vm.unpublish()}>Despublicar</button>
              ) : null}
            </>
          ) : null}
          <span className="spacer" />
          <button type="button" className="btn" disabled={vm.saving} onClick={() => void vm.save(false)}>Guardar borrador</button>
          <button type="button" className="btn btn-primary" disabled={vm.saving} onClick={() => void vm.save(true)}>
            {vm.saving ? 'Guardando…' : 'Publicar'}
          </button>
        </div>
      </div>

      <aside className="card preview-pane" aria-label="Vista previa">
        <p className="muted small">Vista previa</p>
        <article className="preview-article">
          <h1>{form.title || 'Sin título'}</h1>
          {form.excerpt ? <p className="preview-excerpt">{form.excerpt}</p> : null}
          <div dangerouslySetInnerHTML={{ __html: vm.preview }} />
        </article>
      </aside>
    </div>
  );
}
