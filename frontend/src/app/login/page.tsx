'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/primitives';
import { useAuth } from '@/features/auth/AuthProvider';
import { ApiError } from '@/lib/apiClient';
import { useT } from '@/i18n/I18nProvider';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';

/**
 * `next` arrives in the URL, so it is attacker-controlled: only a same-site
 * path is ever followed. `//evil.com` is a protocol-relative URL, which is why
 * a leading slash alone is not enough.
 */
function safeNext(value: string | null): string | null {
  if (!value?.startsWith('/') || value.startsWith('//')) return null;
  return value;
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { login, status } = useAuth();
  const t = useT();
  const next = safeNext(params.get('next'));

  // Someone who already has a session has no business on the sign-in screen —
  // this is the other half of the route guard.
  useEffect(() => {
    if (status === 'authenticated') router.replace(next ?? '/dashboard');
  }, [status, router, next]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(email, password);
      // A seeded or admin-reset credential is temporary — send the user
      // straight to the change-password screen (§69).
      if (user.mustChangePassword) {
        router.push('/settings/password');
        return;
      }
      router.push(next ?? '/dashboard');
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : t('auth.signInError'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="w-full max-w-sm p-7">
      <div className="mb-7 flex items-center gap-2.5">
        <span className="flex size-8 items-center justify-center rounded-[var(--radius-md)] bg-ink text-sm font-bold text-primary">
          C
        </span>
        <span className="text-sm font-semibold tracking-tight">{t('brand')}</span>
        <span className="ml-auto">
          <LanguageSwitcher />
        </span>
      </div>

      <h1 className="text-page font-semibold text-text">{t('auth.signInTitle')}</h1>
      <p className="mt-1.5 mb-6 text-sm leading-relaxed text-text-muted">{t('auth.signInSubtitle')}</p>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label={t('auth.email')}
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@company.com"
        />

        <Input
          label={t('auth.password')}
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="••••••••"
          trailingSlot={
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              aria-pressed={showPassword}
              aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
              className="rounded-md px-2 py-1 text-xs font-medium text-text-muted transition-colors hover:bg-surface-muted hover:text-text"
            >
              {showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
            </button>
          }
        />

        {error && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-[var(--radius-md)] border border-error-border bg-error-surface px-3 py-2.5 text-sm text-error"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 size-4 shrink-0">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7.5v5M12 16v.3" strokeLinecap="round" />
            </svg>
            {error}
          </p>
        )}

        <Button type="submit" fullWidth size="lg" loading={submitting}>
          {t('common.signIn')}
        </Button>
      </form>
    </Card>
  );
}

export default function LoginPage() {
  return (
    // The sign-in screen is the one place the brand mint carries the whole
    // background: there is no data here to compete with it.
    <div className="flex min-h-screen items-center justify-center bg-linear-to-b from-surface-brand to-canvas px-4 py-10">
      <Suspense fallback={<div className="skeleton h-96 w-full max-w-sm rounded-[var(--radius-card)]" />}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
