// What's inside the gifts. You bring your own (a name, an optional link and an icon);
// the bots bring dummy gifts. `appeal` (1 to 10) is how much bots want one; players
// never see it. Gifts you bring are saved in localStorage and will later come from
// other players, so they're parsed strictly.

import type { ThemeId } from './rooms';

export type GiftItem = {
  name: string;
  appeal: number;
  /** Key into `ITEM_SPRITES` in sprites.tsx: one of `ICONS`. */
  sprite: string;
  /** Where to find the real thing: an http(s) address, or empty. */
  link: string;
};

const dummy = (name: string, appeal: number, sprite: string): GiftItem => ({
  name,
  appeal,
  sprite,
  link: '',
});

export const GIFTS: GiftItem[] = [
  dummy('Rubber Duck', 4, 'duck'),
  dummy('Snow Globe', 7, 'globe'),
  dummy('Tiny Cactus', 5, 'cactus'),
  dummy('Lava Lamp', 9, 'lava'),
  dummy('Cocoa Mug', 6, 'mug'),
  dummy('Fuzzy Sock', 3, 'sock'),
  dummy('Disco Ball', 8, 'disco'),
  dummy('Yarn Ball', 6, 'yarn'),
  dummy('Fish Plushie', 7, 'fish'),
  dummy('Fancy Candle', 5, 'candle'),
  dummy('Tiny Top Hat', 8, 'hat'),
  dummy('Catnip Mouse', 9, 'mouse'),
];

export type Icon = { sprite: string; label: string };

/** Icons for the themes with things of their own to bring. Only you pick these: the
    bots' gifts are `GIFTS`. */
export const THEME_ICONS: Partial<Record<ThemeId, Icon[]>> = {
  sports: [
    { sprite: 'trophy', label: 'Trophy' },
    { sprite: 'medal', label: 'Gold Medal' },
    { sprite: 'dumbbell', label: 'Dumbbell' },
  ],
  art: [
    { sprite: 'palette', label: 'Paint Palette' },
    { sprite: 'brush', label: 'Paintbrush' },
    { sprite: 'crayon', label: 'Crayon' },
  ],
  travel: [
    { sprite: 'suitcase', label: 'Suitcase' },
    { sprite: 'plane', label: 'Toy Plane' },
    { sprite: 'camera', label: 'Camera' },
  ],
};

/** The icons a gift can show once it's opened, with their names for screen readers:
    the bots' gifts, then each theme's. */
export const ICONS: Icon[] = [
  ...GIFTS.map((g) => ({ sprite: g.sprite, label: g.name })),
  ...Object.values(THEME_ICONS).flat(),
];

/** The icons in the order the gift picker shows them: the game's theme's first. */
export function iconsFor(theme: ThemeId): Icon[] {
  const first = THEME_ICONS[theme] ?? [];
  return [...first, ...ICONS.filter((i) => !first.includes(i))];
}

/** How many wrapped box shapes there are (`SHAPES` in sprites.tsx). */
export const WRAP_SHAPES = 6;
/** How many wrapping papers there are (`WRAPS` in sprites.tsx). */
export const WRAP_COLORS = 7;
/** How many ribbon colors there are (`RIBBONS` in sprites.tsx). */
export const RIBBON_COLORS = 6;
/** The ribbon each wrapping paper comes with, unless whoever brought it picks another:
    an index into `RIBBONS`, by wrapping. */
export const DEFAULT_RIBBONS = [0, 1, 2, 3, 4, 2, 5];

/** How appealing bots find a gift a player brought: a real gift, better than most. */
const BROUGHT_APPEAL = 8;

export const GIFT_NAME_MAX = 32;
export const GIFT_LINK_MAX = 500;

/** A gift as you're filling it in before the game. It starts with an icon picked, and
    an empty name stands for the icon's own name, so there's always a gift to bring. */
export type GiftDraft = {
  name: string;
  link: string;
  icon: string;
  wrap: number;
  ribbon: number;
  shape: number;
};

/** What a player brings: the gift and the box it's wrapped in. */
export type Bring = { item: GiftItem; wrap: number; ribbon: number; shape: number };

export const DEFAULT_DRAFT: GiftDraft = {
  name: '',
  link: '',
  icon: ICONS[0].sprite,
  wrap: 0,
  ribbon: DEFAULT_RIBBONS[0],
  shape: 0,
};

/** Folds runs of spaces and caps a gift's name. */
export function cleanGiftName(name: string): string {
  return name.replace(/\s+/g, ' ').trimStart().slice(0, GIFT_NAME_MAX);
}

/** The link as a full http(s) address, '' for none, or null if it isn't one. */
export function cleanLink(link: string): string | null {
  const text = link.trim();
  if (text === '') return '';
  if (text.length > GIFT_LINK_MAX) return null;
  try {
    // People paste "example.com/thing" without the https://
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (!url.hostname.includes('.')) return null;
    return url.href;
  } catch {
    return null;
  }
}

const index = (value: unknown, count: number) =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) < count;

/** A draft from untrusted data, or null if anything about it is off. */
export function parseDraft(data: unknown): GiftDraft | null {
  if (typeof data !== 'object' || data === null) return null;
  const { name, link, icon, wrap, shape } = data as Record<string, unknown>;
  if (typeof name !== 'string' || typeof link !== 'string') return null;
  // Drafts saved before an icon was always picked have none: they get the first
  const sprite = icon ?? ICONS[0].sprite;
  if (!ICONS.some((i) => i.sprite === sprite)) return null;
  // Drafts saved before ribbons could be picked have the wrapping's own ribbon
  const ribbon = (data as Record<string, unknown>).ribbon ?? DEFAULT_RIBBONS[wrap as number];
  if (!index(wrap, WRAP_COLORS) || !index(shape, WRAP_SHAPES) || !index(ribbon, RIBBON_COLORS))
    return null;
  return {
    name: cleanGiftName(name),
    link: link.slice(0, GIFT_LINK_MAX),
    icon: sprite as string,
    wrap: wrap as number,
    ribbon: ribbon as number,
    shape: shape as number,
  };
}

/** The name a draft's gift goes by: its own, or its icon's while it has none. */
export function giftNameOf(draft: GiftDraft): string {
  return draft.name.trim() || (ICONS.find((i) => i.sprite === draft.icon)?.label ?? 'Gift');
}

/** The gift a draft brings, or null if its link isn't a web address. */
export function bringFrom(draft: GiftDraft): Bring | null {
  const name = giftNameOf(draft);
  const link = cleanLink(draft.link);
  if (link === null) return null;
  return {
    item: { name, appeal: BROUGHT_APPEAL, sprite: draft.icon, link },
    wrap: draft.wrap,
    ribbon: draft.ribbon,
    shape: draft.shape,
  };
}
