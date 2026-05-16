import type { Metadata } from 'next';
import { Inter } from 'next/font/google';

import { QueryProvider } from '../providers/query-provider';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'TraceLab',
  description:
    'AI-powered local observability workspace for tracing, debugging, and understanding application behavior in real time.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
