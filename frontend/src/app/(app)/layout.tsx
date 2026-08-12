import { Suspense } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { RequireAuth } from '@/features/auth/RequireAuth';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    // Every route in this group is private: the gate wraps the shell so an
    // anonymous visitor never sees the navigation before being sent to /login.
    <Suspense fallback={null}>
      <RequireAuth>
        <AppShell>{children}</AppShell>
      </RequireAuth>
    </Suspense>
  );
}
