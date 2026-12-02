import type { Metadata } from 'next';
import ElephantRoulette from './ElephantRoulette';

export const metadata: Metadata = {
  title: 'Elephant Roulette',
  description: 'Elephant Roulette on Big A Website',
  // Kept out of search engines while it's a proof of concept; it isn't linked from the
  // home page either, so only people with the link find it
  robots: { index: false, follow: false },
};

// Route entry for Elephant Roulette.
export default function Page() {
  return <ElephantRoulette />;
}
