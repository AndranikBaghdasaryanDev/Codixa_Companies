'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/features/auth/AuthProvider';
import { userService } from '@/services/platformService';
import { ApiError } from '@/lib/apiClient';
import { useT } from '@/i18n/I18nProvider';

/**
 * §21 — mandatory first-login profile completion. There is deliberately no
 * close button and no backdrop dismissal: the requirement is that the user
 * cannot ignore it permanently.
 */
export function ProfileCompletionModal() {
  const { user, status, refreshUser } = useAuth();
  const t = useT();
  const [form, setForm] = useState({ name: '', surname: '', profession: '', phone: '' });

  const submit = useMutation({
    mutationFn: () => userService.completeProfile(form),
    onSuccess: () => refreshUser(),
  });

  if (status !== 'authenticated' || !user || user.profileCompleted) return null;

  const details = (submit.error as ApiError)?.details as Array<{ path: string; message: string }> | undefined;
  const fieldError = (field: string) => details?.find((issue) => issue.path === field)?.message ?? null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-md rounded-[var(--radius-lg)] border border-border bg-surface p-6 shadow-[var(--shadow-overlay)] animate-scale-in">
        <h2 id="profile-modal-title" className="text-page font-semibold text-text">
          {t('auth.completeProfileTitle')}
        </h2>
        <p className="mt-1.5 mb-6 text-sm leading-relaxed text-text-muted">
          {t('auth.completeProfileSubtitle')}
        </p>

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            submit.mutate();
          }}
        >
          <Input
            label={t('users.firstName')}
            required
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            error={fieldError('name')}
          />
          <Input
            label={t('users.lastName')}
            required
            value={form.surname}
            onChange={(event) => setForm({ ...form, surname: event.target.value })}
            error={fieldError('surname')}
          />
          <Input
            label={t('auth.profession')}
            required
            placeholder="Frontend Developer"
            value={form.profession}
            onChange={(event) => setForm({ ...form, profession: event.target.value })}
            error={fieldError('profession')}
          />
          <Input
            label={t('auth.phone')}
            hint={t('auth.optional')}
            value={form.phone}
            onChange={(event) => setForm({ ...form, phone: event.target.value })}
          />

          {submit.isError && !details && (
            <p role="alert" className="rounded-[var(--radius-md)] border border-error-border bg-error-surface px-3 py-2 text-sm text-error">
              {(submit.error as ApiError).message}
            </p>
          )}

          <Button type="submit" fullWidth loading={submit.isPending}>
            {t('auth.saveAndContinue')}
          </Button>
        </form>
      </div>
    </div>
  );
}
