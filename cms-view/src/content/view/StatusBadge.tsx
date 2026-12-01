import type { PostStatus } from '@content/model/content.model';

const LABELS: Record<PostStatus, string> = {
  published: 'Publicado',
  modified: 'Cambios sin publicar',
  draft: 'Borrador',
  archived: 'Archivado',
};

export function StatusBadge({ status }: { status: PostStatus }) {
  return <span className={`status-badge status-${status}`}>{LABELS[status]}</span>;
}
