'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Badge, Card, CardHeader, ListSkeleton, Skeleton } from '@/components/ui/primitives';
import { ConfirmDialog } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { SettingsNav } from '../SettingsNav';
import { emailService } from '@/services/emailService';
import { ApiError } from '@/lib/apiClient';

function EmailSettings() {
  const queryClient = useQueryClient();
  const params = useSearchParams();
  const toast = useToast();
  const [banner, setBanner] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  // The OAuth callback redirects back here with the outcome in the query string.
  useEffect(() => {
    if (params.get('connected') === '1') {
      setBanner({ tone: 'ok', text: `${params.get('email') ?? 'Your mailbox'} is now connected.` });
      void queryClient.invalidateQueries({ queryKey: ['email-account'] });
    } else if (params.get('connected') === '0') {
      setBanner({
        tone: 'error',
        text: `Connection failed: ${params.get('reason') ?? 'unknown reason'}`,
      });
    }
  }, [params, queryClient]);

  const { data, isPending } = useQuery({
    queryKey: ['email-account'],
    queryFn: () => emailService.account().then((response) => response.data),
  });

  const connect = useMutation({
    mutationFn: () => emailService.connectGoogle(),
    // A full navigation, not a popup: Google blocks its consent screen inside
    // embedded frames, and a popup would be swallowed by blockers.
    onSuccess: (response) => window.location.assign(response.data.url),
  });

  const disconnect = useMutation({
    mutationFn: () => emailService.disconnect(),
    onSuccess: () => {
      setConfirmDisconnect(false);
      toast.success('Mailbox disconnected');
      return queryClient.invalidateQueries({ queryKey: ['email-account'] });
    },
  });

  if (isPending) {
    return (
      <Card>
        <ListSkeleton rows={3} />
      </Card>
    );
  }

  const account = data?.account;

  return (
    <div className="space-y-5">
      {banner && (
        <p
          role="status"
          className={
            banner.tone === 'ok'
              ? 'rounded-[var(--radius-md)] border border-success-border bg-success-surface px-4 py-3 text-sm text-primary-800'
              : 'rounded-[var(--radius-md)] border border-error-border bg-error-surface px-4 py-3 text-sm text-error'
          }
        >
          {banner.text}
        </p>
      )}

      <Card>
        <CardHeader
          title="Your mailbox"
          description="Applications are sent from your own address — never from a shared Codixa account."
          action={
            account?.status === 'connected' ? (
              <Badge tone="success" dot>
                Connected
              </Badge>
            ) : undefined
          }
        />

        <div className="px-5 py-5">
          {!data?.configured ? (
            <p className="text-sm text-text-muted">
              Mailbox connection is not configured on this server yet. An administrator must add the
              Google OAuth credentials before anyone can connect a mailbox.
            </p>
          ) : !account ? (
            <>
              <p className="mb-4 text-sm text-text-muted">
                Connect your Gmail account so applications leave from your address and land in your own
                Sent folder. Codixa requests one permission only — <strong>send email</strong>. It cannot
                read, search or delete your mail.
              </p>
              <Button loading={connect.isPending} onClick={() => connect.mutate()}>
                Connect Gmail
              </Button>
              {connect.isError && (
                <p role="alert" className="mt-3 text-sm text-error">
                  {(connect.error as ApiError).message}
                </p>
              )}
            </>
          ) : (
            <>
              <dl className="mb-5 space-y-2 text-sm">
                <div className="flex gap-4">
                  <dt className="w-32 text-text-faint">Address</dt>
                  <dd className="font-medium text-text">{account.email}</dd>
                </div>
                <div className="flex gap-4">
                  <dt className="w-32 text-text-faint">Permission</dt>
                  <dd className="text-text">Send email only</dd>
                </div>
                <div className="flex gap-4">
                  <dt className="w-32 text-text-faint">Connected</dt>
                  <dd className="text-text">{new Date(account.connectedAt).toLocaleString()}</dd>
                </div>
                <div className="flex gap-4">
                  <dt className="w-32 text-text-faint">Last used</dt>
                  <dd className="text-text">
                    {account.lastUsedAt ? new Date(account.lastUsedAt).toLocaleString() : 'Never'}
                  </dd>
                </div>
              </dl>

              {account.status === 'revoked' && (
                <p className="mb-4 rounded-[var(--radius-md)] border border-warning-border bg-warning-surface px-4 py-3 text-sm text-warning">
                  Access to this mailbox was revoked. Reconnect it to keep sending applications.
                  {account.lastError ? ` (${account.lastError})` : ''}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                <Button variant="outline" loading={connect.isPending} onClick={() => connect.mutate()}>
                  Reconnect
                </Button>
                <Button variant="ghost" onClick={() => setConfirmDisconnect(true)}>
                  Disconnect
                </Button>
              </div>
            </>
          )}
        </div>
      </Card>

      {account && <EmailPreferences account={account} />}

      <ConfirmDialog
        open={confirmDisconnect}
        onClose={() => setConfirmDisconnect(false)}
        onConfirm={() => disconnect.mutate()}
        loading={disconnect.isPending}
        title="Disconnect this mailbox?"
        description="You will not be able to send applications until you connect a mailbox again. Applications already sent are unaffected."
        confirmLabel="Disconnect"
      />
    </div>
  );
}

function EmailPreferences({ account }: { account: NonNullable<Awaited<ReturnType<typeof emailService.account>>['data']['account']> }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    defaultSubject: account.defaultSubject ?? '',
    defaultMessage: account.defaultMessage ?? '',
    signature: account.signature ?? '',
  });

  const save = useMutation({
    mutationFn: () => emailService.savePreferences(form),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['email-account'] }),
  });

  return (
    <Card>
      <CardHeader title="Application defaults" description="Pre-filled when you compose an application" />
      <form
        className="space-y-4 px-5 py-5"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <Input
          label="Default subject"
          placeholder="Application for {position}"
          value={form.defaultSubject}
          onChange={(event) => setForm({ ...form, defaultSubject: event.target.value })}
        />

        <Textarea
          id="default-message"
          label="Default message"
          rows={5}
          value={form.defaultMessage}
          onChange={(event) => setForm({ ...form, defaultMessage: event.target.value })}
        />

        <Textarea
          id="signature"
          label="Signature"
          rows={3}
          value={form.signature}
          onChange={(event) => setForm({ ...form, signature: event.target.value })}
          hint="Appended to the end of every application."
        />

        <Button type="submit" loading={save.isPending}>
          Save defaults
        </Button>
        {save.isSuccess && <span className="ml-3 text-sm text-primary-700">Saved</span>}
      </form>
    </Card>
  );
}

export default function EmailSettingsPage() {
  return (
    <>
      <PageHeader title="Email settings" description="Connect the mailbox applications are sent from." />
      <SettingsNav />
      <Suspense fallback={<Skeleton className="h-64" />}>
        <EmailSettings />
      </Suspense>
    </>
  );
}
