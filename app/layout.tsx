import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Providers } from './providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'Task Console',
  description: 'Real-time task console with offline-first caching and streaming AI summaries.',
};

export default function RootLayout({ children }: { children: ReactNode }): JSX.Element {
  return (
    <html lang="en" className="h-full">
      <body className="h-full bg-surface text-zinc-100 antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
