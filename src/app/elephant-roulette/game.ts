// White elephant rules as a pure reducer: every move is an `Action` applied to a
// `GameState`, with no timers, randomness or UI. Bots and the page only call
// `legalActions` and `applyAction`, so a server can run the same code once real
// players join.

import type { CatLook } from './cats';
import {
  type Bring,
  type GiftItem,
  DEFAULT_RIBBONS,
  GIFTS,
  WRAP_COLORS,
  WRAP_SHAPES,
} from './gifts';

/** A gift is frozen (can't be stolen again) after this many steals. */
export const MAX_STEALS = 3;

export type PlayerId = number;
export type GiftId = number;

export type Player = {
  id: PlayerId;
  name: string;
  look: CatLook;
  isBot: boolean;
};

export type Gift = {
  id: GiftId;
  /** What's inside. */
  item: GiftItem;
  /** Index into `WRAPS` in sprites.tsx. */
  wrap: number;
  /** Index into `RIBBONS` in sprites.tsx. */
  ribbon: number;
  /** Index into `SHAPES` in sprites.ts: the box's shape and size. */
  shape: number;
  broughtBy: PlayerId;
  opened: boolean;
  holder: PlayerId | null;
  steals: number;
};

export type GameEvent =
  | { kind: 'open'; player: PlayerId; gift: GiftId }
  | { kind: 'steal'; player: PlayerId; from: PlayerId; gift: GiftId }
  | { kind: 'swap'; player: PlayerId; from: PlayerId; gift: GiftId; given: GiftId }
  | { kind: 'keep'; player: PlayerId }
  | { kind: 'trade'; player: PlayerId; with: PlayerId; gift: GiftId; given: GiftId }
  | { kind: 'offer'; player: PlayerId; to: PlayerId; gives: GiftId; gets: GiftId }
  | { kind: 'decline'; player: PlayerId; from: PlayerId }
  | { kind: 'doneTrading'; player: PlayerId }
  | { kind: 'rejoinTrading'; player: PlayerId }
  /** A player left the game; what they held went back to the middle. */
  | { kind: 'leave'; player: PlayerId }
  /** A player took an opened gift from the middle on their turn. */
  | { kind: 'take'; player: PlayerId; gift: GiftId }
  /** In the trade phase, a player swapped their gift for one in the middle. */
  | { kind: 'swapMiddle'; player: PlayerId; gift: GiftId; given: GiftId };

/** `trade` comes after the final swap when the game's settings have trading on. */
export type Phase = 'main' | 'final' | 'trade' | 'done';

/** Choices the host makes for the whole game. */
export type GameSettings = {
  /** Whether the game ends with a trade phase, where cats swap only if both want to. */
  trading: boolean;
};

export const DEFAULT_SETTINGS: GameSettings = { trading: true };

/** One player's offer of their gift for another's. */
export type Offer = {
  id: number;
  from: PlayerId;
  to: PlayerId;
  /** The gift `from` gives, and the gift `to` gives back. */
  gives: GiftId;
  gets: GiftId;
};

export type GameState = {
  players: Player[];
  gifts: Gift[];
  /** Turn order, by player id. The first player gets the final swap. */
  order: PlayerId[];
  /** How many turns of `order` have finished. */
  turn: number;
  /** The player who just lost a gift and goes next, before the turn order moves on. */
  stolenFrom: PlayerId | null;
  /** The gift `stolenFrom` just lost, which they can't take straight back. */
  lostGift: GiftId | null;
  phase: Phase;
  log: GameEvent[];
  settings: GameSettings;
  /** In the trade phase: who's open to trade, and the offers waiting on an answer. */
  open: PlayerId[];
  offers: Offer[];
  /** Who's done trading: out of it unless they rejoin, and the phase ends once all are. */
  doneTrading: PlayerId[];
  /** Counts every change in the trade phase, so the page can tell when it's gone quiet. */
  tradeMoves: number;
  /** Deals turned down, as "gives-gets" gift ids, so the same one can't be sent again. */
  declined: string[];
  /** The id the next offer gets. */
  nextOffer: number;
  /** Players who left the game. The game goes on without them, and their gifts stay:
      in the pile if still wrapped, or opened in the middle (`holder` null). */
  left: PlayerId[];
};

/** What players do in the trade phase, any of them at any time. */
export type TradeAction =
  | { kind: 'setOpen'; player: PlayerId; open: boolean }
  | { kind: 'offer'; player: PlayerId; to: PlayerId }
  | { kind: 'answer'; player: PlayerId; offer: number; accept: boolean }
  | { kind: 'withdraw'; player: PlayerId; offer: number }
  /** A player is happy with their gift and done trading. */
  | { kind: 'done'; player: PlayerId }
  /** A player who was done jumps back in, while others are still trading. */
  | { kind: 'rejoin'; player: PlayerId }
  /** Ends the phase for everyone: when it's gone quiet, or (later) the host's call. */
  | { kind: 'endTrading' }
  /** A player swaps their gift for an opened one in the middle, no answer needed. */
  | { kind: 'swapMiddle'; player: PlayerId; gift: GiftId };

export type Action =
  { kind: 'open'; gift: GiftId } | { kind: 'steal'; gift: GiftId } | { kind: 'keep' };

/** Starts a game. `brings` is what some players bring and how it's wrapped; the rest
    bring a dummy gift in a box of their own. `order` is the turn order, if it's been
    drawn; otherwise it's shuffled. */
export function newGame(
  players: Player[],
  random: () => number = Math.random,
  brings: Partial<Record<PlayerId, Bring>> = {},
  order?: PlayerId[],
  settings: GameSettings = DEFAULT_SETTINGS
): GameState {
  const brought = Object.values(brings) as Bring[];
  const dummies = shuffle(
    GIFTS.filter((g) => !brought.some((b) => b.item.name === g.name)),
    random
  );
  // Nobody else gets your wrapping paper while there's another to go round
  const wraps = shuffle(
    Array.from({ length: WRAP_COLORS }, (_, i) => i).filter(
      (i) => !brought.some((b) => b.wrap === i)
    ),
    random
  );
  const dummyBring = (): Bring => {
    const wrap = wraps.pop() ?? Math.floor(random() * WRAP_COLORS);
    return {
      item: dummies.pop()!,
      wrap,
      ribbon: DEFAULT_RIBBONS[wrap],
      shape: Math.floor(random() * WRAP_SHAPES),
    };
  };
  const gifts: Gift[] = players.map((p, i) => {
    const bring = brings[p.id] ?? dummyBring();
    return {
      id: i,
      ...bring,
      broughtBy: p.id,
      opened: false,
      holder: null,
      steals: 0,
    };
  });
  return {
    players,
    // The center pile is shuffled so where a gift sits doesn't give away who brought it
    gifts: shuffle(gifts, random),
    order:
      order ??
      shuffle(
        players.map((p) => p.id),
        random
      ),
    turn: 0,
    stolenFrom: null,
    lostGift: null,
    phase: 'main',
    log: [],
    settings,
    open: [],
    offers: [],
    doneTrading: [],
    tradeMoves: 0,
    declined: [],
    nextOffer: 0,
    left: [],
  };
}

/** The players still in the game. */
export function presentPlayers(state: GameState): Player[] {
  return state.players.filter((p) => !state.left.includes(p.id));
}

/** Opened gifts nobody holds: a leaver's, or left over once everyone has one. */
export function middleGifts(state: GameState): Gift[] {
  return state.gifts.filter((g) => g.opened && g.holder === null);
}

/** Once every player still in has had their turn: the first player's final swap, with
    any gift left wrapped (the leavers') opened in the middle. With nobody left, the end. */
function afterTurns(state: GameState): GameState {
  if (state.order.length === 0) return { ...state, phase: 'done' };
  // Someone who was just stolen from still gets their turn, even if the order's run out
  // (the stealer left)
  if (state.turn < state.order.length || state.stolenFrom !== null) return state;
  const gifts = state.gifts.map((g) => (g.opened ? g : { ...g, opened: true }));
  return { ...state, gifts, phase: 'final' };
}

/** A player leaves. The game goes on: their turn passes to the next player, and their
    gift stays, wrapped in the pile or opened in the middle, for others to take. */
export function leave(state: GameState, player: PlayerId): GameState {
  if (
    state.phase === 'done' ||
    state.left.includes(player) ||
    !state.players.some((p) => p.id === player)
  )
    return state;
  const gifts = state.gifts.map((g) => (g.holder === player ? { ...g, holder: null } : g));
  const base = {
    ...state,
    gifts,
    left: [...state.left, player],
    log: [...state.log, { kind: 'leave', player } as GameEvent],
  };

  if (state.phase === 'trade') {
    const doneTrading = state.doneTrading.filter((p) => p !== player);
    const offers = state.offers.filter((o) => o.from !== player && o.to !== player);
    const everyone = presentPlayers(base).every((p) => doneTrading.includes(p.id));
    return {
      ...base,
      open: state.open.filter((p) => p !== player),
      offers: everyone ? [] : offers,
      doneTrading,
      phase: everyone ? 'done' : 'trade',
      tradeMoves: state.tradeMoves + 1,
    };
  }

  // Out of the turn order. Turns already taken stay counted, and a turn that was theirs
  // passes to whoever's next
  const at = state.order.indexOf(player);
  const order = state.order.filter((p) => p !== player);
  if (state.phase === 'final') {
    // The final swap was theirs: it's over
    if (at === 0) return { ...base, order, phase: afterFinal(state) };
    return { ...base, order };
  }
  // `turn` counts the places in the order that are done. A player whose place is done
  // takes one with them. So does a player who stole and left before the one they stole
  // from moved: that cat's move finishes the place, which is now the next player's.
  // And a player who leaves while it's their turn after a steal doesn't hand the turn
  // back to whoever stole from them: that place is done, and the order moves on. If the
  // place was their own, dropping it from the order already moves on, so the next cat
  // isn't skipped (they'd end up with no gift)
  const stolenFromThem = state.stolenFrom === player;
  let turn = state.turn;
  if (at >= 0 && at < state.turn) turn -= 1;
  else if (at === state.turn && state.stolenFrom !== null && !stolenFromThem) turn -= 1;
  if (stolenFromThem && at !== state.turn) turn += 1;
  return afterTurns({
    ...base,
    order,
    turn,
    stolenFrom: stolenFromThem ? null : state.stolenFrom,
    lostGift: stolenFromThem ? null : state.lostGift,
  });
}

/** Whose move it is, or null once the game is over. */
export function currentPlayer(state: GameState): PlayerId | null {
  if (state.phase === 'done' || state.phase === 'trade') return null;
  if (state.phase === 'final') return state.order[0];
  return state.stolenFrom ?? state.order[state.turn];
}

export function giftOf(state: GameState, player: PlayerId): Gift | undefined {
  return state.gifts.find((g) => g.holder === player);
}

export function isFrozen(gift: Gift): boolean {
  return gift.steals >= MAX_STEALS;
}

/** Every move the current player can make. */
export function legalActions(state: GameState): Action[] {
  const player = currentPlayer(state);
  if (player === null) return [];

  // Gifts someone else holds that can still change hands
  const takeable = state.gifts.filter(
    (g) =>
      g.opened &&
      g.holder !== null &&
      g.holder !== player &&
      !isFrozen(g) &&
      g.id !== state.lostGift
  );

  if (state.phase === 'final') {
    return [{ kind: 'keep' }, ...takeable.map((g) => ({ kind: 'steal', gift: g.id }) as const)];
  }

  // Opened gifts in the middle (a leaver's) can be taken like a steal, from nobody
  const middle = middleGifts(state);

  // A player can't open the gift they brought, unless it's the only one left
  const wrapped = state.gifts.filter((g) => !g.opened);
  const others = wrapped.filter((g) => g.broughtBy !== player);
  const openable = others.length > 0 ? others : wrapped;

  return [
    ...openable.map((g) => ({ kind: 'open', gift: g.id }) as const),
    ...[...takeable, ...middle].map((g) => ({ kind: 'steal', gift: g.id }) as const),
  ];
}

export function isLegal(state: GameState, action: Action): boolean {
  return legalActions(state).some(
    (a) =>
      a.kind === action.kind &&
      (a.kind === 'keep' || (action.kind !== 'keep' && a.gift === action.gift))
  );
}

/** Applies a move. Illegal moves leave the state as it is. */
export function applyAction(state: GameState, action: Action): GameState {
  if (!isLegal(state, action)) return state;
  const player = currentPlayer(state)!;
  const gifts = state.gifts.map((g) => ({ ...g }));
  const gift = action.kind === 'keep' ? undefined : gifts.find((g) => g.id === action.gift)!;

  if (state.phase === 'final') {
    if (action.kind === 'keep' || !gift) {
      return { ...state, phase: afterFinal(state), log: [...state.log, { kind: 'keep', player }] };
    }
    // The final swap trades gifts outright and ends the game
    const own = gifts.find((g) => g.holder === player)!;
    const from = gift.holder!;
    own.holder = from;
    gift.holder = player;
    gift.steals += 1;
    return {
      ...state,
      gifts,
      phase: afterFinal(state),
      log: [...state.log, { kind: 'swap', player, from, gift: gift.id, given: own.id }],
    };
  }

  // Opening a gift, or taking one from the middle, ends the turn. Once everyone holds a
  // gift, the first player gets one last chance to swap
  if ((action.kind === 'open' || gift!.holder === null) && gift) {
    const taking = gift.opened;
    gift.opened = true;
    gift.holder = player;
    return afterTurns({
      ...state,
      gifts,
      turn: state.turn + 1,
      stolenFrom: null,
      lostGift: null,
      log: [
        ...state.log,
        taking ? { kind: 'take', player, gift: gift.id } : { kind: 'open', player, gift: gift.id },
      ],
    });
  }

  // Steal: the player who lost the gift goes next
  const from = gift!.holder!;
  gift!.holder = player;
  gift!.steals += 1;
  return {
    ...state,
    gifts,
    stolenFrom: from,
    lostGift: gift!.id,
    log: [...state.log, { kind: 'steal', player, from, gift: gift!.id }],
  };
}

/** After the final swap: trading, if the host has it on, or the end. */
function afterFinal(state: GameState): Phase {
  return state.settings.trading ? 'trade' : 'done';
}

/** Whether a player can send an offer to another: both hold a gift, the other is open
    to trade, there isn't already an offer between them, and the other hasn't turned
    down this same swap. */
export function canOffer(state: GameState, player: PlayerId, to: PlayerId): boolean {
  const gives = giftOf(state, player);
  const gets = giftOf(state, to);
  return (
    state.phase === 'trade' &&
    player !== to &&
    !state.doneTrading.includes(player) &&
    !state.doneTrading.includes(to) &&
    state.open.includes(to) &&
    !!gives &&
    !!gets &&
    !state.declined.includes(`${gives.id}-${gets.id}`) &&
    !state.offers.some(
      (o) => (o.from === player && o.to === to) || (o.from === to && o.to === player)
    )
  );
}

/** Applies a trade-phase action. Anything that doesn't fit leaves the state as it is. */
export function applyTrade(state: GameState, action: TradeAction): GameState {
  if (state.phase !== 'trade') return state;
  const next = trade(state, action);
  return next === state ? state : { ...next, tradeMoves: state.tradeMoves + 1 };
}

function trade(state: GameState, action: TradeAction): GameState {
  switch (action.kind) {
    case 'endTrading':
      return { ...state, phase: 'done', open: [], offers: [] };

    case 'done': {
      if (state.doneTrading.includes(action.player)) return state;
      const doneTrading = [...state.doneTrading, action.player];
      // They're out: closed to offers, and every offer to or from them is off
      const open = state.open.filter((p) => p !== action.player);
      const offers = state.offers.filter((o) => o.from !== action.player && o.to !== action.player);
      const everyone = presentPlayers(state).every((p) => doneTrading.includes(p.id));
      return {
        ...state,
        doneTrading,
        open,
        offers: everyone ? [] : offers,
        phase: everyone ? 'done' : 'trade',
        log: [...state.log, { kind: 'doneTrading', player: action.player }],
      };
    }

    case 'rejoin': {
      if (!state.doneTrading.includes(action.player)) return state;
      return {
        ...state,
        doneTrading: state.doneTrading.filter((p) => p !== action.player),
        log: [...state.log, { kind: 'rejoinTrading', player: action.player }],
      };
    }

    case 'swapMiddle': {
      const own = giftOf(state, action.player);
      const wanted = middleGifts(state).find((g) => g.id === action.gift);
      if (!own || !wanted || state.doneTrading.includes(action.player)) return state;
      const gifts = state.gifts.map((g) =>
        g.id === own.id
          ? { ...g, holder: null }
          : g.id === wanted.id
            ? { ...g, holder: action.player }
            : g
      );
      return {
        ...state,
        gifts,
        // Offers for the gift that went to the middle are out of date
        offers: state.offers.filter((o) => o.gives !== own.id && o.gets !== own.id),
        log: [
          ...state.log,
          { kind: 'swapMiddle', player: action.player, gift: wanted.id, given: own.id },
        ],
      };
    }

    case 'setOpen': {
      if (state.doneTrading.includes(action.player)) return state;
      const open = state.open.filter((p) => p !== action.player);
      if (action.open) open.push(action.player);
      // Closing up turns down what's waiting on you
      const offers = action.open
        ? state.offers
        : state.offers.filter((o) => o.to !== action.player);
      return { ...state, open, offers };
    }

    case 'offer': {
      if (!canOffer(state, action.player, action.to)) return state;
      const offer: Offer = {
        id: state.nextOffer,
        from: action.player,
        to: action.to,
        gives: giftOf(state, action.player)!.id,
        gets: giftOf(state, action.to)!.id,
      };
      return {
        ...state,
        offers: [...state.offers, offer],
        nextOffer: state.nextOffer + 1,
        log: [
          ...state.log,
          { kind: 'offer', player: offer.from, to: offer.to, gives: offer.gives, gets: offer.gets },
        ],
      };
    }

    case 'withdraw': {
      const offers = state.offers.filter(
        (o) => !(o.id === action.offer && o.from === action.player)
      );
      return offers.length === state.offers.length ? state : { ...state, offers };
    }

    case 'answer': {
      const offer = state.offers.find((o) => o.id === action.offer && o.to === action.player);
      if (!offer) return state;
      const rest = state.offers.filter((o) => o !== offer);
      if (!action.accept) {
        return {
          ...state,
          offers: rest,
          declined: [...state.declined, `${offer.gives}-${offer.gets}`],
          log: [...state.log, { kind: 'decline', player: offer.to, from: offer.from }],
        };
      }
      const gifts = state.gifts.map((g) => ({ ...g }));
      gifts.find((g) => g.id === offer.gives)!.holder = offer.to;
      gifts.find((g) => g.id === offer.gets)!.holder = offer.from;
      // Offers for either gift are out of date now
      const offers = rest.filter(
        (o) => ![offer.gives, offer.gets].some((g) => g === o.gives || g === o.gets)
      );
      return {
        ...state,
        gifts,
        offers,
        log: [
          ...state.log,
          {
            kind: 'trade',
            player: offer.to,
            with: offer.from,
            gift: offer.gives,
            given: offer.gets,
          },
        ],
      };
    }
  }
}

function shuffle<T>(list: T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
