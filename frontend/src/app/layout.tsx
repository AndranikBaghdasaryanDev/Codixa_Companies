import type { Metadata } from 'next';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: {
    default: 'Codixa Companies',
    template: '%s · Codixa Companies',
  },
  description:
    'Company intelligence, job discovery, CV management and application tracking for the Armenian tech market.',
  // Admin surfaces must never be indexed (§81).
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Armenian is the default; `I18nProvider` updates `documentElement.lang`
  // after mount when the visitor has chosen otherwise.
  return (
    <html lang="hy">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
