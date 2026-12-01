import '@auth/view/login.css';
import type { AppRoute } from '@core/model/app.model';
import { useLoginViewModel } from '@auth/viewmodel/useLoginViewModel';
import { appConfig } from '@shared/service/config.service';

interface LoginViewProps {
  onSignIn: (token: string) => void;
  onNavigate: (route: AppRoute) => void;
}

export function LoginView({ onSignIn, onNavigate }: LoginViewProps) {
  const vm = useLoginViewModel(onSignIn);

  return (
    <div className="login-page">
      <form className="login-card card" onSubmit={vm.submit}>
        <button type="button" className="brand login-brand" onClick={() => onNavigate('landing')}>
          <span className="brand-icon">UI</span> UI Talks CMS
        </button>
        <h1>Iniciar sesión</h1>
        <p>
          Pega un API token de <strong>acceso total</strong> de Strapi. Se crea en{' '}
          <a href={`${appConfig.strapiAdminUrl}/settings/api-tokens`} target="_blank" rel="noreferrer">
            Settings → API Tokens
          </a>
          . Se guarda solo en esta pestaña.
        </p>
        <label className="form-field">
          <span>API token</span>
          <input
            className="form-input"
            type="password"
            autoComplete="off"
            value={vm.token}
            onChange={(event) => vm.setToken(event.target.value)}
            required
          />
        </label>
        {vm.error ? <p className="login-error" role="alert">{vm.error}</p> : null}
        <button type="submit" className="btn btn-primary" disabled={vm.status === 'checking'}>
          {vm.status === 'checking' ? 'Verificando…' : 'Entrar'}
        </button>
        <small>Conectado a {appConfig.strapiUrl}</small>
      </form>
    </div>
  );
}
