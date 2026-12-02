import type { Metadata } from 'next';
import ElephantRoulette from './ElephantRoulette';

export const metadata: Metadata = {
  title: 'Elephant Roulette',
  description: 'Elephant Roulette on Big A Website',
};

// Route entry for Elephant Roulette.
export default function Page() {
  return <ElephantRoulette />;
}
