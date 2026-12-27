// A game's room: the host's settings (theme, price, how many cats, trading, the room's
// colors) and the demo lobbies on the home page. Settings will later come from other
// players, so they're cleaned strictly.

export const MIN_CATS = 4;
export const MAX_CATS = 10;

/** The price slider's range and step, in dollars. The text box takes any whole dollar
    amount from `PRICE_MIN` to `PRICE_MAX_TYPED`. */
export const PRICE_MIN = 5;
export const PRICE_MAX = 100;
export const PRICE_STEP = 5;
export const PRICE_MAX_TYPED = 999;
/** How far either side of the price a gift can be. */
export const BUDGET_SPREAD = 5;

export const THEME_MAX = 24;

/** The game's description on its tag in the lobby, which the host can change. */
export const DESCRIPTION_MAX = 140;
export const DEFAULT_DESCRIPTION =
  'Everyone chooses a gift to bring. Take turns opening one or stealing someone else’s.';

/** Themes are a guide for what to bring. Other is the host's own, typed in. */
export const THEMES = [
  { id: 'anything', name: 'Anything Goes' },
  { id: 'sports', name: 'Sports' },
  { id: 'art', name: 'Art' },
  { id: 'travel', name: 'Travel' },
  { id: 'other', name: 'Other' },
] as const;
export type ThemeId = (typeof THEMES)[number]['id'];

/** The room's colors: the page behind and the rug under the cats. Their values are in
    design/pages/elephant-roulette.md, set by `data-room` in globals.css. */
export const ROOMS = [
  { id: 'plum', name: 'Plum' },
  { id: 'pine', name: 'Pine' },
  { id: 'midnight', name: 'Midnight' },
  { id: 'cocoa', name: 'Cocoa' },
] as const;
export type RoomId = (typeof ROOMS)[number]['id'];

export type RoomSettings = {
  /** What the game's about, in the host's words (the default while it's empty). */
  description: string;
  theme: ThemeId;
  /** The theme typed in for Other. */
  customTheme: string;
  /** What a gift should be worth, in whole dollars (give or take `BUDGET_SPREAD`). */
  price: number;
  /** How many cats sit at the table; bots fill the seats nobody's in. */
  cats: number;
  /** Whether bots fill the empty seats. Without them, only the cats who join play. */
  bots: boolean;
  /** Whether the game ends with a trade phase. */
  trading: boolean;
  room: RoomId;
};

export const DEFAULT_ROOM: RoomSettings = {
  description: DEFAULT_DESCRIPTION,
  theme: 'anything',
  customTheme: '',
  price: 20,
  cats: 7,
  bots: true,
  trading: true,
  room: 'plum',
};

/** Folds runs of spaces and caps a typed theme. */
export function cleanTheme(theme: string): string {
  return theme.replace(/\s+/g, ' ').trimStart().slice(0, THEME_MAX);
}

/** Folds runs of spaces and caps a typed description. */
export function cleanDescription(description: string): string {
  return description.replace(/\s+/g, ' ').trimStart().slice(0, DESCRIPTION_MAX);
}

/** The description as it reads: the host's, or the default while that's empty. */
export function descriptionOf(settings: RoomSettings): string {
  return settings.description.trim() || DEFAULT_DESCRIPTION;
}

/** A price from the slider or the text box, as a whole number in range. */
export function cleanPrice(price: number): number {
  if (!Number.isFinite(price)) return DEFAULT_ROOM.price;
  return Math.min(PRICE_MAX_TYPED, Math.max(1, Math.round(price)));
}

/** How many cats sit at the table: the host's number, or with no bots, only the cats
    who've joined (and you). */
export function tableSize(settings: RoomSettings, here: string[]): number {
  return settings.bots ? settings.cats : here.length + 1;
}

export function cleanCats(cats: number): number {
  return Math.min(MAX_CATS, Math.max(MIN_CATS, Math.round(cats)));
}

/** The theme as it reads: its name, or what the host typed for Other (Anything Goes
    while that's empty). */
export function themeName(settings: RoomSettings): string {
  if (settings.theme === 'other') return settings.customTheme.trim() || 'Anything Goes';
  return THEMES.find((t) => t.id === settings.theme)!.name;
}

/** "$15 to $25" for a $20 game. */
export function budget(price: number): string {
  return `$${Math.max(0, price - BUDGET_SPREAD)} to $${price + BUDGET_SPREAD}`;
}

/** A lobby on the home page. For now they're demos: the cats in them are bots, and
    joining makes you the host. */
export type Lobby = {
  id: string;
  name: string;
  settings: RoomSettings;
  /** The bots already in it, by name from the roster, its host first. */
  here: string[];
};

export const DEMO_LOBBIES: Lobby[] = [
  {
    id: 'art',
    name: 'Biscuit’s Art Swap',
    settings: { ...DEFAULT_ROOM, theme: 'art', price: 20, cats: 8 },
    here: ['Biscuit', 'Mochi', 'Pepper', 'Juniper'],
  },
  {
    id: 'sports',
    name: 'Pepper’s Game Night',
    settings: { ...DEFAULT_ROOM, theme: 'sports', price: 25, cats: 6, room: 'pine' },
    here: ['Pepper', 'Noodle'],
  },
  {
    id: 'travel',
    name: 'Juniper’s Getaway',
    settings: { ...DEFAULT_ROOM, theme: 'travel', price: 30, cats: 10, room: 'midnight' },
    here: ['Juniper', 'Waffles', 'Tofu', 'Clover', 'Mochi', 'Pumpkin', 'Biscuit', 'Noodle'],
  },
  {
    id: 'anything',
    name: 'Noodle’s Party',
    settings: { ...DEFAULT_ROOM, price: 15, cats: 4, trading: false, room: 'cocoa' },
    here: ['Noodle'],
  },
];
