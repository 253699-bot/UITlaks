import { useState } from 'react';
import type { FormEvent } from 'react';
import type { LoginStatus } from '@auth/model/auth.model';
import { authService } from '@auth/service/auth.service';

export function useLoginViewModel(onSignIn: (token: string) => void) {
  const [token, setToken] = useState('');
  const [status, setStatus] = useState<LoginStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setStatus('checking');
    setError(null);
    try {
      await authService.verifyToken(token);
      onSignIn(token.trim());
    } catch (reason) {
      setStatus('error');
      setError((reason as Error).message);
    }
  };

  return { token, setToken, status, error, submit };
}
