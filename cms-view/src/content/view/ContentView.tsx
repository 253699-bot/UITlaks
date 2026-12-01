import '@content/view/content.css';
import { useContentViewModel } from '@content/viewmodel/useContentViewModel';
import { PostsPanel } from '@content/view/PostsPanel';
import { SingleTypeForm } from '@content/view/SingleTypeForm';
import type { Notify } from '@shared/model/shared.model';

export function ContentView({ token, onNotify }: { token: string; onNotify: Notify }) {
  const vm = useContentViewModel();
  const current = vm.sections.find((item) => item.id === vm.section)!;

  return (
    <section aria-labelledby="content-title">
      <header className="page-header">
        <div>
          <h1 id="content-title">Contenido</h1>
          <p>Administra el blog, la landing del blog, sobre mí, producto y la landing del CMS.</p>
        </div>
      </header>

      <div className="content-tabs" role="tablist" aria-label="Secciones de contenido">
        {vm.sections.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={vm.section === item.id}
            className={vm.section === item.id ? 'active' : ''}
            onClick={() => vm.setSection(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <p className="content-tab-description">{current.description}</p>

      {vm.section === 'posts' ? (
        <PostsPanel token={token} onNotify={onNotify} />
      ) : (
        <SingleTypeForm key={vm.section} token={token} id={vm.section} onNotify={onNotify} />
      )}
    </section>
  );
}
