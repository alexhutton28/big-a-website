// How a cat looks and what it's called, as plain data: the page draws it (sprites.tsx),
// and a game server can check it. Profiles come from localStorage (and later from other
// players), so they're parsed strictly.

export type CatLook = {
  /** Index into `COATS`. */
  coat: number;
  /** Index into `MARKINGS`. */
  markings: number;
  /** Index into `EYES`. */
  eyes: number;
  /** Index into `ACCESSORIES`. */
  accessory: number;
  /** Index into `FURS`: short or long hair. */
  fur: number;
};

/** Fur colors: the coat, the lighter muzzle and belly, and the darker stripes. */
export const COATS = [
  { name: 'Ginger', fur: '#e8913a', light: '#ffe3c2', dark: '#b9642a' },
  { name: 'Gray', fur: '#8c93a8', light: '#d9dce6', dark: '#6a7088' },
  { name: 'Black', fur: '#33303a', light: '#4a4652', dark: '#1f1c24' },
  { name: 'White', fur: '#f2eee8', light: '#ffffff', dark: '#d8d2c8' },
  { name: 'Cream', fur: '#eadbc4', light: '#f8f0e3', dark: '#6b4a3a' },
  { name: 'Cocoa', fur: '#7a4a32', light: '#c9a080', dark: '#4f2d1d' },
  { name: 'Tan', fur: '#c98a5a', light: '#f3e9da', dark: '#3a2a26' },
  { name: 'Smoke', fur: '#5a5f73', light: '#9aa0b0', dark: '#3d4152' },
];

export const MARKINGS = ['Plain', 'Tabby', 'Tuxedo'];

export const EYES = [
  { name: 'Dark', color: '#2a2a2a' },
  { name: 'Amber', color: '#f4c95d' },
  { name: 'Green', color: '#9ad46a' },
  { name: 'Blue', color: '#6fb7ff' },
];

export const ACCESSORIES = ['None', 'Santa Hat', 'Bow', 'Scarf', 'Bell'];

export const FURS = ['Short', 'Long'];

export const NAME_MAX = 16;

export type Profile = { name: string; look: CatLook };

export const DEFAULT_PROFILE: Profile = {
  name: '',
  look: { coat: 0, markings: 1, eyes: 0, accessory: 0, fur: 0 },
};

/** Trims a name, folds runs of spaces, and caps its length. */
export function cleanName(name: string): string {
  return name.replace(/\s+/g, ' ').trimStart().slice(0, NAME_MAX);
}

const index = (value: unknown, count: number) =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) < count;

/** A profile from untrusted data, or null if anything about it is off. */
export function parseProfile(data: unknown): Profile | null {
  if (typeof data !== 'object' || data === null) return null;
  const { name, look } = data as Record<string, unknown>;
  if (typeof name !== 'string' || typeof look !== 'object' || look === null) return null;
  const { coat, markings, eyes, accessory } = look as Record<string, unknown>;
  // Profiles saved before long hair have no fur: they're short-haired
  const fur = (look as Record<string, unknown>).fur ?? 0;
  if (
    !index(fur, FURS.length) ||
    !index(coat, COATS.length) ||
    !index(markings, MARKINGS.length) ||
    !index(eyes, EYES.length) ||
    !index(accessory, ACCESSORIES.length)
  )
    return null;
  return {
    name: cleanName(name),
    look: { coat, markings, eyes, accessory, fur } as CatLook,
  };
}
