'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useAuth } from './AuthProvider';

/**
 * The gate in front of every `(app)` route. While the session is still being
 * restored nothing is rendered — showing the shell first and redirecting a
 * moment later would flash private chrome at an anonymous visitor. Once the
 * answer is known an anonymous visitor goes straight to `/login`, carrying
 * `next` so signing in returns them to where they were headed.
 *
 * This is UX only: every route is re-checked server-side (§80).
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (status !== 'anonymous') return;
    const query = searchParams.toString();
    const next = query ? `${pathname}?${query}` : pathname;
    // `replace`, not `push`: a blocked page must not sit in the back stack.
    router.replace(`/login?next=${encodeURIComponent(next)}`);
  }, [status, router, pathname, searchParams]);

  if (status !== 'authenticated') return <SessionSplash />;

  return <>{children}</>;
}

function SessionSplash() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="flex min-h-screen items-center justify-center bg-canvas"
    >
      <span className="size-6 animate-spin rounded-full border-2 border-border border-t-secondary" />
    </div>
  );
}
