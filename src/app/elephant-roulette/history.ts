// Your past games: what you brought and what you went home with, newest first. Saved
// in localStorage (`elephant-roulette-games`) once a game ends, and parsed strictly like
// everything else that's saved.

import { GIFT_LINK_MAX, GIFT_NAME_MAX, ICONS, type GiftItem } from './gifts';

/** A gift as the history keeps it: enough to draw and name it. */
export type PastGift = { name: string; sprite: string; link: string };

export type PastGame = {
  /** When it ended, in milliseconds since 1970. */
  at: number;
  /** The game's name, like "Biscuit's Art Swap". */
  room: string;
  brought: PastGift;
  won: PastGift;
};

/** How many games are kept; older ones drop off. */
export const HISTORY_MAX = 30;
const ROOM_NAME_MAX = 60;

export function pastGift(item: GiftItem): PastGift {
  return { name: item.name, sprite: item.sprite, link: item.link };
}

function parseGift(data: unknown): PastGift | null {
  if (typeof data !== 'object' || data === null) return null;
  const { name, sprite, link } = data as Record<string, unknown>;
  if (typeof name !== 'string' || typeof sprite !== 'string' || typeof link !== 'string')
    return null;
  if (!ICONS.some((i) => i.sprite === sprite)) return null;
  // Only web addresses, since a link is drawn as one
  if (link !== '' && !/^https?:\/\//.test(link)) return null;
  return {
    name: name.slice(0, GIFT_NAME_MAX),
    sprite,
    link: link.slice(0, GIFT_LINK_MAX),
  };
}

function parseGame(data: unknown): PastGame | null {
  if (typeof data !== 'object' || data === null) return null;
  const { at, room, brought, won } = data as Record<string, unknown>;
  if (typeof at !== 'number' || !Number.isFinite(at) || typeof room !== 'string') return null;
  const b = parseGift(brought);
  const w = parseGift(won);
  if (!b || !w) return null;
  return { at, room: room.slice(0, ROOM_NAME_MAX), brought: b, won: w };
}

/** The saved history, skipping any game that doesn't parse. */
export function parseHistory(data: unknown): PastGame[] | null {
  if (!Array.isArray(data)) return null;
  return data
    .map(parseGame)
    .filter((g): g is PastGame => g !== null)
    .slice(0, HISTORY_MAX);
}

/** The history with a new game on top. */
export function addGame(history: PastGame[], game: PastGame): PastGame[] {
  return [game, ...history].slice(0, HISTORY_MAX);
}
