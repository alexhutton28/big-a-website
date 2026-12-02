import type { Viewport } from 'next';
import type { ReactNode } from 'react';
import { Fredoka } from 'next/font/google';

// Browser bar color matches the header (hearth)
export const viewport: Viewport = {
  themeColor: '#2b1d2f',
};

// Fredoka: soft, round and warm, for a cozy party. Only this page uses it, so it's
// loaded here rather than in the root layout
const fredoka = Fredoka({
  variable: '--font-fredoka',
  subsets: ['latin'],
  weight: ['400', '600'],
});

export default function ElephantRouletteLayout({ children }: { children: ReactNode }) {
  return <div className={fredoka.variable}>{children}</div>;
}
