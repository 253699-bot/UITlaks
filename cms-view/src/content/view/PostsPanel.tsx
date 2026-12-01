import { usePostsViewModel } from '@content/viewmodel/usePostsViewModel';
import { PostEditor } from '@content/view/PostEditor';
import { StatusBadge } from '@content/view/StatusBadge';
import type { Notify } from '@shared/model/shared.model';
import { formatService } from '@shared/service/format.service';

export function PostsPanel({ token, onNotify }: { token: string; onNotify: Notify }) {
  const vm = usePostsViewModel(token, onNotify);

  if (vm.form) return <PostEditor vm={vm} />;

  return (
    <div className="card">
      <div className="posts-toolbar">
        <input
          className="form-input"
          type="search"
          placeholder="Buscar por título, slug o categoría"
          aria-label="Buscar artículos"
          value={vm.query}
          onChange={(event) => vm.setQuery(event.target.value)}
        />
        <span className="muted">{vm.total} artículos</span>
        <button type="button" className="btn btn-primary" onClick={vm.openNew}>
          Nuevo artículo
        </button>
      </div>

      {vm.error ? (
        <div className="state-box error" role="alert">
          {vm.error} <button type="button" className="btn btn-sm" onClick={() => void vm.reload()}>Reintentar</button>
        </div>
      ) : vm.loading && !vm.posts.length ? (
        <div className="state-box">Cargando artículos…</div>
      ) : !vm.posts.length ? (
        <div className="state-box">No hay artículos que coincidan.</div>
      ) : (
        <ul className="post-list">
          {vm.posts.map((post) => (
            <li key={post.documentId}>
              <button type="button" className="post-row" onClick={() => void vm.openPost(post.documentId)}>
                <span className="post-row-main">
                  <strong>{post.title}</strong>
                  <small>
                    {post.categoryName ? `${post.categoryName} · ` : ''}/{post.slug}
                  </small>
                </span>
                <StatusBadge status={post.status} />
                <small className="muted">{formatService.date(post.updatedAt)}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
