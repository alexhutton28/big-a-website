// Drawing the turn order, as a pure reducer like game.ts: one face-down card per cat
// is fanned out, numbered 1 to n, and once it opens (`opensAt`, after a countdown)
// every cat grabs one. First come, first served: a
// card goes to the cat who grabbed it, unless another cat grabbed it at the same time
// (within `GRAB_WINDOW_MS`). Then those cats play rock paper scissors for it until one
// is left standing, and the others grab another card. Time comes in as `at` (in
// milliseconds) on each action, so a server can run the same code with its own clock.

import type { PlayerId } from './game';

/** Grabs this close together count as at the same time. */
export const GRAB_WINDOW_MS = 300;

/** How long a round of rock paper scissors waits for throws before time's up. */
export const THROW_LIMIT_MS = 10_000;

export const THROWS = ['rock', 'paper', 'scissors'] as const;
export type Throw = (typeof THROWS)[number];

/** What each throw beats. */
const BEATS: Record<Throw, Throw> = { rock: 'scissors', paper: 'rock', scissors: 'paper' };

/** Cats reaching for a card: who, and when the first of them grabbed it. */
export type Grab = { players: PlayerId[]; at: number };

export type Duel = {
  card: number;
  /** The cats still in it. */
  players: PlayerId[];
  /** This round's throws, kept secret until everyone in the duel has thrown. */
  throws: Partial<Record<PlayerId, Throw>>;
  /** When this round of throws started, in the same milliseconds as `at`. */
  startedAt: number;
};

export type Draw = {
  players: PlayerId[];
  /** When cards can first be grabbed, in the same milliseconds as `at`. */
  opensAt: number;
  /** The number on each card, by its place in the fan. */
  numbers: number[];
  /** Who has each card for good. */
  owners: (PlayerId | null)[];
  /** Grabs whose window is still open, by card. */
  grabs: (Grab | null)[];
  duels: Duel[];
  /** Counts cards handed out and rounds of throws, so the page can tell what's new. */
  round: number;
  /** Each cat's last throw, face up, for showing what happened. */
  shown: Partial<Record<PlayerId, Throw>>;
};

export type DrawAction =
  | { kind: 'pick'; player: PlayerId; card: number; at: number }
  /** Hands out the cards whose grab window has closed by `at`. */
  | { kind: 'settle'; at: number }
  | { kind: 'throw'; player: PlayerId; throw: Throw; at: number }
  /** Hands the free cards straight to every cat still free to grab one, in the order
      given (the caller shuffles it), when the draw has stalled or only one card is left. */
  | { kind: 'deal'; at: number; cards: number[] }
  /** A round of rock paper scissors ran out of time (`THROW_LIMIT_MS` after it
      started): the cats who didn't throw are out. One thrower gets the card; several
      play on with what they threw; with no throws at all, `roll` (0 to 1) picks who
      gets it. */
  | { kind: 'timeUp'; card: number; roll: number; at: number };

export function newDraw(
  players: PlayerId[],
  random: () => number = Math.random,
  opensAt = 0
): Draw {
  const numbers = players.map((_, i) => i + 1);
  for (let i = numbers.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [numbers[i], numbers[j]] = [numbers[j], numbers[i]];
  }
  return {
    players,
    opensAt,
    numbers,
    owners: numbers.map(() => null),
    grabs: numbers.map(() => null),
    duels: [],
    round: 0,
    shown: {},
  };
}

export function cardOf(draw: Draw, player: PlayerId): number | null {
  const card = draw.owners.indexOf(player);
  return card < 0 ? null : card;
}

/** The turn order once every cat has a card, or null until then. */
export function drawnOrder(draw: Draw): PlayerId[] | null {
  if (draw.owners.some((o) => o === null)) return null;
  return draw.owners
    .map((player, card) => ({ player: player!, number: draw.numbers[card] }))
    .sort((a, b) => a.number - b.number)
    .map((o) => o.player);
}

/** The duel a cat is in, if any. */
export function duelOf(draw: Draw, player: PlayerId): Duel | undefined {
  return draw.duels.find((d) => d.players.includes(player));
}

/** The card a cat is reaching for, while its grab window is open. */
export function grabOf(draw: Draw, player: PlayerId): number | null {
  const card = draw.grabs.findIndex((g) => g?.players.includes(player));
  return card < 0 ? null : card;
}

/** Whether a card is face up: someone has it, or cats are playing for it. */
export function isFaceUp(draw: Draw, card: number): boolean {
  return draw.owners[card] !== null || draw.duels.some((d) => d.card === card);
}

/** Whether a cat still needs a card and is free to grab one. */
export function canGrab(draw: Draw, player: PlayerId): boolean {
  return cardOf(draw, player) === null && grabOf(draw, player) === null && !duelOf(draw, player);
}

/** Cards a cat can grab at `at`: free ones, or ones someone grabbed only just now. */
export function pickableCards(draw: Draw, player: PlayerId, at: number): number[] {
  if (!canGrab(draw, player) || at < draw.opensAt) return [];
  return draw.numbers.flatMap((_, card) => {
    if (isFaceUp(draw, card)) return [];
    const grab = draw.grabs[card];
    return !grab || at - grab.at <= GRAB_WINDOW_MS ? [card] : [];
  });
}

/** The cats still free to grab a card, and the cards left for them, while nobody is
    mid-grab: what a deal would hand out. */
export function leftToDeal(draw: Draw): { players: PlayerId[]; cards: number[] } {
  if (draw.grabs.some(Boolean)) return { players: [], cards: [] };
  return {
    players: draw.players.filter((p) => canGrab(draw, p)),
    cards: draw.numbers.flatMap((_, card) => (isFaceUp(draw, card) ? [] : [card])),
  };
}

/** When the next grab window closes, or null if none is open. */
export function nextSettle(draw: Draw): number | null {
  const open = draw.grabs.flatMap((g) => (g ? [g.at + GRAB_WINDOW_MS] : []));
  return open.length > 0 ? Math.min(...open) : null;
}

/** Whether a cat still has to throw this round. */
export function mustThrow(draw: Draw, player: PlayerId): boolean {
  const duel = duelOf(draw, player);
  return !!duel && !(player in duel.throws);
}

/** Applies a grab, a settle or a throw. Anything that doesn't fit leaves the draw as it is. */
export function applyDraw(draw: Draw, action: DrawAction): Draw {
  switch (action.kind) {
    case 'pick': {
      if (!pickableCards(draw, action.player, action.at).includes(action.card)) return draw;
      const grabs = [...draw.grabs];
      const grab = grabs[action.card];
      grabs[action.card] = grab
        ? { ...grab, players: [...grab.players, action.player] }
        : { players: [action.player], at: action.at };
      return { ...draw, grabs };
    }

    case 'settle': {
      const owners = [...draw.owners];
      const duels = [...draw.duels];
      const shown = { ...draw.shown };
      let changed = false;
      const grabs = draw.grabs.map((grab, card) => {
        if (!grab || action.at - grab.at <= GRAB_WINDOW_MS) return grab;
        changed = true;
        // Alone, the card is yours; together, it's rock paper scissors, starting with no
        // throws showing from an earlier duel
        if (grab.players.length === 1) owners[card] = grab.players[0];
        else {
          duels.push({ card, players: grab.players, throws: {}, startedAt: action.at });
          grab.players.forEach((p) => delete shown[p]);
        }
        return null;
      });
      return changed ? { ...draw, owners, grabs, duels, shown, round: draw.round + 1 } : draw;
    }

    case 'deal': {
      if (action.at < draw.opensAt) return draw;
      const free = [...new Set(action.cards)].filter(
        (card) =>
          card >= 0 && card < draw.numbers.length && !isFaceUp(draw, card) && !draw.grabs[card]
      );
      const waiting = draw.players.filter((p) => canGrab(draw, p));
      if (waiting.length === 0 || free.length === 0) return draw;
      const owners = [...draw.owners];
      waiting.forEach((player, i) => {
        if (i < free.length) owners[free[i]] = player;
      });
      return { ...draw, owners, round: draw.round + 1 };
    }

    case 'timeUp': {
      const duel = draw.duels.find((d) => d.card === action.card);
      if (!duel || action.at < duel.startedAt + THROW_LIMIT_MS) return draw;
      if (duel.players.every((p) => p in duel.throws)) return draw;
      const throwers = duel.players.filter((p) => p in duel.throws);
      const players =
        throwers.length > 0
          ? throwers
          : [duel.players[Math.floor(action.roll * duel.players.length)]];
      return settleDuel(draw, { ...duel, players }, action.at);
    }

    case 'throw': {
      const duel = duelOf(draw, action.player);
      if (!duel || action.player in duel.throws || !THROWS.includes(action.throw)) return draw;
      const throws = { ...duel.throws, [action.player]: action.throw };
      if (!duel.players.every((p) => p in throws)) {
        return { ...draw, duels: draw.duels.map((d) => (d === duel ? { ...d, throws } : d)) };
      }
      return settleDuel(draw, { ...duel, throws }, action.at);
    }
  }
}

/** Everyone in a duel has thrown: the losing throw goes out when exactly two kinds were
    thrown, and everyone throws again when one or all three were. The last cat standing
    gets the card; the others are free to grab another. */
function settleDuel(draw: Draw, duel: Duel, at: number): Draw {
  const thrown = new Set(Object.values(duel.throws));
  let players = duel.players;
  if (thrown.size === 2) {
    const [a, b] = [...thrown] as Throw[];
    const winner = BEATS[a] === b ? a : b;
    players = players.filter((p) => duel.throws[p] === winner);
  }
  const owners = [...draw.owners];
  const rest = draw.duels.filter((d) => d.card !== duel.card);
  if (players.length === 1) owners[duel.card] = players[0];
  return {
    ...draw,
    owners,
    duels:
      players.length === 1
        ? rest
        : [...rest, { card: duel.card, players, throws: {}, startedAt: at }],
    round: draw.round + 1,
    shown: { ...draw.shown, ...duel.throws },
  };
}
