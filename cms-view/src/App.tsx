import { useCoreViewModel } from '@core/viewmodel/useCoreViewModel';
import { AppShell } from '@core/view/AppShell';
import { LandingView } from '@landing/view/LandingView';
import { LoginView } from '@auth/view/LoginView';
import { DashboardView } from '@dashboard/view/DashboardView';
import { ContentView } from '@content/view/ContentView';
import { ToastStack } from '@shared/view/ToastStack';

export function App() {
  const core = useCoreViewModel();

  let page;
  if (core.route === 'landing') {
    page = <LandingView isSignedIn={Boolean(core.session)} onNavigate={core.navigate} />;
  } else if (core.route === 'login' || !core.session) {
    page = <LoginView onSignIn={core.signIn} onNavigate={core.navigate} />;
  } else {
    page = (
      <AppShell active={core.route} onNavigate={core.navigate} onToggleTheme={core.toggleTheme} onSignOut={core.signOut}>
        {core.route === 'dashboard' ? (
          <DashboardView token={core.session.token} onNotify={core.notify} onSessionExpired={core.signOut} />
        ) : (
          <ContentView token={core.session.token} onNotify={core.notify} />
        )}
      </AppShell>
    );
  }

  return (
    <>
      {page}
      <ToastStack toasts={core.toasts} />
    </>
  );
}

export default App;
