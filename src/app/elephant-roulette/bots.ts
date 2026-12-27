// How the computer cats play. Each bot has its own taste (a small random nudge on each
// gift's appeal), and only knows what's inside gifts that have been opened.

import { GIFTS } from './gifts';
import {
  type Action,
  type GameState,
  type PlayerId,
  type TradeAction,
  canOffer,
  currentPlayer,
  giftOf,
  legalActions,
  middleGifts,
} from './game';

/** Taste per bot per dummy gift (by name): added to the gift's appeal. */
export type Tastes = Record<PlayerId, Record<string, number>>;

export function makeTastes(bots: PlayerId[], random: () => number = Math.random): Tastes {
  return Object.fromEntries(
    bots.map((id) => [
      id,
      Object.fromEntries(GIFTS.map((g) => [g.name, Math.round(random() * 4 - 2)])),
    ])
  );
}

/** What a still-wrapped gift is worth on average. */
const WRAPPED_VALUE = GIFTS.reduce((sum, g) => sum + g.appeal, 0) / GIFTS.length;

/** What a gift is worth to a bot: its appeal plus the bot's own taste. */
function worth(state: GameState, tastes: Tastes, bot: PlayerId, giftId: number) {
  const gift = state.gifts.find((g) => g.id === giftId)!;
  return gift.item.appeal + (tastes[bot]?.[gift.item.name] ?? 0);
}

/** One bot's next move in the trade phase, or null if it's happy as it is. Bots answer
    offers first, open up when they'd like something better, and offer a swap to any
    open cat holding a gift they want more than their own. */
export function chooseBotTrade(
  state: GameState,
  tastes: Tastes,
  bot: PlayerId,
  random: () => number = Math.random
): TradeAction | null {
  const own = giftOf(state, bot);
  if (state.phase !== 'trade' || !own || state.doneTrading.includes(bot)) return null;
  const mine = worth(state, tastes, bot, own.id);

  // A swap is worth it for a better gift, or a slightly worse one now and then, to be nice
  const incoming = state.offers.find((o) => o.to === bot);
  if (incoming) {
    const accept = worth(state, tastes, bot, incoming.gives) > mine - (random() < 0.2 ? 1 : 0);
    return { kind: 'answer', player: bot, offer: incoming.id, accept };
  }

  // A better gift in the middle is there for the taking
  const better = middleGifts(state).find((g) => worth(state, tastes, bot, g.id) > mine);
  if (better && random() < 0.5) return { kind: 'swapMiddle', player: bot, gift: better.id };

  const wanted = state.gifts
    .filter((g) => g.holder !== null && g.holder !== bot)
    .filter((g) => worth(state, tastes, bot, g.id) > mine);
  const isOpen = state.open.includes(bot);
  if (!isOpen && (wanted.length > 0 || random() < 0.3)) {
    return { kind: 'setOpen', player: bot, open: true };
  }

  const targets = wanted.filter((g) => canOffer(state, bot, g.holder!));
  if (targets.length > 0 && random() < 0.6) {
    const best = targets.reduce((a, b) =>
      worth(state, tastes, bot, b.id) > worth(state, tastes, bot, a.id) ? b : a
    );
    return { kind: 'offer', player: bot, to: best.holder! };
  }
  // Nothing to do: now and then a bot settles for what it has, unless it's still
  // waiting on an answer to its own offer
  const waiting = state.offers.some((o) => o.from === bot);
  if (!waiting && random() < 0.4) return { kind: 'done', player: bot };
  return null;
}

export function chooseBotAction(
  state: GameState,
  tastes: Tastes,
  random: () => number = Math.random
): Action {
  const player = currentPlayer(state)!;
  const actions = legalActions(state);
  const value = (giftId: number) => {
    const gift = state.gifts.find((g) => g.id === giftId)!;
    return gift.item.appeal + (tastes[player]?.[gift.item.name] ?? 0);
  };

  const steals = actions.filter((a) => a.kind === 'steal');
  const best = steals.reduce<Action | null>(
    (top, a) => (top === null || value(a.gift) > value((top as { gift: number }).gift) ? a : top),
    null
  );
  const bestValue = best && best.kind === 'steal' ? value(best.gift) : -Infinity;

  if (state.phase === 'final') {
    const own = giftOf(state, player)!;
    return bestValue > value(own.id) ? best! : { kind: 'keep' };
  }

  // Steal when an opened gift beats a gamble on a wrapped one, with a little nerve
  if (bestValue > WRAPPED_VALUE + 1 + random() * 1.5) return best!;
  const opens = actions.filter((a) => a.kind === 'open');
  return opens[Math.floor(random() * opens.length)];
}
