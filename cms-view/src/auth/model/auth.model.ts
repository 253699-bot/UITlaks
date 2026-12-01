export interface LoginForm {
  token: string;
}

export type LoginStatus = 'idle' | 'checking' | 'error';
