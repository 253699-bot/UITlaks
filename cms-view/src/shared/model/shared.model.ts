export type ThemeMode = 'light' | 'dark';

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'info' | 'error';
}

export type Notify = (text: string, tone?: 'info' | 'error') => void;

export interface AsyncState<T> {
  status: 'idle' | 'loading' | 'ready' | 'error';
  data: T | null;
  error: string | null;
}

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
