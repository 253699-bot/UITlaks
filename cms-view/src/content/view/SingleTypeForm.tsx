import type { SingleTypeId } from '@content/model/content.model';
import { useSingleTypeViewModel } from '@content/viewmodel/useSingleTypeViewModel';
import type { Notify } from '@shared/model/shared.model';
import { appConfig } from '@shared/service/config.service';
import { IconExternal } from '@shared/view/SvgIcons';

export function SingleTypeForm({ token, id, onNotify }: { token: string; id: SingleTypeId; onNotify: Notify }) {
  const vm = useSingleTypeViewModel(token, id, onNotify);
  const publicUrl = vm.def.publicPath.startsWith('#') ? vm.def.publicPath : `${appConfig.blogUrl}${vm.def.publicPath}`;

  if (vm.loading) return <div className="card state-box">Cargando…</div>;
  if (vm.error) return <div className="card state-box error" role="alert">{vm.error}</div>;

  return (
    <form className="card single-form" onSubmit={(event) => { event.preventDefault(); void vm.save(true); }}>
      <div className="editor-head">
        <a className="btn btn-sm" href={publicUrl} target="_blank" rel="noreferrer"><IconExternal /> Ver página</a>
        <a className="btn btn-sm" href={`${appConfig.strapiAdminUrl}/content-manager/single-types/${vm.def.strapiPath}`} target="_blank" rel="noreferrer">
          Imágenes y listas en Strapi
        </a>
      </div>
      {!vm.exists ? <p className="notice">Todavía no hay contenido guardado. Al publicar se crea.</p> : null}

      {vm.def.fields.map((field) => (
        <label key={field.name} className="field">
          <span>{field.label}</span>
          {field.kind === 'text' || field.kind === 'markdown' ? (
            <textarea
              className={`form-input ${field.kind === 'markdown' ? 'tall' : ''}`}
              value={vm.values[field.name] ?? ''}
              onChange={(event) => vm.setField(field.name, event.target.value)}
            />
          ) : (
            <input
              className="form-input"
              type={field.kind === 'email' ? 'email' : 'text'}
              value={vm.values[field.name] ?? ''}
              onChange={(event) => vm.setField(field.name, event.target.value)}
            />
          )}
          {field.kind === 'markdown' ? <small className="muted">Admite Markdown.</small> : null}
          {field.hint ? <small className="muted">{field.hint}</small> : null}
        </label>
      ))}

      <div className="editor-actions">
        <span className="muted small">{vm.dirty ? 'Hay cambios sin guardar' : 'Sin cambios'}</span>
        <span className="spacer" />
        <button type="button" className="btn" disabled={vm.saving} onClick={() => void vm.save(false)}>Guardar borrador</button>
        <button type="submit" className="btn btn-primary" disabled={vm.saving}>{vm.saving ? 'Guardando…' : 'Publicar'}</button>
      </div>
    </form>
  );
}
