'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PageHeader } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/primitives';
import { SettingsNav } from '../SettingsNav';
import { useAuth } from '@/features/auth/AuthProvider';
import { authService } from '@/services/authService';
import { ApiError } from '@/lib/apiClient';
import { useT } from '@/i18n/I18nProvider';

export default function ChangePasswordPage() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const t = useT();
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Validated on change rather than only on submit, so the mismatch is caught
  // before the user commits to the round trip.
  const mismatch = confirm.length > 0 && newPassword !== confirm;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (newPassword !== confirm) {
      setError(t('auth.passwordsDoNotMatch'));
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      // The backend revokes every session on a password change, so the local
      // one is now dead too — sign out cleanly rather than 401 on the next call.
      await logout();
      router.push('/login');
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : t('common.somethingWentWrong'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageHeader title={t('auth.changePassword')} description={t('auth.changePasswordSubtitle')} />
      <SettingsNav />

      {user?.mustChangePassword && (
        <p className="mb-5 flex max-w-md items-start gap-2.5 rounded-[var(--radius-md)] border border-warning-border bg-warning-surface px-4 py-3 text-sm text-warning">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="mt-0.5 size-4 shrink-0">
            <path d="M12 4 2.5 20h19L12 4Z" strokeLinejoin="round" />
            <path d="M12 10v4M12 17v.3" strokeLinecap="round" />
          </svg>
          {t('auth.mustChangeNotice')}
        </p>
      )}

      <Card className="max-w-md p-6">
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input
            label={t('auth.currentPassword')}
            type="password"
            autoComplete="current-password"
            required
            value={currentPassword}
            onChange={(event) => setCurrent(event.target.value)}
          />
          <Input
            label={t('auth.newPassword')}
            type="password"
            autoComplete="new-password"
            required
            value={newPassword}
            onChange={(event) => setNew(event.target.value)}
            hint={t('auth.passwordHint')}
          />
          <Input
            label={t('auth.confirmPassword')}
            type="password"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            error={mismatch ? t('auth.passwordsDoNotMatch') : null}
          />

          {error && !mismatch && (
            <p
              role="alert"
              className="rounded-[var(--radius-md)] border border-error-border bg-error-surface px-3 py-2 text-sm text-error"
            >
              {error}
            </p>
          )}

          <Button type="submit" fullWidth loading={submitting} disabled={mismatch}>
            {t('auth.changePassword')}
          </Button>
        </form>
      </Card>
    </>
  );
}
