import { api } from '@/lib/apiClient';

export interface EmailAccountState {
  /** False when the server has no Google OAuth app configured at all. */
  configured: boolean;
  account: {
    provider: string;
    email: string;
    status: 'connected' | 'revoked' | 'error';
    scopes: string[];
    connectedAt: string;
    lastUsedAt: string | null;
    lastError: string | null;
    signature: string | null;
    defaultSubject: string | null;
    defaultMessage: string | null;
  } | null;
}

export const emailService = {
  account: () => api.get<EmailAccountState>('/email/account'),

  connectGoogle: () => api.post<{ url: string }>('/email/google/connect'),

  disconnect: () => api.delete<{ disconnected: boolean }>('/email/account'),

  savePreferences: (input: {
    signature?: string | null;
    defaultSubject?: string | null;
    defaultMessage?: string | null;
  }) => api.patch('/email/preferences', input),

  sent: () => api.get<any[]>('/email/sent'),

  send: (
    applicationId: string,
    input: { recipient?: string; subject: string; message: string; attachCv?: boolean },
  ) => api.post<{ sent: boolean; from: string; recipient: string; messageId: string }>(
    `/email/applications/${applicationId}/send`,
    input,
  ),
};
