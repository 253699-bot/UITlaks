import type { ToastMessage } from '@shared/model/shared.model';

export function ToastStack({ toasts }: { toasts: ToastMessage[] }) {
  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast ${toast.tone === 'error' ? 'toast-error' : ''}`}>
          {toast.text}
        </div>
      ))}
    </div>
  );
}
