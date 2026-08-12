import { api, setAccessToken } from '@/lib/apiClient';
import type { AuthUser } from '@/types';

interface SessionPayload {
  user: AuthUser;
  accessToken: string;
}

export const authService = {
  async login(email: string, password: string): Promise<AuthUser> {
    const { data } = await api.post<SessionPayload>('/auth/login', { email, password });
    setAccessToken(data.accessToken);
    return data.user;
  },

  async register(input: { name: string; surname?: string; email: string; password: string }) {
    const { data } = await api.post<SessionPayload>('/auth/register', input);
    setAccessToken(data.accessToken);
    return data.user;
  },

  async logout(): Promise<void> {
    try {
      await api.post('/auth/logout');
    } finally {
      // The local session is cleared even if the server call fails, so a user
      // is never left believing they are still signed in.
      setAccessToken(null);
    }
  },

  me: () => api.get<AuthUser>('/auth/me'),

  changePassword: (currentPassword: string, newPassword: string) =>
    api.post('/auth/change-password', { currentPassword, newPassword }),
};
