/**
 * Elephant Roulette simulation
 *
 * Plays 2,000 bot-only games of 4 to 10 cats, some of whom leave partway, through the
 * pure rules (draw.ts, game.ts, bots.ts) and throws if anything breaks: a draw that stalls or ends without a valid turn order, an
 * illegal bot move, a game that loops, or a game that ends with gifts missing or
 * shared. Run it after changing the rules.
 *
 * Usage:
 *   npm run sim:elephant-roulette
 */

import {
  THROWS,
  applyDraw,
  canGrab,
  drawnOrder,
  mustThrow,
  newDraw,
  pickableCards,
} from '../src/app/elephant-roulette/draw';
import {
  applyAction,
  applyTrade,
  currentPlayer,
  giftOf,
  leave,
  newGame,
  presentPlayers,
  type Player,
} from '../src/app/elephant-roulette/game';
import { chooseBotAction, chooseBotTrade, makeTastes } from '../src/app/elephant-roulette/bots';

const GAMES = 2000;
/** Tables run from 4 to 10 cats. */
const MIN_CATS = 4;
const MAX_CATS = 10;
/** The chance, each move, that a cat leaves mid-game. */
const LEAVE_CHANCE = 0.01;
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

let longestDrawMs = 0;
let longestGame = 0;
let steals = 0;
let trades = 0;
let timeUps = 0;
let deals = 0;
let leaves = 0;

for (let n = 0; n < GAMES; n++) {
  const players: Player[] = Array.from(
    { length: MIN_CATS + Math.floor(Math.random() * (MAX_CATS - MIN_CATS + 1)) },
    (_, id) => ({
      id,
      name: `Cat ${id}`,
      look: { coat: 0, markings: 0, eyes: 0, accessory: 0, fur: 0 },
      isBot: true,
    })
  );
  const ids = players.map((p) => p.id);
  // The draw, on a clock: each cat acts at its own random moments. Now and then cat 0
  // never throws (an idle player), so rock paper scissors has to time out
  const opensAt = 3000;
  let draw = newDraw(ids, Math.random, opensAt);
  const idle = Math.random() < 0.3;
  const due: Partial<Record<number, number>> = {};
  let now = 0;
  while (!drawnOrder(draw)) {
    now += 50;
    if (now > 120_000) throw new Error('The draw stalled');
    draw = applyDraw(draw, { kind: 'settle', at: now });
    for (const duel of draw.duels) {
      const before = draw;
      draw = applyDraw(draw, { kind: 'timeUp', card: duel.card, roll: Math.random(), at: now });
      if (draw !== before) timeUps++;
    }
    if (Math.random() < 0.002) {
      const before = draw;
      const cards = [...Array(ids.length).keys()].sort(() => Math.random() - 0.5);
      draw = applyDraw(draw, { kind: 'deal', at: now, cards });
      if (draw !== before) deals++;
    }
    for (const p of ids) {
      if (!canGrab(draw, p) && !mustThrow(draw, p)) {
        delete due[p];
        continue;
      }
      due[p] ??= now + 200 + Math.random() * 1500;
      if (due[p]! > now) continue;
      delete due[p];
      const cards = pickableCards(draw, p, now);
      if (cards.length > 0)
        draw = applyDraw(draw, { kind: 'pick', player: p, card: pick(cards), at: now });
      else if (mustThrow(draw, p) && !(p === 0 && idle))
        draw = applyDraw(draw, { kind: 'throw', player: p, throw: pick(THROWS), at: now });
    }
  }
  const order = drawnOrder(draw)!;
  if (new Set(order).size !== ids.length) throw new Error('The draw gave a bad turn order');
  if (draw.grabs.some(Boolean) || draw.duels.length > 0)
    throw new Error('The draw left grabs or duels');
  longestDrawMs = Math.max(longestDrawMs, now);

  // The game, with cat 0 bringing a gift of its own
  let state = newGame(
    players,
    Math.random,
    {
      0: {
        item: { name: 'Brought Gift', appeal: 8, sprite: 'duck', link: '' },
        wrap: 3,
        ribbon: 1,
        shape: 2,
      },
    },
    order
  );
  // Every cat has its own wrapping while there are enough to go round
  if (ids.length <= 7 && new Set(state.gifts.map((g) => g.wrap)).size !== ids.length)
    throw new Error('Wraps repeat');
  const tastes = makeTastes(ids);
  let moves = 0;
  // Now and then a cat leaves: anyone still in, the one whose turn it is included
  const maybeLeave = () => {
    const still = presentPlayers(state);
    if (still.length > 1 && Math.random() < LEAVE_CHANCE) {
      state = leave(state, pick(still).id);
      leaves++;
    }
  };
  while (state.phase === 'main' || state.phase === 'final') {
    maybeLeave();
    if (currentPlayer(state) === null) break;
    const action = chooseBotAction(state, tastes);
    const next = applyAction(state, action);
    if (next === state) throw new Error(`Illegal bot move: ${JSON.stringify(action)}`);
    state = next;
    if (++moves > 200) throw new Error('The game looped');
  }
  if (presentPlayers(state).some((p) => !giftOf(state, p.id)))
    throw new Error('The turns ended with a cat still in holding no gift');
  longestGame = Math.max(longestGame, moves);
  steals += state.log.filter((e) => e.kind === 'steal').length;

  // Trading, until every bot is done (or it's called off), with the odd rejoin
  let tradeMoves = 0;
  while (state.phase === 'trade') {
    if (++tradeMoves > 2000) throw new Error('Trading never ended');
    maybeLeave();
    if (state.phase !== 'trade') break;
    const bot = pick(presentPlayers(state)).id;
    if (state.doneTrading.includes(bot) && Math.random() < 0.02) {
      state = applyTrade(state, { kind: 'rejoin', player: bot });
      continue;
    }
    const move = chooseBotTrade(state, tastes, bot);
    if (move) state = applyTrade(state, move);
  }
  trades += state.log.filter((e) => e.kind === 'trade').length;
  // Each cat still in holds one gift, and only the leavers' gifts are left in the middle
  const still = presentPlayers(state).map((p) => p.id);
  const held = state.gifts.filter((g) => g.holder !== null);
  if (
    new Set(held.map((g) => g.holder)).size !== held.length ||
    held.length !== still.length ||
    held.some((g) => !still.includes(g.holder!)) ||
    state.gifts.length - held.length !== state.left.length
  )
    throw new Error('A game ended with gifts missing or shared');
  if (state.gifts.some((g) => !g.opened)) throw new Error('A game ended with a gift unopened');
}

console.log({
  games: GAMES,
  longestDrawSeconds: longestDrawMs / 1000,
  longestGameMoves: longestGame,
  stealsPerGame: steals / GAMES,
  tradesPerGame: trades / GAMES,
  timeUps,
  deals,
  leaves,
});
