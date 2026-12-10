'use client';

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { chooseBotAction, chooseBotTrade, makeTastes, type Tastes } from './bots';
import {
  type Action,
  type GameEvent,
  type GameState,
  type Gift,
  type GiftId,
  type Offer,
  type Player,
  type PlayerId,
  type TradeAction,
  MAX_STEALS,
  applyAction,
  applyTrade,
  canOffer,
  currentPlayer,
  giftOf,
  isFrozen,
  legalActions,
  newGame,
  presentPlayers,
} from './game';
import {
  ACCESSORIES,
  COATS,
  DEFAULT_PROFILE,
  EYES,
  FURS,
  MARKINGS,
  NAME_MAX,
  type CatLook,
  type Profile,
  cleanName,
  parseProfile,
} from './cats';
import {
  type Bring,
  type GiftDraft,
  type GiftItem,
  type Icon,
  DEFAULT_DRAFT,
  GIFT_LINK_MAX,
  GIFT_NAME_MAX,
  bringFrom,
  iconsFor,
  cleanGiftName,
  cleanLink,
  giftNameOf,
  parseDraft,
} from './gifts';
import {
  type Draw,
  type DrawAction,
  type Throw,
  THROWS,
  THROW_LIMIT_MS,
  applyDraw,
  cardOf,
  drawnOrder,
  duelOf,
  mustThrow,
  newDraw,
  pickableCards,
  canGrab,
  grabOf,
  isFaceUp,
  leftToDeal,
  nextSettle,
} from './draw';
import { Cat, GiftItemSprite, RIBBONS, SHAPE_NAMES, WRAPS, WrappedGift } from './sprites';
import {
  type RoomSettings,
  type ThemeId,
  DEFAULT_ROOM,
  DEMO_LOBBIES,
  budget,
  tableSize,
  themeName,
} from './rooms';
import { HomeScreen, LobbyScreen, HowToPlay, InfoTip } from './Lobby';
import { addGame, parseHistory, pastGift, type PastGame } from './history';

/** How long a gift takes to travel to the cat who chose it. Matches `duration-travel`. */
const TRAVEL_MS = 1100;
/** How long a bot waits after the last move before making its own: the gift's trip, then a beat to think. */
const BOT_DELAY_MS = TRAVEL_MS + 1300;
/** How long a bot takes to grab a card, at least, and how much longer it might. */
const BOT_GRAB_MS = 400;
const BOT_GRAB_JITTER_MS = 1600;
/** How long a bot takes to throw at rock paper scissors, at least, and how much longer it might. */
const BOT_DRAW_MS = 1200;
const BOT_DRAW_JITTER_MS = 1000;
/** How long the drawn cards stay up before the game starts. */
const ORDER_SETTLE_MS = 2000;
/** How long the last cat gets to grab the last card before it's handed to them, and
    how long the draw can sit still before every cat left gets a card at random. */
const LAST_CARD_MS = 2000;
const DRAW_STALL_MS = 10_000;
/** How long the countdown before cards can be grabbed runs, in seconds. */
const DRAW_COUNTDOWN_S = 5;
/** After Start, how long each bot takes to pick its gift and get ready: at least the
    first, plus up to the second at random. Online, it's the other players. */
const BOT_READY_MS = 800;
const BOT_READY_JITTER_MS = 2500;
/** How long a cat can take over a turn before a countdown shows, and how long that
    countdown runs before a gift is picked for them. */
const TURN_GRACE_MS = 30_000;
const TURN_COUNTDOWN_MS = 30_000;
/** How long rock paper scissors waits on a throw before a countdown shows (it runs to
    `THROW_LIMIT_MS` in draw.ts). */
const THROW_GRACE_MS = 5000;
/** How long trading can go quiet before a countdown shows, and how long that countdown
    runs before trading ends. */
const TRADE_GRACE_MS = 10_000;
const TRADE_COUNTDOWN_MS = 15_000;
/** How long trading runs on once only one cat is still in it. */
const LAST_TRADER_MS = 10_000;
/** From this many seconds left, a countdown turns red and pulses. */
const URGENT_S = 10;
/** How often the countdowns tick. Under a second, so the shown seconds don't lag. */
const TICK_MS = 250;
/** How long an emote floats over a cat. Matches `duration-emote`. */
const EMOTE_MS = 1800;
/** How often a bot makes a move in the trade phase: answering, opening up or offering. */
const BOT_TRADE_MS = 1600;
/** A freshly picked gift is shown big in the middle: how long its cat has to tap it
    open before it opens itself, and how long the opened gift stays there before it
    goes to its cat. */
const UNWRAP_WAIT_MS = 2000;
const REVEAL_SHOW_MS = 1400;
/** How long the note that a gift is locked stays up. */
const NOTICE_MS = 3000;
/** Where the picked gift stands while it's shown: just below the middle, since it grows
    upward from its bottom. */
const REVEAL_Y = 60;
/** How long a nudged gift takes to scoot toward the middle and back. */
const NUDGE_MS = 700;
/** How far a nudged gift scoots, as a share of its own size. */
const NUDGE_DISTANCE = 45;
/** A travelling gift rises on an arc: this share of the distance at its highest, up to
    `TRAVEL_LIFT_MAX` of the stage. */
const TRAVEL_LIFT = 0.22;
const TRAVEL_LIFT_MAX = 0.1;
/** How many points along the arc the animation is drawn through. */
const TRAVEL_STEPS = 16;

/** Where things sit on the stage, as a percentage of its size. */
const SEAT_RADIUS = 41;
/** Roughly half a wrapped gift's height: from its middle to its bottom. */
const GIFT_HALF = 6;
/** How far from the middle a held gift sits: inside the circle of cats, just in from
    its cat, around the pile. */
const HELD_RADIUS = 27.5;
/** While trading: how far from the middle each (bigger, named) gift's center sits, and
    half its height with its name, from its center to its bottom. */
const TRADE_RADIUS = 24;
/** Big tables have less room between the gifts while trading, so there the gifts stay
    their size rather than growing by a quarter, and their names only show on hover or
    a tap (as on phones) rather than under them. */
const BIG_TABLE = 8;
const tradeScale = (count: number) => (count >= BIG_TABLE ? 1 : 1.25);
const namesUnder = (count: number) => count < BIG_TABLE;
const TRADE_GIFT_HALF = 9;
/** The rows of wrapped gifts in the middle, by how many gifts there are, and how far
    apart the gifts in a row sit. Measured with the held gifts around them. */
function pileRows(count: number): { y: number; count: number }[] {
  if (count <= 4) return [{ y: 54, count }];
  if (count <= 8)
    return [
      { y: 47, count: Math.ceil(count / 2) },
      { y: 60, count: Math.floor(count / 2) },
    ];
  return [
    { y: 44, count: 3 },
    { y: 55, count: count - 6 },
    { y: 66, count: 3 },
  ];
}
const PILE_SPACING = 11;
/** The fanned-out cards: how far apart they spread at most, how much the end cards tilt,
    and how far the ends dip, whatever the number of cards. */
const FAN_Y = 48;
const FAN_WIDTH = 36;
const FAN_SPACING = 6;
const FAN_END_TILT = 21;
const FAN_END_DIP = 4.5;
/** Where the countdown before the cards open stands: above the fan, clear of it. */
const DRAW_COUNT_Y = 29;
/** How far from the middle a cat's card sits once it's theirs: in front of the cat. */
const CARD_RADIUS = 28;

const YOU = 0;

/** One pixel of the pixel art, as a share of the stage, by how many cats sit around it:
    smaller for the big tables, so every gift still fits clear of the cats. */
function pixelRatio(count: number) {
  if (count <= 7) return 0.006;
  if (count === 8) return 0.0056;
  return 0.0052;
}

/** Where your cat and name, and the gift you're bringing, are kept between visits. */
const PROFILE_KEY = 'elephant-roulette-profile';
const GIFT_KEY = 'elephant-roulette-gift';
/** Your own choices from the menu's Settings, kept between visits. */
const PREFS_KEY = 'elephant-roulette-prefs';
const HISTORY_KEY = 'elephant-roulette-games';

/** The bots, in the order they take empty seats, each with their own look. */
const BOT_ROSTER: { name: string; look: CatLook }[] = [
  { name: 'Mochi', look: { coat: 1, markings: 1, eyes: 0, accessory: 0, fur: 0 } },
  { name: 'Biscuit', look: { coat: 2, markings: 0, eyes: 1, accessory: 1, fur: 1 } },
  { name: 'Pepper', look: { coat: 3, markings: 0, eyes: 3, accessory: 2, fur: 1 } },
  { name: 'Noodle', look: { coat: 4, markings: 1, eyes: 0, accessory: 0, fur: 0 } },
  { name: 'Waffles', look: { coat: 2, markings: 2, eyes: 2, accessory: 4, fur: 0 } },
  { name: 'Juniper', look: { coat: 6, markings: 1, eyes: 2, accessory: 3, fur: 0 } },
  { name: 'Tofu', look: { coat: 3, markings: 1, eyes: 1, accessory: 0, fur: 1 } },
  { name: 'Pumpkin', look: { coat: 0, markings: 0, eyes: 2, accessory: 3, fur: 0 } },
  { name: 'Clover', look: { coat: 7, markings: 2, eyes: 3, accessory: 2, fur: 1 } },
];

/** The cats at a table of `count`: you, then the bots already in the lobby, then the
    rest of the roster in the empty seats. */
function tablePlayers(count: number, profile: Profile, here: string[] = []): Player[] {
  const names = [
    ...here,
    ...BOT_ROSTER.map((b) => b.name).filter((name) => !here.includes(name)),
  ].slice(0, count - 1);
  return [
    { id: YOU, name: profile.name.trim() || 'You', look: profile.look, isBot: false },
    ...names.map((name, i) => ({
      id: i + 1,
      name,
      look: BOT_ROSTER.find((b) => b.name === name)!.look,
      isBot: true,
    })),
  ];
}

/** A value kept in localStorage between visits. The server renders the default (it
    can't see localStorage), then the browser switches to what's saved. If storage is
    off, changes still last until the page closes. */
function storedValue(key: string) {
  let inMemory: string | null = null;
  const listeners = new Set<() => void>();
  return {
    read(): string | null {
      if (inMemory !== null) return inMemory;
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    write(value: string) {
      inMemory = value;
      try {
        localStorage.setItem(key, value);
      } catch {
        // Private browsing or full storage: it only lasts until the page closes
      }
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const profileStore = storedValue(PROFILE_KEY);
const giftStore = storedValue(GIFT_KEY);
const prefsStore = storedValue(PREFS_KEY);
const historyStore = storedValue(HISTORY_KEY);
const noSnapshot = () => null;

/** Your own choices, as opposed to the host's settings for the game. */
type Prefs = { muteFeed: boolean };
const DEFAULT_PREFS: Prefs = { muteFeed: false };

function parsePrefs(data: unknown): Prefs | null {
  if (typeof data !== 'object' || data === null) return null;
  const { muteFeed } = data as Record<string, unknown>;
  return typeof muteFeed === 'boolean' ? { muteFeed } : null;
}

/** Whether this is a touch screen with no hover (a phone or tablet): there, a gift says
    what it is on a first tap, and a second tap picks it. */
const touchQuery = () => window.matchMedia('(hover: none)');
const subscribeTouch = (listener: () => void) => {
  const query = touchQuery();
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};
const readTouch = () => touchQuery().matches;
const noTouch = () => false;

/** Parses JSON from storage with a strict parser, falling back on anything off. */
function parseStored<T>(text: string | null, parse: (data: unknown) => T | null, fallback: T): T {
  try {
    return parse(JSON.parse(text ?? 'null')) ?? fallback;
  } catch {
    return fallback;
  }
}

const EMOTES = [
  { id: 'clap', glyph: '👏', label: 'Clap' },
  { id: 'laugh', glyph: '😹', label: 'Laugh' },
  { id: 'gasp', glyph: '🙀', label: 'Gasp' },
  { id: 'love', glyph: '😻', label: 'Love it' },
  { id: 'grumpy', glyph: '😾', label: 'Grumpy' },
] as const;

/** On the nudge button. Over the cat, the hand points at its gift (`nudgeGlyph`). */
const NUDGE_GLYPH = '👉';
/** Over a cat that makes a trade, or turns one down. */
const DEAL_GLYPH = '🤝';
const NO_GLYPH = '🙅';
/** On the tile of a cat that's done trading. */
const THUMBS_GLYPH = '👍';

const THROW_ART: Record<Throw, { glyph: string; label: string }> = {
  rock: { glyph: '✊', label: 'Rock' },
  paper: { glyph: '✋', label: 'Paper' },
  scissors: { glyph: '✌️', label: 'Scissors' },
};

type EmoteId = (typeof EMOTES)[number]['id'] | 'nudge' | 'deal' | 'no';
type Reaction = { key: number; player: PlayerId; emote: EmoteId; drift: number };

const OTHER_GLYPHS: Record<string, string> = { nudge: NUDGE_GLYPH, deal: DEAL_GLYPH, no: NO_GLYPH };
const glyphOf = (emote: EmoteId) =>
  OTHER_GLYPHS[emote] ?? EMOTES.find((e) => e.id === emote)!.glyph;

/** A hand pointing from a cat to the gift it holds, which sits toward the middle of the
    circle: whichever of the four is closest. */
function nudgeGlyph(seat: number, count: number) {
  const angle = seatAngle(seat, count);
  const dx = -Math.cos(angle);
  const dy = -Math.sin(angle);
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? '👉' : '👈';
  return dy > 0 ? '👇' : '👆';
}

/** A fixed shuffle for the table before the game starts, so the server and browser match. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Where you are: the home page, a lobby, setting up your cat and gift, drawing the
    turn order, or playing. */
type Stage = 'home' | 'lobby' | 'setup' | 'drawing' | 'playing';

/** The game you're in: its name, its host's settings, the bots already there, and who
    hosts (you, or one of those bots by name). */
type Room = { name: string; settings: RoomSettings; here: string[]; host: string | null };

type Game = {
  state: GameState;
  tastes: Tastes;
  stage: Stage;
  room: Room;
  /** The cards for the turn order, while they're being drawn. Null after Start until
      every cat is ready, while the table waits. */
  draw: Draw | null;
  /** After Start, the cats ready to play (you, once you've pressed it). */
  ready: PlayerId[];
  /** What you're bringing, once you've pressed Start. */
  bring: Bring | null;
};

const botIds = (players: Player[]) => players.filter((p) => p.isBot).map((p) => p.id);

/** A game that hasn't started: on the home page, in a lobby, or setting up. Its table
    is the room's, with the default cat in your seat until you start. */
function waitingGame(stage: Stage, room: Room): Game {
  const random = seeded(7);
  const players = tablePlayers(tableSize(room.settings, room.here), DEFAULT_PROFILE, room.here);
  return {
    state: newGame(players, random),
    tastes: makeTastes(botIds(players), random),
    stage,
    room,
    draw: null,
    ready: [],
    bring: null,
  };
}

const HOME: Game = waitingGame('home', {
  name: '',
  settings: DEFAULT_ROOM,
  here: [],
  host: null,
});

/** The table's gifts, made at Start so each can pop into the middle as its cat gets
    ready, and stay put when the game starts. */
function tableState(bring: Bring, players: Player[], room: Room): GameState {
  return newGame(players, Math.random, { [YOU]: bring }, undefined, {
    trading: room.settings.trading,
  });
}

/** The game, once the order is drawn: the table's gifts as they were, in that order. */
function playingGame(table: GameState, bring: Bring, order: PlayerId[], room: Room): Game {
  const players = table.players;
  return {
    state: { ...table, order },
    tastes: makeTastes(botIds(players)),
    stage: 'playing',
    room,
    draw: null,
    ready: [],
    bring,
  };
}

/** The angle from the middle of the circle to a seat, at a table of `count`. You sit at
    the bottom. */
function seatAngle(seat: number, count: number) {
  return Math.PI / 2 + (seat * 2 * Math.PI) / count;
}

function seatPoint(seat: number, count: number) {
  const angle = seatAngle(seat, count);
  return { x: 50 + Math.cos(angle) * SEAT_RADIUS, y: 50 + Math.sin(angle) * SEAT_RADIUS };
}

/** Where a gift sits: its bottom center, as a percentage of the stage. `trading` is
    whether the table has changed over to trading (once the final swap has landed). */
function giftPoint(state: GameState, gift: Gift, trading: boolean) {
  if (gift.holder !== null && trading) {
    // While trading the gifts are bigger and named, so they come in from the cats and
    // sit centered on their spot rather than standing on it
    const angle = seatAngle(gift.holder, state.players.length);
    const half = namesUnder(state.players.length) ? TRADE_GIFT_HALF : GIFT_HALF;
    return {
      x: 50 + Math.cos(angle) * TRADE_RADIUS,
      y: 50 + Math.sin(angle) * TRADE_RADIUS + half,
    };
  }
  if (gift.holder !== null) {
    // Each cat's gift sits just in front of it, inside the circle with the pile
    const angle = seatAngle(gift.holder, state.players.length);
    return {
      x: 50 + Math.cos(angle) * HELD_RADIUS,
      y: 50 + Math.sin(angle) * HELD_RADIUS + GIFT_HALF,
    };
  }
  // Wrapped gifts keep their own spot in the pile, and gifts in the middle (a leaver's)
  // go back to theirs
  let slot = state.gifts.indexOf(gift);
  for (const row of pileRows(state.gifts.length)) {
    if (slot < row.count) return { x: 50 + (slot - (row.count - 1) / 2) * PILE_SPACING, y: row.y };
    slot -= row.count;
  }
  return { x: 50, y: 50 };
}

/** Rounded, so the server and browser write the same style. */
const pct = (n: number) => `${n.toFixed(3)}%`;

const pickFrom = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

/** A countdown that starts after `graceMs` with nothing changing (a new `key` starts it
    over), runs for `countMs`, and calls `onZero` at the end. Gives the seconds left once
    it's showing, or null. Null `key` turns it off. */
function useCountdown(
  key: string | null,
  graceMs: number,
  countMs: number,
  onZero: () => void
): number | null {
  const [clock, setClock] = useState<{ key: string; left: number } | null>(null);
  useEffect(() => {
    if (key === null) return;
    const started = Date.now();
    const timer = setInterval(() => {
      const elapsed = Date.now() - started;
      if (elapsed < graceMs) return;
      const left = Math.max(0, Math.ceil((graceMs + countMs - elapsed) / 1000));
      setClock({ key, left });
      if (left > 0) return;
      clearInterval(timer);
      onZero();
    }, TICK_MS);
    return () => clearInterval(timer);
    // Started over only for a new key; onZero is read when it fires
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return clock?.key === key ? clock.left : null;
}

export default function ElephantRoulette() {
  const [game, setGame] = useState<Game>(HOME);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  /** How many times each gift has been nudged, so each nudge plays once. */
  const [nudges, setNudges] = useState<Record<GiftId, number>>({});

  const savedProfile = useSyncExternalStore(profileStore.subscribe, profileStore.read, noSnapshot);
  const profile = useMemo(
    () => parseStored(savedProfile, parseProfile, DEFAULT_PROFILE),
    [savedProfile]
  );
  const updateProfile = (next: Profile) => profileStore.write(JSON.stringify(next));
  // The cats at the table: once the game is on, as they were when it started; before
  // then, the room's table with you as you've set yourself up
  const room = game.room;
  const tableBeforeStart = useMemo(
    () => tablePlayers(tableSize(room.settings, room.here), profile, room.here),
    [room, profile]
  );
  const players = game.stage === 'playing' ? game.state.players : tableBeforeStart;
  const seats = players.length;
  const bots = botIds(players);

  const savedDraft = useSyncExternalStore(giftStore.subscribe, giftStore.read, noSnapshot);
  const draft = useMemo(() => parseStored(savedDraft, parseDraft, DEFAULT_DRAFT), [savedDraft]);
  const updateDraft = (next: GiftDraft) => giftStore.write(JSON.stringify(next));
  const bring = bringFrom(draft);

  const savedPrefs = useSyncExternalStore(prefsStore.subscribe, prefsStore.read, noSnapshot);
  const prefs = useMemo(() => parseStored(savedPrefs, parsePrefs, DEFAULT_PREFS), [savedPrefs]);
  const updatePrefs = (next: Prefs) => prefsStore.write(JSON.stringify(next));

  const savedHistory = useSyncExternalStore(historyStore.subscribe, historyStore.read, noSnapshot);
  const history = useMemo(() => parseStored(savedHistory, parseHistory, []), [savedHistory]);

  const touch = useSyncExternalStore(subscribeTouch, readTouch, noTouch);
  /** The menu in the corner, and which of its screens is showing. */
  const [menu, setMenu] = useState<'main' | 'settings' | 'exit' | null>(null);
  /** Whether How to Play is open. */
  const [help, setHelp] = useState(false);
  /** Whether the pop-up with every gift icon is open. */
  const [iconPicker, setIconPicker] = useState(false);
  /** Whether the game-over box has been put away for the history once, so it comes
      straight back rather than waiting for the prize again. */
  const [endBack, setEndBack] = useState(false);
  /** Changes the room (in the lobby, where the host sets it up). */
  const setRoom = (next: Room) => setGame((g) => waitingGame(g.stage, next));
  /** Whether the history is opened up big. */
  const [logOpen, setLogOpen] = useState(false);
  // Each screen of the menu starts on its first button, for keyboards
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (menu) menuRef.current?.querySelector<HTMLElement>('button, input')?.focus();
  }, [menu]);

  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const reactionKey = useRef(0);

  const { state, stage, draw } = game;
  const playing = stage === 'playing';
  const turn = playing ? currentPlayer(state) : null;
  const yourTurn = turn === YOU;
  const lastEvent = state.log[state.log.length - 1];

  // A freshly picked gift is shown big in the middle while the others blur: step 0 it's
  // wrapped (its cat can tap it open), 1 it's open, 2 it's gone to its cat. Derived
  // from the log, so each open gets its own reveal
  const revealIndex = playing && lastEvent?.kind === 'open' ? state.log.length : null;
  const [revealStep, setRevealStep] = useState({ index: -1, step: 0 });
  const step = revealIndex === null ? 2 : revealStep.index === revealIndex ? revealStep.step : 0;
  const revealing = revealIndex !== null && step < 2;
  const revealGift = revealing && lastEvent?.kind === 'open' ? lastEvent.gift : null;
  const revealer = revealing ? lastEvent!.player : null;
  const unwrap = (index: number, to: number) =>
    setRevealStep((r) => ({ index, step: r.index === index ? Math.max(r.step, to) : to }));

  // The gifts that just changed hands: both of them, in a swap or a trade
  const moved =
    lastEvent?.kind === 'swap' || lastEvent?.kind === 'trade' || lastEvent?.kind === 'swapMiddle'
      ? [lastEvent.gift, lastEvent.given]
      : lastEvent?.kind === 'open' || lastEvent?.kind === 'steal' || lastEvent?.kind === 'take'
        ? [lastEvent.gift]
        : [];
  // A picked gift only travels once its reveal is over
  const lastMoved = revealing ? [] : moved;
  // While a gift is still on its way to its cat, the next cat waits to light up. Keyed
  // by the event itself, so a new game's first move isn't taken for an old one
  const [landedEvent, setLandedEvent] = useState<GameEvent | null>(null);
  const travelling = playing && lastMoved.length > 0 ? lastEvent! : null;
  useEffect(() => {
    if (travelling === null) return;
    const timer = setTimeout(() => setLandedEvent(travelling), TRAVEL_MS);
    return () => clearTimeout(timer);
  }, [travelling]);
  const landing = travelling !== null && landedEvent !== travelling;
  // The final swap lands before the table changes over to trading
  const settling = landing && lastEvent?.kind === 'swap';
  const legal = yourTurn && !revealing && !landing ? legalActions(state) : [];
  const trading = playing && state.phase === 'trade' && !settling;
  const yourGift = playing ? giftOf(state, YOU) : undefined;
  const endRef = useRef<HTMLDivElement>(null);
  const over = playing && state.phase === 'done';
  // Once a game ends, it goes into your past games: what you brought and went home with
  const recorded = useRef<GameState | null>(null);
  useEffect(() => {
    if (!over || !yourGift || recorded.current === state) return;
    const brought = state.gifts.find((g) => g.broughtBy === YOU);
    if (!brought) return;
    recorded.current = state;
    const saved = parseStored(historyStore.read(), parseHistory, []);
    historyStore.write(
      JSON.stringify(
        addGame(saved, {
          at: Date.now(),
          room: room.name,
          brought: pastGift(brought.item),
          won: pastGift(yourGift.item),
        })
      )
    );
  }, [over, yourGift, state, room.name]);
  // Frozen gifts can't be stolen, but anything can be traded
  const canNudge = !!yourGift && state.phase !== 'done' && (trading || !isFrozen(yourGift));

  const order = draw ? drawnOrder(draw) : null;
  const orderKey = order?.join(',') ?? null;
  // Changes whenever a card is handed out or a round of throws settles
  const roundKey = draw?.round ?? null;

  const act = (action: Action) => setGame((g) => ({ ...g, state: applyAction(g.state, action) }));
  const trade = (action: TradeAction) =>
    setGame((g) => ({ ...g, state: applyTrade(g.state, action) }));
  const drawAct = (action: DrawAction) =>
    setGame((g) => (g.draw ? { ...g, draw: applyDraw(g.draw, action) } : g));

  const later = (fn: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      fn();
    }, ms);
    timers.current.add(timer);
  };

  // Emotes and nudges are kept apart from the game state: they're just for show
  const react = (player: PlayerId, emote: EmoteId) => {
    const key = reactionKey.current++;
    const drift = Math.round(Math.random() * 40 - 20);
    setReactions((list) => [...list.slice(-20), { key, player, emote, drift }]);
    later(() => setReactions((list) => list.filter((r) => r.key !== key)), EMOTE_MS);
  };

  const nudge = (player: PlayerId, gift: GiftId) => {
    react(player, 'nudge');
    setNudges((n) => ({ ...n, [gift]: (n[gift] ?? 0) + 1 }));
  };

  // Start takes you to the table, ready. The cards come out once every cat is ready
  const start = () => {
    if (!bring) return;
    setReactions([]);
    setGame((g) => ({
      ...g,
      stage: 'drawing',
      state: tableState(bring, tableBeforeStart, g.room),
      draw: null,
      ready: [YOU],
      bring,
    }));
  };

  /** Goes to another screen, putting away anything left over from a game. */
  const goTo = (stage: Stage, room: Room) => {
    setReactions([]);
    setNudges({});
    setMenu(null);
    setLogOpen(false);
    setHelp(false);
    setEndBack(false);
    setGame(waitingGame(stage, room));
  };
  // Another game in the same room, with your cat and gift as they were
  const playAgain = () => goTo('setup', game.room);
  const goHome = () => goTo('home', HOME.room);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  // Bots grab a card, or throw, each in their own time. A bot that needs to act gets one
  // timer, kept until it fires, so other cats' moves don't keep pushing it back
  const botTimers = useRef(new Map<PlayerId, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const pending = botTimers.current;
    if (stage !== 'drawing' || !draw) {
      pending.forEach(clearTimeout);
      pending.clear();
      return;
    }
    for (const id of draw.players.filter((p) => p !== YOU)) {
      if (pending.has(id)) continue;
      const grabbing = canGrab(draw, id);
      if (!grabbing && !mustThrow(draw, id)) continue;
      // Nobody grabs before the countdown ends
      const opening = grabbing ? Math.max(0, draw.opensAt - Date.now()) : 0;
      const wait =
        opening +
        (grabbing
          ? BOT_GRAB_MS + Math.random() * BOT_GRAB_JITTER_MS
          : BOT_DRAW_MS + Math.random() * BOT_DRAW_JITTER_MS);
      const roll = Math.random();
      const thrown = pickFrom(THROWS);
      const timer = setTimeout(() => {
        pending.delete(id);
        const at = Date.now();
        // Which card is decided when the bot reaches, from the cards still free then
        setGame((g) => {
          if (!g.draw) return g;
          if (!grabbing)
            return {
              ...g,
              draw: applyDraw(g.draw, { kind: 'throw', player: id, throw: thrown, at: Date.now() }),
            };
          const cards = pickableCards(g.draw, id, at);
          if (cards.length === 0) return g;
          const card = cards[Math.floor(roll * cards.length)];
          return { ...g, draw: applyDraw(g.draw, { kind: 'pick', player: id, card, at }) };
        });
      }, wait);
      pending.set(id, timer);
    }
  }, [stage, draw]);

  useEffect(() => {
    const pending = botTimers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  // After Start, each bot gets ready in its own time, with a thumbs up. Once every cat
  // is, the cards come out and the countdown starts
  const readyTimers = useRef(new Map<PlayerId, ReturnType<typeof setTimeout>>());
  const waitingReady = stage === 'drawing' && !draw;
  useEffect(() => {
    const pending = readyTimers.current;
    if (!waitingReady) {
      pending.forEach(clearTimeout);
      pending.clear();
      return;
    }
    const ids = tableBeforeStart.map((p) => p.id);
    for (const id of ids) {
      if (id === YOU || pending.has(id)) continue;
      const timer = setTimeout(
        () => {
          pending.delete(id);
          setGame((g) => {
            if (g.stage !== 'drawing' || g.draw || g.ready.includes(id)) return g;
            const ready = [...g.ready, id];
            if (!ids.every((p) => ready.includes(p))) return { ...g, ready };
            return {
              ...g,
              ready,
              draw: newDraw(ids, Math.random, Date.now() + DRAW_COUNTDOWN_S * 1000),
            };
          });
        },
        BOT_READY_MS + Math.random() * BOT_READY_JITTER_MS
      );
      pending.set(id, timer);
    }
  }, [waitingReady, tableBeforeStart]);

  useEffect(() => {
    const pending = readyTimers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  // A grabbed card goes to its cat once nobody else has grabbed it in the same moment
  const settleAt = draw ? nextSettle(draw) : null;
  useEffect(() => {
    if (settleAt === null) return;
    const timer = setTimeout(
      () => drawAct({ kind: 'settle', at: Date.now() }),
      Math.max(0, settleAt - Date.now()) + 20
    );
    return () => clearTimeout(timer);
  }, [settleAt]);

  // Every cat has a card: they stay up a moment, then the game starts in that order
  useEffect(() => {
    if (stage !== 'drawing' || !orderKey || !game.bring) return;
    const bring = game.bring;
    const order = orderKey.split(',').map(Number);
    const timer = setTimeout(
      () => setGame((g) => playingGame(g.state, bring, order, g.room)),
      ORDER_SETTLE_MS
    );
    return () => clearTimeout(timer);
  }, [stage, orderKey, game.bring, players]);

  // The reveal opens itself if its cat doesn't tap it in time, then the gift goes home
  useEffect(() => {
    if (revealIndex === null || step >= 2) return;
    const timer = setTimeout(
      () =>
        setRevealStep((r) => ({
          index: revealIndex,
          step: (r.index === revealIndex ? r.step : 0) + 1,
        })),
      step === 0 ? UNWRAP_WAIT_MS : REVEAL_SHOW_MS
    );
    return () => clearTimeout(timer);
  }, [revealIndex, step]);

  // Bots take their turns on their own, once any reveal is over
  useEffect(() => {
    if (turn === null || !state.players[turn].isBot || revealing) return;
    const timer = setTimeout(
      () =>
        setGame((g) => ({ ...g, state: applyAction(g.state, chooseBotAction(g.state, g.tastes)) })),
      BOT_DELAY_MS
    );
    return () => clearTimeout(timer);
    // The players are fixed for the game
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, state.log.length, revealing]);

  // In the trade phase, every so often one bot answers an offer, opens up or makes one
  useEffect(() => {
    if (!trading) return;
    const timer = setInterval(() => {
      // The bots still in the game, in a random order
      const inGame = bots.filter((id) => !state.left.includes(id));
      for (const bot of inGame.sort(() => Math.random() - 0.5)) {
        const move = chooseBotTrade(state, game.tastes, bot);
        if (!move) continue;
        if (move.kind === 'answer' && !move.accept) react(bot, 'no');
        trade(move);
        return;
      }
    }, BOT_TRADE_MS);
    return () => clearInterval(timer);
    // Started again whenever the trade state changes, so bots see the latest
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trading, state]);

  // Bots react to each move once the gift lands, and clap at the end
  useEffect(() => {
    if (!playing || !lastEvent) return;
    // The bots still in the game, other than these
    const others = (exclude: PlayerId[]) =>
      bots.filter((id) => !exclude.includes(id) && !state.left.includes(id));
    const soon = (player: PlayerId, emote: EmoteId, extra = 0) =>
      later(() => react(player, emote), TRAVEL_MS + extra + Math.random() * 500);

    if (state.phase === 'done') {
      // Everyone claps for the end of the game
      bots.forEach((id) => {
        const claps = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < claps; i++) soon(id, 'clap', 300 + i * 650 + Math.random() * 400);
      });
      soon(pickFrom(bots), 'love', 2400);
      return;
    }

    if (lastEvent.kind === 'trade') {
      // Both shake on it, and someone claps
      soon(lastEvent.player, 'deal');
      soon(lastEvent.with, 'deal', 100);
      soon(pickFrom(others([lastEvent.player, lastEvent.with])), 'clap', 400);
      return;
    }

    if (lastEvent.kind === 'steal' || lastEvent.kind === 'swap') {
      if (state.players[lastEvent.from].isBot)
        soon(lastEvent.from, pickFrom(['grumpy', 'gasp'] as const));
      const watchers = others([lastEvent.player, lastEvent.from]);
      soon(pickFrom(watchers), pickFrom(['laugh', 'gasp'] as const), 300);
      if (Math.random() < 0.5) soon(pickFrom(watchers), 'laugh', 600);
    } else if (lastEvent.kind === 'open' && Math.random() < 0.6) {
      // Once the gift has been unwrapped in the middle (at the latest)
      const opened = UNWRAP_WAIT_MS;
      if (state.players[lastEvent.player].isBot && Math.random() < 0.5)
        soon(lastEvent.player, 'love', opened);
      else
        soon(
          pickFrom(others([lastEvent.player])),
          pickFrom(['clap', 'love'] as const),
          opened + 200
        );
    }

    // Offers, turn-downs and cats finishing trading only make the history
    if (lastEvent.kind !== 'open' && lastEvent.kind !== 'steal' && lastEvent.kind !== 'swap')
      return;

    // Now and then the bot with the least appealing gift nudges it, hoping someone takes it
    const unloved = state.gifts
      .filter((g) => g.holder !== null && state.players[g.holder].isBot && !isFrozen(g))
      .filter((g) => g.holder !== lastEvent.player)
      .sort((a, b) => a.item.appeal - b.item.appeal)[0];
    if (unloved && Math.random() < 0.35) {
      const holder = unloved.holder!;
      later(() => nudge(holder, unloved.id), TRAVEL_MS + 400 + Math.random() * 400);
    }
    // Only once per move, and once more when the game ends
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.log.length, playing, state.phase === 'done']);

  const actionFor = (gift: Gift) =>
    legal.find((a) => a.kind !== 'keep' && a.gift === gift.id) as
      Exclude<Action, { kind: 'keep' }> | undefined;

  /** The number on a cat's tile: its place in the order, or how its draw is going. */
  const numberOf = (id: PlayerId): string => {
    // (A cat who left is out of the order, so it has no number)
    if (playing) return state.order.includes(id) ? String(state.order.indexOf(id) + 1) : '';
    if (!draw) return '?';
    const card = cardOf(draw, id);
    if (card !== null) return String(draw.numbers[card]);
    return '?';
  };

  // A frozen gift can't be taken: tapping one on your turn says so, for a moment
  const [notice, setNotice] = useState<number | null>(null);
  const showLocked = () => {
    const key = Date.now();
    setNotice(key);
    later(() => setNotice((n) => (n === key ? null : n)), NOTICE_MS);
  };
  const lockedFor = (gift: Gift) =>
    yourTurn &&
    !revealing &&
    !landing &&
    (state.phase === 'main' || state.phase === 'final') &&
    gift.opened &&
    gift.holder !== null &&
    gift.holder !== YOU &&
    isFrozen(gift);

  /** In the trade phase, what clicking a gift does: offer yours for it, or swap yours
      for it straight away when it's in the middle (a leaver's), with nobody to ask. */
  const offerFor = (gift: Gift) => {
    if (!trading || !yourGift || state.doneTrading.includes(YOU)) return undefined;
    if (gift.holder === null && gift.opened)
      return {
        label: `Swap your ${yourGift.item.name} for the ${gift.item.name} in the middle`,
        onOffer: () => trade({ kind: 'swapMiddle', player: YOU, gift: gift.id }),
      };
    if (gift.holder === null || !canOffer(state, YOU, gift.holder)) return undefined;
    const holder = gift.holder;
    return {
      label: `Offer your ${yourGift?.item.name} for ${players[holder].name}'s ${gift.item.name}`,
      onOffer: () => trade({ kind: 'offer', player: YOU, to: holder }),
    };
  };

  /** Whose move it is: whose turn, or whoever still has to pick a card or throw. */
  const waitingOn = (id: PlayerId) => {
    if (playing) return turn === id && !revealing && !landing;
    if (!draw) return false;
    return canGrab(draw, id) || mustThrow(draw, id);
  };

  const yourThrow = draw ? duelOf(draw, YOU)?.throws[YOU] : undefined;

  // The countdown before the cards open: 3, 2, 1, then Go
  const [drawClock, setDrawClock] = useState<{ opensAt: number; left: number } | null>(null);
  const opensAt = draw?.opensAt ?? null;
  useEffect(() => {
    if (opensAt === null) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((opensAt - Date.now()) / 1000));
      setDrawClock({ opensAt, left });
      if (left === 0) clearInterval(timer);
    };
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, [opensAt]);
  const drawLeft =
    opensAt === null ? null : drawClock?.opensAt === opensAt ? drawClock.left : DRAW_COUNTDOWN_S;

  // The last card goes to the last cat if they haven't grabbed it in a moment, and if
  // the draw sits still too long, every cat left gets a card at random
  const left = draw && drawLeft === 0 ? leftToDeal(draw) : null;
  const dealKey =
    left && left.players.length > 0 && draw!.duels.length === 0
      ? `${draw!.round}-${left.players.length === 1 && left.cards.length === 1 ? 'last' : 'stall'}`
      : null;
  useEffect(() => {
    if (dealKey === null) return;
    const wait = dealKey.endsWith('last') ? LAST_CARD_MS : DRAW_STALL_MS;
    const timer = setTimeout(() => {
      const cards = [...Array(seats).keys()].sort(() => Math.random() - 0.5);
      drawAct({ kind: 'deal', at: Date.now(), cards });
    }, wait);
    return () => clearTimeout(timer);
    // The table is fixed for the draw
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dealKey]);

  // A turn that runs past the grace time gets a countdown, and at zero a gift is picked
  // for whoever's turn it is: a wrapped one if any are left, or they keep theirs
  const turnKey =
    turn !== null && (state.phase === 'main' || state.phase === 'final')
      ? `${state.log.length}-${turn}`
      : null;
  const turnLeft = useCountdown(turnKey, TURN_GRACE_MS, TURN_COUNTDOWN_MS, () => {
    const roll = Math.random();
    setGame((g) => {
      const actions = legalActions(g.state);
      const opens = actions.filter((a) => a.kind === 'open');
      const keep = actions.find((a) => a.kind === 'keep');
      const pool = opens.length > 0 ? opens : actions;
      const choice = keep ?? pool[Math.floor(roll * pool.length)];
      return choice ? { ...g, state: applyAction(g.state, choice) } : g;
    });
  });

  // When trading goes quiet (no offers, answers or changes) for the grace time, a
  // countdown shows, and at zero trading ends for everyone
  // With only one cat left trading there's no one to trade with, so a short countdown
  // ends it; if someone rejoins, the usual quiet-trading rule is back
  const traders = trading
    ? presentPlayers(state).filter((p) => !state.doneTrading.includes(p.id))
    : [];
  const lastTrader = traders.length === 1;
  const tradeKey = trading && !lastTrader ? String(state.tradeMoves) : null;
  const lastTraderKey = trading && lastTrader ? `last-${state.doneTrading.join(',')}` : null;
  // Rock paper scissors that's waiting on a throw gets a countdown after a moment, and
  // at zero the cats who threw win out (or, with no throws, someone at random). Each
  // duel keeps its own clock, from when its round started
  const duels = draw?.duels;
  const shownDuel = duels?.find((d) => d.players.includes(YOU)) ?? duels?.[0];
  const waitingThrow = !!shownDuel && shownDuel.players.some((p) => !(p in shownDuel.throws));
  const [throwClock, setThrowClock] = useState<{ key: string; left: number } | null>(null);
  useEffect(() => {
    if (!duels || duels.length === 0) return;
    const timer = setInterval(() => {
      const now = Date.now();
      const roll = Math.random();
      setGame((g) => {
        if (!g.draw) return g;
        let next = g.draw;
        for (const d of g.draw.duels) {
          if (now >= d.startedAt + THROW_LIMIT_MS)
            next = applyDraw(next, { kind: 'timeUp', card: d.card, roll, at: now });
        }
        return next === g.draw ? g : { ...g, draw: next };
      });
      const shown = duels.find((d) => d.players.includes(YOU)) ?? duels[0];
      const elapsed = now - shown.startedAt;
      if (elapsed >= THROW_GRACE_MS) {
        const left = Math.max(0, Math.ceil((THROW_LIMIT_MS - elapsed) / 1000));
        setThrowClock({ key: `${shown.card}:${shown.startedAt}`, left });
      }
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [duels]);
  const throwLeft =
    waitingThrow && throwClock?.key === `${shownDuel!.card}:${shownDuel!.startedAt}`
      ? throwClock.left
      : null;

  const quietLeft = useCountdown(tradeKey, TRADE_GRACE_MS, TRADE_COUNTDOWN_MS, () =>
    trade({ kind: 'endTrading' })
  );
  const lastLeft = useCountdown(lastTraderKey, 0, LAST_TRADER_MS, () =>
    trade({ kind: 'endTrading' })
  );
  const tradeLeft = lastLeft ?? quietLeft;

  const guide = guidance(game, players, turnLeft, tradeLeft, throwLeft);

  // The countdown that's running, if any, for the corner of the big history
  const clockLeft =
    throwLeft ?? turnLeft ?? tradeLeft ?? (drawLeft !== null && drawLeft > 0 ? drawLeft : null);

  // On touch screens, the gift tapped once says what it is (a second tap picks it). Any
  // move clears it
  const [peek, setPeek] = useState<{ gift: GiftId; moves: number } | null>(null);
  const moves = state.log.length + state.tradeMoves;
  const peeked = peek?.moves === moves ? peek.gift : null;
  // While a picked gift is shown, that's all that's going on
  const prompt: Prompt | null = revealing
    ? revealer === YOU && step === 0
      ? { key: `reveal-${revealIndex}`, text: 'Tap your gift to unwrap it!' }
      : null
    : // Your turn starts once the last gift has landed, and trading once the final swap has
      (landing && yourTurn) || settling
      ? null
      : guide.prompt;
  const status = revealing
    ? revealer === YOU
      ? null
      : `${players[revealer!].name} is unwrapping…`
    : guide.status;
  const answerOffer = (action: TradeAction) => {
    if (action.kind === 'answer' && !action.accept) react(YOU, 'no');
    trade(action);
  };
  // The last instruction stays on the page, so it can fade out after it's done
  const [lastPrompt, setLastPrompt] = useState<Prompt | null>(null);
  if (prompt && prompt.key !== lastPrompt?.key) setLastPrompt(prompt);

  return (
    <div
      className="er-page fredoka"
      // The host's room color, from the lobby on
      data-room={stage === 'home' ? undefined : room.settings.room}
    >
      {stage === 'home' && (
        <HomeCat
          profile={profile}
          prefs={prefs}
          history={history}
          onProfile={updateProfile}
          onPrefs={updatePrefs}
          onClearHistory={() => historyStore.write('[]')}
        />
      )}
      {stage === 'home' && (
        <HomeScreen
          lobbies={DEMO_LOBBIES}
          cats={(name) => BOT_ROSTER.find((b) => b.name === name)!.look}
          onCreate={() =>
            goTo('lobby', {
              name: `${profile.name.trim() || 'Your'}${profile.name.trim() ? '’s' : ''} Party`,
              settings: DEFAULT_ROOM,
              here: [],
              host: null,
            })
          }
          // A demo lobby's cats are bots, and they don't mind you hosting
          onJoin={(lobby) =>
            goTo('lobby', {
              name: lobby.name,
              settings: lobby.settings,
              here: lobby.here,
              host: null,
            })
          }
          onHelp={() => setHelp(true)}
        />
      )}

      {stage === 'lobby' && (
        <LobbyScreen
          name={room.name}
          settings={room.settings}
          players={players}
          here={room.here}
          host={room.host}
          onSettings={(settings) => setRoom({ ...room, settings })}
          onHost={(host) => setRoom({ ...room, host })}
          onLeave={goHome}
          onNext={() => setGame((g) => ({ ...g, stage: 'setup' }))}
        />
      )}

      {stage !== 'home' && stage !== 'lobby' && (
        <>
          <div
            className="er-stage-wrap"
            data-game={stage !== 'setup' ? '' : undefined}
            // Trading's instructions run longer, so they get more room above the circle.
            // It keeps that room at the end, so the circle doesn't jump as the text fades
            data-trading={trading || (over && state.settings.trading) ? '' : undefined}
          >
            <div
              className="er-stage"
              data-trading={trading ? '' : undefined}
              data-revealing={revealing ? '' : undefined}
              // Big tables draw their pixel art smaller, so it all still fits
              style={
                {
                  '--er-px-ratio': pixelRatio(seats),
                  '--er-trade-scale': tradeScale(seats),
                  '--er-seats': seats,
                } as CSSProperties
              }
              // Tapping anywhere off the gifts puts away what a tapped gift said
              onClick={(e) => {
                if (!(e.target as Element).closest('.er-gift')) setPeek(null);
              }}
            >
              <div className="er-rug" aria-hidden="true" />

              {players.map((player, seat) => {
                const point = seatPoint(seat, seats);
                const number = numberOf(player.id);
                const shown = draw?.shown[player.id];
                const settled = !!draw && !duelOf(draw, player.id);
                return (
                  <section
                    key={player.id}
                    className="er-seat"
                    style={{ left: pct(point.x), top: pct(point.y) }}
                    // Cats across the top have their name above them, clear of their gift
                    data-top={point.y < 40 ? '' : undefined}
                    // The tile goes in the top corner away from the middle
                    data-right={point.x > 52 ? '' : undefined}
                    data-turn={waitingOn(player.id) ? '' : undefined}
                    // A cat who left fades, its seat empty
                    data-left={state.left.includes(player.id) ? '' : undefined}
                    aria-label={
                      (/\d/.test(number) ? `${player.name}, number ${number}` : player.name) +
                      (state.left.includes(player.id) ? ', left the game' : '') +
                      (waitingReady && game.ready.includes(player.id) ? ', ready' : '') +
                      (trading && state.doneTrading.includes(player.id)
                        ? ', done trading'
                        : trading && state.open.includes(player.id)
                          ? ', open to trade'
                          : '')
                    }
                  >
                    <Cat look={player.look} className="er-sprite" />
                    {/* A tile on the cat's outer top corner: its number, and once trading
                    starts, whether it's open to trade or done instead. Gone at the end */}
                    {waitingReady ? (
                      // After Start, a thumbs up once the cat is ready
                      game.ready.includes(player.id) && (
                        <span
                          className="er-tile er-open"
                          data-done=""
                          title="Ready"
                          aria-hidden="true"
                        >
                          {THUMBS_GLYPH}
                        </span>
                      )
                    ) : state.phase === 'done' && playing ? null : trading ? (
                      state.doneTrading.includes(player.id) ? (
                        <span
                          className="er-tile er-open"
                          data-done=""
                          title="Done trading"
                          aria-hidden="true"
                        >
                          {THUMBS_GLYPH}
                        </span>
                      ) : (
                        state.open.includes(player.id) && (
                          <span
                            className="er-tile er-open"
                            title="Open to trade"
                            aria-hidden="true"
                          >
                            {DEAL_GLYPH}
                          </span>
                        )
                      )
                    ) : (
                      <span className="er-tile er-number" aria-hidden="true">
                        {number}
                      </span>
                    )}
                    {/* The name, on the outside of the cat */}
                    <p className="er-name" data-you={player.id === YOU ? '' : undefined}>
                      {player.name}
                    </p>
                    {stage === 'drawing' && shown && (
                      <span
                        // Once the cat is out of rock paper scissors (it won the card, or
                        // lost and went back to grabbing), its throw fades away, kept as one
                        // element so later rounds elsewhere don't bring it back
                        key={settled ? `settled-${shown}` : `${roundKey}-${shown}`}
                        className="er-throw"
                        data-settled={settled ? '' : undefined}
                        title={THROW_ART[shown].label}
                      >
                        {THROW_ART[shown].glyph}
                      </span>
                    )}
                    {reactions
                      .filter((r) => r.player === player.id)
                      .map((r) => (
                        <span
                          key={r.key}
                          className="er-emote"
                          style={{ '--er-drift': `${r.drift}%` } as CSSProperties}
                          aria-hidden="true"
                        >
                          {r.emote === 'nudge' ? nudgeGlyph(seat, seats) : glyphOf(r.emote)}
                        </span>
                      ))}
                  </section>
                );
              })}

              {stage === 'drawing' && draw && (
                <CardFan
                  draw={draw}
                  players={players}
                  countdown={drawLeft}
                  onPick={(card) => drawAct({ kind: 'pick', player: YOU, card, at: Date.now() })}
                />
              )}

              {/* After Start, each cat's gift pops into its spot in the middle once the cat
              is ready, and goes again if it isn't any more. They make way for the cards,
              and come back as the game starts */}
              {stage === 'drawing' &&
                state.gifts.map((gift) => (
                  <span
                    key={gift.id}
                    className="er-gift er-arriving"
                    style={{
                      left: pct(giftPoint(state, gift, false).x),
                      top: pct(giftPoint(state, gift, false).y),
                    }}
                    data-in={!draw && game.ready.includes(gift.broughtBy) ? '' : undefined}
                    aria-hidden="true"
                  >
                    <span className="er-gift-art">
                      <WrappedGift
                        wrap={gift.wrap}
                        ribbon={gift.ribbon}
                        shape={gift.shape}
                        className="er-sprite"
                      />
                    </span>
                  </span>
                ))}

              {/* The gifts come out once the order is drawn */}
              {playing &&
                state.gifts.map((gift) => (
                  <GiftButton
                    key={gift.id}
                    gift={gift}
                    players={players}
                    point={
                      gift.id === revealGift
                        ? { x: 50, y: REVEAL_Y }
                        : giftPoint(state, gift, trading)
                    }
                    action={actionFor(gift)}
                    onAct={act}
                    offer={offerFor(gift)}
                    finalSwap={state.phase === 'final'}
                    moving={lastMoved.includes(gift.id)}
                    nudges={nudges[gift.id] ?? 0}
                    won={state.phase === 'done'}
                    named={trading && namesUnder(seats)}
                    touch={touch}
                    peeked={peeked === gift.id}
                    onPeek={() => setPeek(peeked === gift.id ? null : { gift: gift.id, moves })}
                    onLocked={lockedFor(gift) ? showLocked : undefined}
                    reveal={
                      gift.id === revealGift
                        ? {
                            unwrapped: step >= 1,
                            onUnwrap:
                              revealer === YOU && step === 0
                                ? () => unwrap(revealIndex!, 1)
                                : undefined,
                          }
                        : undefined
                    }
                  />
                ))}

              {/* Like Trading Time!, a banner pops up when it's your turn (a new one each turn)
              and when you have to throw (a new one each round of throws) */}
              {yourTurn &&
                !revealing &&
                !landing &&
                (state.phase === 'main' || state.phase === 'final') && (
                  <p key={`turn:${state.log.length}`} className="er-banner" aria-hidden="true">
                    Your Turn!
                  </p>
                )}
              {stage === 'drawing' && draw && mustThrow(draw, YOU) && (
                <p key={`throw:${roundKey}`} className="er-banner" aria-hidden="true">
                  Rock Paper Scissors!
                </p>
              )}

              {/* As trading starts, a banner pops up in the middle (now clear of the pile) and
              fades while the gifts glide out to their trading spots */}
              {trading && state.phase === 'trade' && (
                <p className="er-banner" aria-hidden="true">
                  Trading Time!
                </p>
              )}

              {/* At the end, what you went home with, big in the middle of the circle */}
              {playing && state.phase === 'done' && yourGift && (
                <div className="er-prize">
                  <GiftItemSprite sprite={yourGift.item.sprite} className="er-sprite" />
                  <p className="er-prize-name">
                    <GiftName item={yourGift.item} />!
                  </p>
                </div>
              )}
            </div>

            {stage === 'setup' && (
              <div className="er-picker">
                <CatEditor profile={profile} onChange={updateProfile} />
                <GiftEditor
                  draft={draft}
                  theme={room.settings.theme}
                  onChange={updateDraft}
                  onMoreIcons={() => setIconPicker(true)}
                />
                {/* Start sits with the setup it starts from. A gift is always picked, so it
                only waits on a link that isn't a web address */}
                <div className="er-picker-foot">
                  <p className="er-picker-hint" aria-live="polite">
                    {lobbyHint(draft, room.settings)}
                  </p>
                  {/* Like the lobby's Leave and Next */}
                  <div className="er-lobby-actions">
                    <button
                      type="button"
                      className="er-button er-button-quiet"
                      onClick={() => setGame((g) => ({ ...g, stage: 'lobby' }))}
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      className="er-button er-grow"
                      onClick={start}
                      disabled={!bring}
                    >
                      Start
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* What you need to do, at the top. It stays in place while it fades out once
            you've done it */}
            <p className="er-prompt" data-shown={prompt ? '' : undefined} aria-live="polite">
              {(prompt ?? lastPrompt)?.offer ? (
                // An offer's buttons share their row with the trading countdown, if any
                <OfferLine
                  state={state}
                  players={players}
                  offer={(prompt ?? lastPrompt)!.offer!}
                  onTrade={answerOffer}
                >
                  {(prompt ?? lastPrompt)!.text}
                </OfferLine>
              ) : (
                (prompt ?? lastPrompt)?.text
              )}
              {/* Tapping a frozen gift on your turn says why it can't be taken */}
              {notice !== null && prompt && (
                <>
                  <br />
                  <span key={notice} className="er-notice">
                    This gift has reached max steals and is locked.
                  </span>
                </>
              )}
            </p>

            {/* The ☰ menu in the corner, once the game is on */}
            {stage !== 'setup' && (
              <button
                type="button"
                className="er-menu-button"
                aria-label="Menu"
                aria-haspopup="dialog"
                aria-expanded={menu !== null}
                onClick={() => setMenu('main')}
              >
                {/* Three bars drawn in CSS: the ☰ character sits off center in Fredoka */}
                <span className="er-menu-bars" aria-hidden="true" />
              </button>
            )}

            {/* What's happening, newest first, in the bottom right. Older lines slide down
            under the bar; hovering (or focusing) lets you scroll back through them, and
            tapping opens it up big */}
            {stage !== 'setup' && (logOpen || !prefs.muteFeed) && (
              <div
                className="er-feed"
                data-big={logOpen ? '' : undefined}
                role="region"
                aria-label={logOpen ? 'History' : 'What’s happening'}
                tabIndex={0}
                // Tapping the feed opens it up big, to read further back
                onClick={(e) => {
                  if (!logOpen && !(e.target as Element).closest('a')) setLogOpen(true);
                }}
                onKeyDown={(e) => {
                  if (!logOpen && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    setLogOpen(true);
                  }
                  if (logOpen && e.key === 'Escape') setLogOpen(false);
                }}
              >
                {logOpen && (
                  <div className="er-log-head">
                    <h2 className="er-log-title">History</h2>
                    {/* A countdown that's running still shows, so it can't sneak up on you */}
                    {clockLeft !== null && (
                      <span className="er-log-clock">
                        <Seconds left={clockLeft} />
                      </span>
                    )}
                    <button
                      type="button"
                      className="er-small-button er-small-button-quiet"
                      onClick={() => setLogOpen(false)}
                    >
                      Minimize
                    </button>
                  </div>
                )}
                {status && (
                  <p className="er-feed-now" aria-live="polite">
                    {status}
                  </p>
                )}
                {yourThrow && (
                  <p>
                    You threw {THROW_ART[yourThrow].label.toLowerCase()}{' '}
                    {THROW_ART[yourThrow].glyph}
                  </p>
                )}
                {playing && (
                  <>
                    {state.log.map((event, i) => <p key={i}>{logText(state, event)}</p>).reverse()}
                    <p>{logText(state, undefined)}</p>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Just the emotes and the buttons, once the game is on (Start is in the setup) */}
          {stage !== 'setup' && (
            <footer className="er-bar">
              <div className="er-emotes" role="group" aria-label="Emotes">
                {EMOTES.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    className="er-emote-button"
                    aria-label={e.label}
                    data-tip={e.label}
                    onClick={() => react(YOU, e.id)}
                  >
                    {e.glyph}
                  </button>
                ))}
                {playing && (
                  <button
                    type="button"
                    className="er-emote-button"
                    aria-label="Nudge your gift"
                    data-tip="Nudge your gift"
                    disabled={!canNudge}
                    onClick={() => yourGift && nudge(YOU, yourGift.id)}
                  >
                    {NUDGE_GLYPH}
                  </button>
                )}
              </div>

              <div className="er-actions">
                {draw &&
                  mustThrow(draw, YOU) &&
                  THROWS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      // They glow, so it's clear they're what to press
                      className="er-button er-button-quiet er-throw-button"
                      onClick={() =>
                        drawAct({ kind: 'throw', player: YOU, throw: t, at: Date.now() })
                      }
                    >
                      <span aria-hidden="true">{THROW_ART[t].glyph}</span> {THROW_ART[t].label}
                    </button>
                  ))}
                {yourTurn && state.phase === 'final' && (
                  <button type="button" className="er-button" onClick={() => act({ kind: 'keep' })}>
                    Keep Mine
                  </button>
                )}
                {trading && state.doneTrading.includes(YOU) && (
                  <button
                    type="button"
                    className="er-button er-button-quiet"
                    onClick={() => trade({ kind: 'rejoin', player: YOU })}
                  >
                    Rejoin Trading
                  </button>
                )}
                {trading && !state.doneTrading.includes(YOU) && (
                  <>
                    {/* The button says what pressing it does, and holds the room of its longer
                  label either way, so the bar doesn't shift when it changes */}
                    <button
                      type="button"
                      className="er-button er-button-quiet er-two-labels"
                      onClick={() =>
                        trade({ kind: 'setOpen', player: YOU, open: !state.open.includes(YOU) })
                      }
                    >
                      <span
                        className="er-label"
                        data-shown={state.open.includes(YOU) ? undefined : ''}
                      >
                        Open to Trade
                      </span>
                      <span
                        className="er-label"
                        data-shown={state.open.includes(YOU) ? '' : undefined}
                      >
                        Stop Taking Offers
                      </span>
                    </button>
                    <button
                      type="button"
                      className="er-button"
                      onClick={() => trade({ kind: 'done', player: YOU })}
                    >
                      Done Trading
                    </button>
                  </>
                )}
              </div>
            </footer>
          )}
        </>
      )}

      {help && <HowToPlay onClose={() => setHelp(false)} />}

      {/* Every icon, to search through, from the plus at the end of the icon rows. Out
      here, since the setup panel would hold it inside itself */}
      {iconPicker && stage === 'setup' && (
        <IconPicker
          icons={iconsFor(room.settings.theme)}
          value={draft.icon}
          onPick={(icon) => {
            updateDraft({ ...draft, icon });
            setIconPicker(false);
          }}
          onClose={() => setIconPicker(false)}
        />
      )}

      {/* At the end: what you went home with, and where to go next */}
      {/* Out of the way while the history is open; it comes straight back after */}
      {over && yourGift && !logOpen && (
        <div
          className="er-menu-backdrop er-end"
          data-back={endBack ? '' : undefined}
          // It takes focus once it has come up, for keyboards
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget)
              endRef.current?.querySelector<HTMLElement>('button')?.focus();
          }}
        >
          <div
            ref={endRef}
            className="er-menu"
            role="dialog"
            aria-modal="true"
            aria-labelledby="er-end-title"
          >
            <span className="er-end-prize">
              <GiftItemSprite sprite={yourGift.item.sprite} className="er-sprite" />
            </span>
            <h2 id="er-end-title" className="er-menu-title">
              Game Over!
            </h2>
            <p className="er-end-text">
              You went home with the <GiftName item={yourGift.item} />!
            </p>
            {/* Whoever brought it gave a link: where to buy one of your own */}
            {yourGift.item.link && (
              <a
                className="er-button er-button-quiet er-end-buy"
                href={yourGift.item.link}
                target="_blank"
                rel="noopener noreferrer nofollow"
              >
                Buy This Gift
              </a>
            )}
            <button type="button" className="er-button" onClick={playAgain}>
              Play Again
            </button>
            <button
              type="button"
              className="er-button er-button-quiet"
              onClick={() => {
                setEndBack(true);
                setLogOpen(true);
              }}
            >
              History Log
            </button>
            <button type="button" className="er-button er-button-quiet" onClick={goHome}>
              Back to Home
            </button>
          </div>
        </div>
      )}

      {menu !== null && (
        <div
          className="er-menu-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMenu(null);
          }}
        >
          <div
            ref={menuRef}
            className="er-menu"
            role="dialog"
            aria-modal="true"
            aria-labelledby="er-menu-title"
            onKeyDown={(e) => {
              if (e.key === 'Escape') setMenu(menu === 'main' ? null : 'main');
            }}
          >
            {menu === 'main' && (
              <>
                <h2 id="er-menu-title" className="er-menu-title">
                  Menu
                </h2>
                <button type="button" className="er-button" onClick={() => setMenu(null)}>
                  Resume
                </button>
                <button
                  type="button"
                  className="er-button er-button-quiet"
                  onClick={() => {
                    setMenu(null);
                    setLogOpen(true);
                  }}
                >
                  History Log
                </button>
                <button
                  type="button"
                  className="er-button er-button-quiet"
                  onClick={() => setMenu('settings')}
                >
                  Settings
                </button>
                <button
                  type="button"
                  className="er-button er-button-quiet"
                  onClick={() => setMenu('exit')}
                >
                  Exit
                </button>
              </>
            )}
            {menu === 'settings' && (
              <>
                <h2 id="er-menu-title" className="er-menu-title">
                  Settings
                </h2>
                <label className="er-toggle">
                  <input
                    className="er-toggle-input"
                    type="checkbox"
                    role="switch"
                    checked={prefs.muteFeed}
                    onChange={(e) => updatePrefs({ ...prefs, muteFeed: e.target.checked })}
                  />
                  <span className="er-toggle-track" aria-hidden="true" />
                  Mute History Feed
                </label>
                <p className="er-menu-note">
                  Hides the feed in the corner. The History Log still has everything.
                </p>
                <button
                  type="button"
                  className="er-button er-button-quiet"
                  onClick={() => setMenu('main')}
                >
                  Back
                </button>
              </>
            )}
            {menu === 'exit' && (
              <>
                <h2 id="er-menu-title" className="er-menu-title">
                  Leave the Game?
                </h2>
                <p className="er-menu-note">The others will carry on without you.</p>
                <button type="button" className="er-button" onClick={() => setMenu('main')}>
                  Stay
                </button>
                <button type="button" className="er-button er-button-quiet" onClick={goHome}>
                  Leave
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** The face-down cards for the turn order, fanned out in the middle of the rug. */
function CardFan({
  draw,
  players,
  countdown,
  onPick,
}: {
  draw: Draw;
  players: Player[];
  /** Seconds until the cards open, 0 once they have. */
  countdown: number | null;
  onPick: (card: number) => void;
}) {
  // Whether a card can be grabbed also depends on the time; the draw checks that on the grab
  const free = canGrab(draw, YOU) && !countdown;
  const count = draw.numbers.length;
  const middle = (count - 1) / 2;
  // However many cards, the fan spreads no wider than `FAN_WIDTH`, and its end cards
  // tilt and dip the same
  const spacing = Math.min(FAN_SPACING, FAN_WIDTH / (count - 1));
  return (
    <div className="er-fan" role="group" aria-label="Cards for the turn order">
      {draw.numbers.map((number, card) => {
        const offset = card - middle;
        const owner = draw.owners[card];
        const duel = draw.duels.find((d) => d.card === card);
        const cats = owner !== null ? [owner] : (duel?.players ?? []);
        const up = isFaceUp(draw, card);
        const names = cats.map((id) => players[id].name).join(' and ');
        const grabbed = !!draw.grabs[card];
        const mine = grabOf(draw, YOU) === card || owner === YOU;
        // A card that's someone's goes in front of their cat, straightened up
        const seat = owner === null ? null : seatAngle(owner, count);
        const place =
          seat === null
            ? {
                x: 50 + offset * spacing,
                y: FAN_Y + (offset / middle) ** 2 * FAN_END_DIP,
                tilt: (offset / middle) * FAN_END_TILT,
              }
            : {
                x: 50 + Math.cos(seat) * CARD_RADIUS,
                y: 50 + Math.sin(seat) * CARD_RADIUS,
                tilt: 0,
              };
        return (
          <button
            key={card}
            type="button"
            className="er-card"
            style={
              {
                left: pct(place.x),
                top: pct(place.y),
                '--er-tilt': `${place.tilt}deg`,
              } as CSSProperties
            }
            disabled={!free || up}
            data-mine={mine ? '' : undefined}
            data-grabbed={grabbed ? '' : undefined}
            data-owned={owner !== null ? '' : undefined}
            data-up={up ? '' : undefined}
            data-duel={duel ? '' : undefined}
            onClick={() => onPick(card)}
            aria-label={
              up
                ? `Card ${number}, ${duel ? 'contested by' : 'taken by'} ${names}`
                : mine
                  ? 'Your card, face down'
                  : 'Face-down card'
            }
          >
            <span className="er-card-inner">
              <span className="er-card-back" />
              <span className="er-card-front">
                <span className="er-card-number">{number}</span>
                <span className="er-card-cats">
                  {cats.map((id) => (
                    <Cat key={id} look={players[id].look} className="er-sprite" />
                  ))}
                </span>
              </span>
            </span>
          </button>
        );
      })}
      {/* 3, 2, 1 above the cards, then Go, which fades */}
      {countdown !== null && (
        <span
          key={countdown}
          className="er-draw-count"
          style={{ top: pct(DRAW_COUNT_Y) }}
          data-go={countdown === 0 ? '' : undefined}
          aria-hidden="true"
        >
          {countdown > 0 ? countdown : 'Go!'}
        </span>
      )}
    </div>
  );
}

/** One gift, wrapped in the pile or opened by a cat. The same element travels between
    them, so every open and steal slides the gift to its new cat. */
function GiftButton({
  gift,
  players,
  point,
  action,
  onAct,
  offer,
  finalSwap,
  moving,
  nudges,
  won,
  named,
  touch,
  peeked,
  onPeek,
  onLocked,
  reveal,
}: {
  gift: Gift;
  players: Player[];
  point: { x: number; y: number };
  action: Exclude<Action, { kind: 'keep' }> | undefined;
  onAct: (action: Action) => void;
  /** In the trade phase: offering your gift for this one. */
  offer: { label: string; onOffer: () => void } | undefined;
  finalSwap: boolean;
  moving: boolean;
  nudges: number;
  /** The game's over: each gift gives a shake for the cat who won it. */
  won: boolean;
  /** While trading: gifts draw bigger, with their names under them. */
  named: boolean;
  /** On touch screens a first tap shows what the gift is (`peeked`), and a second picks it. */
  touch: boolean;
  peeked: boolean;
  onPeek: () => void;
  /** On your turn, a frozen gift someone holds: tapping it says why it can't be taken. */
  onLocked: (() => void) | undefined;
  /** This gift was just picked and is shown big in the middle, wrapped until it's
      tapped (or opens itself). */
  reveal: { unwrapped: boolean; onUnwrap: (() => void) | undefined } | undefined;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const { item } = gift;

  // When the gift moves (to a cat, to the middle for its reveal, or out to its trading
  // spot), it jumps to its new place and then glides there from the old one along a
  // gentle arc. Moving it with `translate` rather than sliding `left` and `top` keeps the
  // trip smooth on phones, since the page doesn't lay out again on every frame
  const lastPoint = useRef(point);
  useLayoutEffect(() => {
    const from = lastPoint.current;
    lastPoint.current = point;
    const el = ref.current;
    if (!el || (from.x === point.x && from.y === point.y)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const stage = (el.offsetParent as HTMLElement | null)?.clientWidth ?? 0;
    const dx = ((from.x - point.x) / 100) * stage;
    const dy = ((from.y - point.y) / 100) * stage;
    const lift = Math.min(Math.hypot(dx, dy) * TRAVEL_LIFT, stage * TRAVEL_LIFT_MAX);
    const frames = Array.from({ length: TRAVEL_STEPS + 1 }, (_, i) => {
      const t = i / TRAVEL_STEPS;
      const x = dx * (1 - t);
      const y = dy * (1 - t) - lift * 4 * t * (1 - t);
      return { translate: `${x.toFixed(1)}px ${y.toFixed(1)}px` };
    });
    el.animate(frames, {
      duration: TRAVEL_MS,
      easing: 'cubic-bezier(0.45, 0, 0.25, 1)',
      // Added to a nudge that might be playing, rather than replacing it
      composite: 'add',
    });
    // Only when the gift's place changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [point.x, point.y]);
  // A gift being revealed shows wrapped until it's unwrapped
  const open = gift.opened && (!reveal || reveal.unwrapped);
  const frozen = isFrozen(gift);
  const holder = gift.holder === null ? null : players[gift.holder];
  const owner = holder?.id === YOU ? 'Your' : `${holder?.name}'s`;
  // Who brought it, shown on hover along with what it is once it's open
  const from = gift.broughtBy === YOU ? 'you' : players[gift.broughtBy].name;
  // (while trading the name is already under the gift, so only who brought it, except
  // on touch screens, where names only show on a tap)
  const tip = open && (!named || touch) ? `${item.name}, from ${from}` : `From ${from}`;
  const yours = !gift.opened && gift.broughtBy === YOU;

  // A nudge scoots the gift toward the middle of the circle and back. It animates
  // `translate`, apart from the `transform` that centers the gift, and adds to a trip
  // that might be playing, so it can't knock either off
  useEffect(() => {
    if (nudges === 0 || !ref.current) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dx = 50 - point.x;
    const dy = 50 - point.y;
    const length = Math.hypot(dx, dy) || 1;
    const away = `${((dx / length) * NUDGE_DISTANCE).toFixed(1)}% ${((dy / length) * NUDGE_DISTANCE).toFixed(1)}%`;
    ref.current.animate(
      reduced
        ? [{ opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }]
        : [
            { translate: '0 0', rotate: '0deg' },
            { translate: away, rotate: `${dx < 0 ? -10 : 10}deg`, offset: 0.35 },
            { translate: '0 0', rotate: '0deg' },
          ],
      { duration: NUDGE_MS, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)', composite: 'add' }
    );
    // Only when nudged, not when the gift moves
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nudges]);

  let label: string;
  if (reveal?.onUnwrap) label = 'Unwrap your gift';
  else if (reveal && !open) label = 'A wrapped gift, being unwrapped';
  else if (offer) label = offer.label;
  else if (!gift.opened) label = yours ? 'Your wrapped gift' : 'Open this wrapped gift';
  else if (!holder)
    label = action ? `Take the ${item.name} from the middle` : `The ${item.name} in the middle`;
  else if (action)
    label = `${finalSwap ? 'Swap for' : 'Steal'} ${owner} ${item.name} (stolen ${gift.steals} of ${MAX_STEALS} times)`;
  else label = `${owner} ${item.name}${frozen ? ', frozen' : ''}`;

  return (
    <button
      ref={ref}
      type="button"
      className="er-gift"
      style={{ left: pct(point.x), top: pct(point.y) }}
      // On touch screens every gift can be tapped, to see what it is
      disabled={!touch && !action && !offer && !reveal?.onUnwrap && !onLocked}
      aria-disabled={!action && !offer && !reveal?.onUnwrap ? true : undefined}
      data-can={action || offer || reveal?.onUnwrap ? '' : undefined}
      data-peek={peeked ? '' : undefined}
      data-reveal={reveal ? '' : undefined}
      data-offer={offer ? '' : undefined}
      data-held={open ? '' : undefined}
      data-frozen={frozen ? '' : undefined}
      data-moving={moving ? '' : undefined}
      data-won={won ? '' : undefined}
      onClick={() => {
        // Unwrapping is one tap; anything else on a touch screen says what it is first
        if (reveal?.onUnwrap) return reveal.onUnwrap();
        if (onLocked) {
          onLocked();
          if (touch && !peeked) onPeek();
          return;
        }
        if (touch && (!peeked || (!offer && !action))) return onPeek();
        if (offer) offer.onOffer();
        else if (action) onAct(action);
      }}
      aria-label={`${label}, from ${from}`}
      // Opened in the middle, its name is already under it
      data-tip={reveal && open ? undefined : tip}
    >
      <span className="er-gift-art">
        <WrappedGift
          wrap={gift.wrap}
          ribbon={gift.ribbon}
          shape={gift.shape}
          className={`er-sprite ${open ? 'er-unwrap-out' : ''}`}
        />
        {open && <GiftItemSprite sprite={item.sprite} className="er-sprite er-unwrap-in" />}
      </span>
      {/* Steal counts don't matter once trading starts, where anything can change hands */}
      {open && !reveal && !named && (
        <span className="er-steals" aria-hidden="true">
          {Array.from({ length: MAX_STEALS }, (_, i) => (
            <span key={i} data-on={i < gift.steals ? '' : undefined} />
          ))}
        </span>
      )}
      {yours && <span className="er-tag">Yours</span>}
      {named && open && <span className="er-gift-name">{item.name}</span>}
      {/* Unwrapped in the middle: what it is, under it */}
      {reveal && open && <span className="er-reveal-name">{item.name}</span>}
    </button>
  );
}

function name(state: GameState, id: number) {
  return id === YOU ? 'You' : state.players[id].name;
}

/** Seconds left on a countdown. From `URGENT_S` down they turn red and pulse, once a
    second (keyed by the number, so the pulse starts again on each). */
function Seconds({ left }: { left: number }) {
  return (
    <span key={left} className="er-seconds" data-urgent={left <= URGENT_S ? '' : undefined}>
      {left}s
    </span>
  );
}

/** A gift's name, linked to the real thing when whoever brought it gave a link. */
function GiftName({ item }: { item: GiftItem }) {
  if (!item.link) return <>{item.name}</>;
  return (
    <a className="er-link" href={item.link} target="_blank" rel="noopener noreferrer nofollow">
      {item.name}
    </a>
  );
}

function itemOf(state: GameState, giftId: number) {
  return state.gifts.find((g) => g.id === giftId)!.item;
}

function logText(state: GameState, event: GameEvent | undefined): ReactNode {
  if (!event) return `${name(state, state.order[0])} drew #1 and goes first`;
  switch (event.kind) {
    case 'open':
      return (
        <>
          {name(state, event.player)} opened the <GiftName item={itemOf(state, event.gift)} />
        </>
      );
    case 'steal':
      return (
        <>
          {name(state, event.player)} stole the <GiftName item={itemOf(state, event.gift)} /> from{' '}
          {name(state, event.from)}
        </>
      );
    case 'swap':
      return (
        <>
          {name(state, event.player)} swapped for the <GiftName item={itemOf(state, event.gift)} />
        </>
      );
    case 'trade': {
      // You first, when you're in it
      const [a, b] = event.with === YOU ? [event.with, event.player] : [event.player, event.with];
      return (
        <>
          {name(state, a)} and {name(state, b)} traded the{' '}
          <GiftName item={itemOf(state, event.gift)} /> and the{' '}
          <GiftName item={itemOf(state, event.given)} />
        </>
      );
    }
    case 'offer':
      return (
        <>
          {name(state, event.player)} offered {event.to === YOU ? 'you' : name(state, event.to)} the{' '}
          <GiftName item={itemOf(state, event.gives)} /> for the{' '}
          <GiftName item={itemOf(state, event.gets)} />
        </>
      );
    case 'decline':
      return `${name(state, event.player)} turned down ${event.from === YOU ? 'your' : `${name(state, event.from)}’s`} offer`;
    case 'rejoinTrading':
      return `${name(state, event.player)} ${event.player === YOU ? 'are' : 'is'} back in the trading`;
    case 'doneTrading':
      return `${name(state, event.player)} ${event.player === YOU ? 'are' : 'is'} done trading`;
    case 'keep': {
      // (They may have left since, gift and all)
      const kept = giftOf(state, event.player);
      return kept ? (
        <>
          {name(state, event.player)} kept the <GiftName item={kept.item} />
        </>
      ) : (
        `${name(state, event.player)} kept their gift`
      );
    }
    case 'leave':
      return `${name(state, event.player)} left the game`;
    case 'take':
      return (
        <>
          {name(state, event.player)} took the <GiftName item={itemOf(state, event.gift)} /> from
          the middle
        </>
      );
    case 'swapMiddle':
      return (
        <>
          {name(state, event.player)} swapped the <GiftName item={itemOf(state, event.given)} /> for
          the <GiftName item={itemOf(state, event.gift)} /> in the middle
        </>
      );
  }
}

/** "Mochi", "Mochi and Pepper", "Mochi, Pepper and Noodle". */
function listNames(names: string[]) {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/** An instruction at the top of the page, for when it's on you to do something.
    `key` says which one it is, so it can fade out when it's done. */
type Prompt = {
  key: string;
  text: ReactNode;
  /** An offer to answer or withdraw, drawn with its buttons before `text`. */
  offer?: Offer;
};

/** What to show: an instruction at the top when you need to act, and otherwise a line
    at the top of the feed about what's going on. */
type Guidance = { prompt: Prompt | null; status: ReactNode };

/** What you're bringing and what the game asks for, or why Start is waiting (only a
    link that isn't a web address). */
function lobbyHint(draft: GiftDraft, settings: RoomSettings): string {
  const bring = bringFrom(draft);
  if (!bring) return 'That link doesn’t look right. Fix it or clear it to start.';
  return `You’re bringing the ${bring.item.name}. Theme: ${themeName(settings)}, worth ${budget(settings.price)}.`;
}

function drawGuidance(
  draw: Draw,
  players: Player[],
  /** Seconds left to throw at rock paper scissors, once that countdown shows. */
  throwLeft: number | null
): Guidance {
  const clock =
    throwLeft === null ? null : (
      <>
        {' '}
        <Seconds left={throwLeft} />
      </>
    );
  const names = (ids: PlayerId[]) => ids.map((id) => players[id].name);
  const status = (text: ReactNode): Guidance => ({ prompt: null, status: text });
  const order = drawnOrder(draw);
  if (order)
    return status(`${order[0] === YOU ? 'You go' : `${players[order[0]].name} goes`} first!`);
  const duel = duelOf(draw, YOU);
  if (duel) {
    const rivals = names(duel.players.filter((p) => p !== YOU));
    if (!mustThrow(draw, YOU))
      return status(
        <>
          Waiting for {listNames(rivals)} to throw…{clock}
        </>
      );
    // A throw still showing from this duel means the last round didn't settle it (a new
    // duel starts with none showing): say so plainly, or it looks like nothing happened
    const last = draw.shown[YOU];
    const allSame = !!last && duel.players.every((p) => draw.shown[p] === last);
    return {
      prompt: {
        key: `duel-${duel.card}-${draw.round}`,
        text: last ? (
          <>
            <span className="er-tie">
              {allSame
                ? `It’s a tie! You ${duel.players.length === 2 ? 'both' : 'all'} threw ${THROW_ART[last].label.toLowerCase()}.`
                : 'Still tied!'}
            </span>{' '}
            Throw again for card {draw.numbers[duel.card]}.
            {throwLeft !== null && (
              <>
                <br />
                <span className="er-turn-clock">
                  Throw within <Seconds left={throwLeft} />
                </span>
              </>
            )}
          </>
        ) : (
          <>
            {listNames(['You', ...rivals])} grabbed card {draw.numbers[duel.card]} at the same time.
            Rock, paper, scissors!
            {throwLeft !== null && (
              <>
                <br />
                <span className="er-turn-clock">
                  Throw within <Seconds left={throwLeft} />
                </span>
              </>
            )}
          </>
        ),
      },
      status: null,
    };
  }
  if (grabOf(draw, YOU) !== null) return status('Grabbing…');
  if (canGrab(draw, YOU)) {
    const text = draw.owners.some((o) => o !== null)
      ? 'Grab a card before they’re gone!'
      : 'Grab a card! First come, first serve.';
    return { prompt: { key: `grab-${text}`, text }, status: null };
  }
  if (draw.duels.length > 0) {
    return status(
      `Rock, paper, scissors: ${draw.duels.map((d) => names(d.players).join(' vs ')).join(', ')}…`
    );
  }
  return status(`You got card ${draw.numbers[cardOf(draw, YOU)!]}! Waiting for the others…`);
}

function guidance(
  { state, stage, draw }: Game,
  players: Player[],
  /** Seconds left on a slow turn's countdown, or null before it starts. */
  turnLeft: number | null,
  /** Seconds left before quiet trading ends, or null before that countdown starts. */
  tradeLeft: number | null,
  /** Seconds left to throw at rock paper scissors, once that countdown shows. */
  throwLeft: number | null
): Guidance {
  if (stage !== 'drawing' && stage !== 'playing') return { prompt: null, status: null };
  if (stage === 'drawing')
    return draw
      ? drawGuidance(draw, players, throwLeft)
      : // Like Waiting for your turn…, at the top, since it's all that's happening
        { prompt: { key: 'ready', text: 'Waiting for everyone to be ready…' }, status: null };
  const mine = giftOf(state, YOU);
  if (state.phase === 'trade') {
    const item = <GiftName item={mine!.item} />;
    const open = state.open.includes(YOU);
    const done = state.doneTrading.includes(YOU);
    const ending =
      tradeLeft === null ? null : (
        <>
          <br />
          <span className="er-turn-clock">
            Trading ends in <Seconds left={tradeLeft} />
          </span>
        </>
      );
    // An offer to you, or yours waiting on an answer, is what you need to act on, so it
    // takes the instruction's place
    const offer =
      state.offers.find((o) => o.to === YOU) ?? state.offers.find((o) => o.from === YOU);
    if (offer) {
      return {
        prompt: {
          key: `offer-${offer.id}`,
          offer,
          text:
            tradeLeft === null ? null : (
              <span className="er-turn-clock">
                Trading ends in <Seconds left={tradeLeft} />
              </span>
            ),
        },
        status: null,
      };
    }
    return {
      prompt: {
        key: `trade-${open}-${done}-${mine!.id}`,
        text: done ? (
          <>
            You&rsquo;re done trading {THUMBS_GLYPH} with the {item}. Waiting for the others…
            {ending}
          </>
        ) : open ? (
          <>
            You&rsquo;re open to trade the {item}. Tap a {DEAL_GLYPH} cat&rsquo;s gift to offer a
            trade, or select Done Trading!
            {ending}
          </>
        ) : (
          <>
            Select Open to Trade and tap a {DEAL_GLYPH} cat&rsquo;s gift to offer a trade, or select
            Done Trading if you like your gift!
            {ending}
          </>
        ),
      },
      status: null,
    };
  }
  // The end-of-game box says it all
  if (state.phase === 'done') return { prompt: null, status: null };
  const turn = currentPlayer(state)!;
  // The countdown on a slow turn, under the instruction
  const clock = (who: string) =>
    turnLeft === null ? null : (
      <>
        <br />
        <span className="er-turn-clock">
          {who} <Seconds left={turnLeft} />
        </span>
      </>
    );
  if (turn !== YOU) {
    const name = players[turn].name;
    const status = state.phase === 'final' ? `${name} gets the final swap…` : `${name} is up…`;
    // Once you hold a gift, no turn is coming (unless it's stolen, or you go first and
    // get the final swap), so there's nothing to wait for
    const turnComing = !mine || (state.order[0] === YOU && state.phase === 'main');
    if (!turnComing) return { prompt: null, status };
    return {
      prompt: {
        key: 'waiting',
        text: <>Waiting for your turn…{clock(`${name} has`)}</>,
      },
      status,
    };
  }
  if (state.phase === 'final') {
    return {
      prompt: {
        key: 'final',
        text: (
          <>
            Final swap: take anyone&rsquo;s gift, or keep the {mine!.item.name}.
            {clock('Choose within')}
          </>
        ),
      },
      status: null,
    };
  }
  const text =
    state.stolenFrom === YOU
      ? 'Your gift was stolen! Open a new one or steal another.'
      : 'Your turn! Open a wrapped gift or steal one.';
  return {
    prompt: {
      key: `turn-${state.log.length}`,
      text: (
        <>
          {text}
          {clock('Pick a gift within')}
        </>
      ),
    },
    status: null,
  };
}

/** Your cat's look and name, before the game starts. */
function CatEditor({ profile, onChange }: { profile: Profile; onChange: (p: Profile) => void }) {
  const [open, setOpen] = useState(false);
  return (
    // Closed to start, showing your cat and name, so the gift is what you see first. A
    // button and a drawer rather than <details>, so it slides shut as smoothly as it opens
    <section className="er-picker-section er-cat-details" data-open={open ? '' : undefined}>
      <button
        type="button"
        className="er-cat-summary"
        aria-expanded={open}
        aria-controls="er-cat-drawer"
        onClick={() => setOpen(!open)}
      >
        <Cat look={profile.look} className="er-sprite" />
        <span className="er-cat-summary-text">
          <span className="er-picker-title">Your Cat</span>
          <span className="er-cat-summary-name">{profile.name.trim() || 'You'}</span>
        </span>
        <span className="er-cat-summary-edit" aria-hidden="true">
          Edit
        </span>
      </button>
      <div id="er-cat-drawer" className="er-cat-drawer" inert={!open}>
        <div className="er-cat-drawer-inner">
          <CatOptions profile={profile} onChange={onChange} />
        </div>
      </div>
    </section>
  );
}

/** Your cat beside its name and look options: in the setup panel's drawer and the home
    page's corner. */
function CatOptions({ profile, onChange }: { profile: Profile; onChange: (p: Profile) => void }) {
  const setLook = (change: Partial<CatLook>) =>
    onChange({ ...profile, look: { ...profile.look, ...change } });
  return (
    <div className="er-cat-editor">
      <div className="er-cat-preview">
        <Cat look={profile.look} className="er-sprite" />
        <span className="er-cat-preview-name">{profile.name.trim() || 'You'}</span>
      </div>
      <div className="er-cat-options">
        <label className="er-field">
          <span className="er-field-label">Name</span>
          <input
            type="text"
            value={profile.name}
            maxLength={NAME_MAX}
            placeholder="You"
            autoComplete="nickname"
            spellCheck={false}
            onChange={(e) => onChange({ ...profile, name: cleanName(e.target.value) })}
          />
        </label>
        <OptionRow
          legend="Coat"
          name="coat"
          value={profile.look.coat}
          options={COATS.map((c) => ({ label: c.name, swatch: c.fur }))}
          onChange={(coat) => setLook({ coat })}
        />
        <OptionRow
          legend="Fur"
          name="fur"
          value={profile.look.fur}
          options={FURS.map((label) => ({ label }))}
          onChange={(fur) => setLook({ fur })}
        />
        <OptionRow
          legend="Markings"
          name="markings"
          value={profile.look.markings}
          options={MARKINGS.map((label) => ({ label }))}
          onChange={(markings) => setLook({ markings })}
        />
        <OptionRow
          legend="Eyes"
          name="eyes"
          value={profile.look.eyes}
          options={EYES.map((e) => ({ label: e.name, swatch: e.color }))}
          onChange={(eyes) => setLook({ eyes })}
        />
        <OptionRow
          legend="Accessory"
          name="accessory"
          value={profile.look.accessory}
          options={ACCESSORIES.map((label) => ({ label }))}
          onChange={(accessory) => setLook({ accessory })}
        />
      </div>
    </div>
  );
}

/** Your cat in the home page's top corner. It opens a whole-screen view of your cat,
    your settings (the same as the game's menu) and your past games. */
function HomeCat({
  profile,
  prefs,
  history,
  onProfile,
  onPrefs,
  onClearHistory,
}: {
  profile: Profile;
  prefs: Prefs;
  history: PastGame[];
  onProfile: (p: Profile) => void;
  onPrefs: (p: Prefs) => void;
  onClearHistory: () => void;
}) {
  const [open, setOpen] = useState(false);
  /** Whether Clear Game History is asking to be sure. */
  const [clearing, setClearing] = useState(false);
  const name = profile.name.trim() || 'You';
  return (
    <>
      <button
        type="button"
        className="er-me-button"
        aria-label={`Your cat, ${name}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Cat look={profile.look} className="er-sprite" />
      </button>
      {open && (
        <div
          className="er-me"
          role="dialog"
          aria-modal="true"
          aria-labelledby="er-me-cat"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
          }}
        >
          <div className="er-me-inner">
            <button
              type="button"
              className="er-button er-button-quiet er-me-back"
              // Focus starts here, so Escape and Tab work straight away
              autoFocus
              onClick={() => setOpen(false)}
            >
              ‹ Back
            </button>

            <section className="er-me-section" aria-labelledby="er-me-cat">
              <h2 id="er-me-cat" className="er-section-title">
                Your Cat
              </h2>
              <CatOptions profile={profile} onChange={onProfile} />
            </section>

            <section className="er-me-section" aria-labelledby="er-me-settings">
              <h2 id="er-me-settings" className="er-section-title">
                Settings
              </h2>
              <div className="er-toggle-row">
                <label className="er-toggle">
                  <input
                    className="er-toggle-input"
                    type="checkbox"
                    role="switch"
                    checked={prefs.muteFeed}
                    onChange={(e) => onPrefs({ ...prefs, muteFeed: e.target.checked })}
                  />
                  <span className="er-toggle-track" aria-hidden="true" />
                  Mute History Feed
                </label>
                <InfoTip id="er-mute-info" label="What's muting the feed?">
                  Hides the feed in the corner during a game. The History Log still has everything.
                </InfoTip>
              </div>
            </section>

            <section className="er-me-section" aria-labelledby="er-me-games">
              <h2 id="er-me-games" className="er-section-title">
                Past Games
              </h2>
              {history.length === 0 ? (
                <p className="er-quiet er-me-empty">
                  No games yet. Once you finish one, what you brought and what you went home with
                  show up here.
                </p>
              ) : (
                <ul className="er-past">
                  {history.map((past) => (
                    <li key={past.at} className="er-past-game">
                      <div className="er-past-head">
                        <span className="er-past-room">{past.room}</span>
                        <span className="er-quiet">{pastDate(past.at)}</span>
                      </div>
                      <PastGiftLine label="Went home with" gift={past.won} />
                      <PastGiftLine label="Brought" gift={past.brought} />
                    </li>
                  ))}
                </ul>
              )}
              {/* Clearing can't be undone, so it asks first */}
              {history.length > 0 &&
                (clearing ? (
                  <div className="er-me-confirm" role="group" aria-labelledby="er-me-clear-ask">
                    <p id="er-me-clear-ask" className="er-me-confirm-text">
                      {history.length === 1
                        ? 'Clear your past game?'
                        : `Clear all ${history.length} past games?`}{' '}
                      This can&rsquo;t be undone.
                    </p>
                    <div className="er-me-confirm-actions">
                      <button
                        type="button"
                        className="er-button er-button-quiet er-grow"
                        autoFocus
                        onClick={() => setClearing(false)}
                      >
                        Keep Them
                      </button>
                      <button
                        type="button"
                        className="er-button er-button-danger er-grow"
                        onClick={() => {
                          onClearHistory();
                          setClearing(false);
                        }}
                      >
                        Clear History
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="er-link-button er-me-clear"
                    onClick={() => setClearing(true)}
                  >
                    Clear Game History
                  </button>
                ))}
            </section>
          </div>
        </div>
      )}
    </>
  );
}

/** "Dec 4", or "Dec 4, 2025" from another year. */
function pastDate(at: number) {
  const date = new Date(at);
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  });
}

/** A gift in your past games: its icon, what it was to you, and its name. */
function PastGiftLine({ label, gift }: { label: string; gift: PastGame['won'] }) {
  return (
    <div className="er-past-gift">
      <span className="er-past-art" aria-hidden="true">
        <GiftItemSprite sprite={gift.sprite} className="er-sprite" />
      </span>
      <span className="er-past-text">
        <span className="er-quiet">{label}</span>
        <GiftName item={{ ...gift, appeal: 0 }} />
      </span>
    </div>
  );
}

/** The gift you're bringing: what it is, where to find it, its icon and its wrapping. */
function GiftEditor({
  draft,
  theme,
  onChange,
  onMoreIcons,
}: {
  draft: GiftDraft;
  /** The game's theme: its own icons come first. */
  theme: ThemeId;
  onChange: (d: GiftDraft) => void;
  /** Opens the pop-up with every icon. */
  onMoreIcons: () => void;
}) {
  const set = (change: Partial<GiftDraft>) => onChange({ ...draft, ...change });
  const icons = iconsFor(theme);
  const badLink = cleanLink(draft.link) === null;
  return (
    <section className="er-picker-section" aria-labelledby="er-gift-title">
      <h2 id="er-gift-title" className="er-picker-title">
        Your Gift
      </h2>
      <div className="er-gift-editor">
        <div className="er-gift-main">
          <div className="er-cat-preview er-gift-preview">
            <span className="er-gift-preview-art">
              {/* A frame the size of the biggest box, so changing boxes doesn't move
                  anything around it */}
              <span className="er-gift-preview-box">
                <WrappedGift
                  wrap={draft.wrap}
                  ribbon={draft.ribbon}
                  shape={draft.shape}
                  className="er-sprite"
                />
              </span>
              <GiftItemSprite sprite={draft.icon} className="er-sprite" />
            </span>
            <span className="er-cat-preview-name er-gift-preview-name">{giftNameOf(draft)}</span>
          </div>
          <div className="er-cat-options er-gift-fields">
            <label className="er-field">
              <span className="er-field-label">Name</span>
              <input
                type="text"
                value={draft.name}
                maxLength={GIFT_NAME_MAX}
                // An empty name goes by the icon's
                placeholder={giftNameOf({ ...draft, name: '' })}
                autoComplete="off"
                onChange={(e) => set({ name: cleanGiftName(e.target.value) })}
              />
            </label>
            <label className="er-field">
              <span className="er-field-label">Link (Optional)</span>
              <input
                type="url"
                inputMode="url"
                value={draft.link}
                maxLength={GIFT_LINK_MAX}
                placeholder="https://…"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={badLink || undefined}
                aria-describedby={badLink ? 'er-link-error' : undefined}
                onChange={(e) => set({ link: e.target.value })}
              />
              {badLink && (
                <span id="er-link-error" className="er-field-error">
                  Use a Web Address, Like https://example.com
                </span>
              )}
            </label>
          </div>
        </div>
        <div className="er-gift-choices">
          <IconRow
            icons={icons}
            value={draft.icon}
            onChange={(icon) => set({ icon })}
            onMore={onMoreIcons}
          />
          <OptionRow
            legend="Box"
            name="shape"
            value={draft.shape}
            options={SHAPE_NAMES.map((label, shape) => ({
              label,
              art: (
                <WrappedGift
                  wrap={draft.wrap}
                  ribbon={draft.ribbon}
                  shape={shape}
                  className="er-sprite"
                />
              ),
            }))}
            onChange={(shape) => set({ shape })}
          />
          <OptionRow
            legend="Wrapping"
            name="wrap"
            value={draft.wrap}
            options={WRAPS.map((w) => ({ label: w.name, swatch: w.wrap }))}
            onChange={(wrap) => set({ wrap })}
          />
          <OptionRow
            legend="Ribbon"
            name="ribbon"
            value={draft.ribbon}
            options={RIBBONS.map((r) => ({ label: r.name, swatch: r.color }))}
            onChange={(ribbon) => set({ ribbon })}
          />
        </div>
      </div>
    </section>
  );
}

/** One choice, as radio buttons: color swatches, little pictures or words. */
function OptionRow({
  legend,
  name,
  value,
  options,
  onChange,
}: {
  legend: string;
  name: string;
  value: number;
  options: { label: string; swatch?: string; art?: ReactNode }[];
  onChange: (value: number) => void;
}) {
  return (
    <fieldset className="er-option-row">
      <legend className="er-field-label er-option-legend">{legend}</legend>
      <div className="er-options">
        {options.map((option, i) => (
          <label
            key={option.label}
            className={
              option.swatch
                ? 'er-option er-option-swatch'
                : option.art
                  ? 'er-option er-option-art'
                  : 'er-option'
            }
            title={option.label}
          >
            <input
              type="radio"
              name={`er-${name}`}
              checked={value === i}
              onChange={() => onChange(i)}
            />
            {option.swatch || option.art ? (
              <>
                {option.swatch ? (
                  <span className="er-swatch" style={{ background: option.swatch }} />
                ) : (
                  option.art
                )}
                <span className="er-sr-only">{option.label}</span>
              </>
            ) : (
              option.label
            )}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** The icon choices: two rows of them, ending in a plus that opens every icon to
    search. The icon you picked always shows, in the last spot if it would be hidden. */
function IconRow({
  icons,
  value,
  onChange,
  onMore,
}: {
  icons: Icon[];
  value: string;
  onChange: (sprite: string) => void;
  onMore: () => void;
}) {
  // How many tiles fit in a row, measured, since it changes with the panel's width
  const [perRow, setPerRow] = useState(ICONS_PER_ROW_GUESS);
  const rowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const observer = new ResizeObserver(() => {
      const tile = row.firstElementChild as HTMLElement | null;
      if (!tile) return;
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
      setPerRow(Math.max(2, Math.floor((row.clientWidth + gap) / (tile.offsetWidth + gap))));
    });
    observer.observe(row);
    return () => observer.disconnect();
  }, []);
  const room = perRow * 2 - 1;
  const shown = icons.slice(0, room);
  const picked = icons.find((i) => i.sprite === value);
  if (picked && !shown.includes(picked)) shown[shown.length - 1] = picked;
  return (
    <fieldset className="er-option-row">
      <legend className="er-field-label er-option-legend">Icon</legend>
      <div className="er-options" ref={rowRef}>
        {shown.map((icon) => (
          <label key={icon.sprite} className="er-option er-option-art" title={icon.label}>
            <input
              type="radio"
              name="er-icon"
              checked={value === icon.sprite}
              onChange={() => onChange(icon.sprite)}
            />
            <GiftItemSprite sprite={icon.sprite} className="er-sprite" />
            <span className="er-sr-only">{icon.label}</span>
          </label>
        ))}
        <button
          type="button"
          className="er-option er-option-art er-option-more"
          title="More icons"
          aria-label="More icons"
          aria-haspopup="dialog"
          onClick={onMore}
        >
          +
        </button>
      </div>
    </fieldset>
  );
}

/** Before the icon rows are measured: a row on a desktop panel. */
const ICONS_PER_ROW_GUESS = 10;

/** Every gift icon in a pop-up, with a search over their names. Picking one closes it. */
function IconPicker({
  icons,
  value,
  onPick,
  onClose,
}: {
  icons: Icon[];
  value: string;
  onPick: (sprite: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const words = query.trim().toLowerCase();
  const found = icons.filter((i) => i.label.toLowerCase().includes(words));
  return (
    <div
      className="er-menu-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="er-menu er-icon-picker"
        role="dialog"
        aria-modal="true"
        aria-labelledby="er-icon-picker-title"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
      >
        <h2 id="er-icon-picker-title" className="er-menu-title">
          Choose an Icon
        </h2>
        <label className="er-field">
          <span className="er-sr-only">Search icons</span>
          <input
            type="search"
            value={query}
            placeholder="Search icons"
            autoComplete="off"
            spellCheck={false}
            // Straight to typing
            autoFocus
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {found.length > 0 ? (
          <div className="er-options er-icon-grid">
            {found.map((icon) => (
              <button
                key={icon.sprite}
                type="button"
                className="er-option er-option-art"
                title={icon.label}
                aria-label={icon.label}
                aria-pressed={value === icon.sprite}
                onClick={() => onPick(icon.sprite)}
              >
                <GiftItemSprite sprite={icon.sprite} className="er-sprite" />
              </button>
            ))}
          </div>
        ) : (
          <p className="er-menu-note">No icons match “{query.trim()}”.</p>
        )}
        <button type="button" className="er-button er-button-quiet" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}

/** An offer at the top of the page: one to you, to accept or decline (saying how many
    more are waiting), or yours, to withdraw while you wait for an answer. */
function OfferLine({
  state,
  players,
  offer,
  onTrade,
  children,
}: {
  state: GameState;
  players: Player[];
  offer: Offer;
  onTrade: (action: TradeAction) => void;
  /** Shown at the end of the buttons' row: the trading countdown. */
  children?: ReactNode;
}) {
  const item = (id: GiftId) => state.gifts.find((g) => g.id === id)!.item;
  if (offer.to === YOU) {
    const waiting = state.offers.filter((o) => o.to === YOU).length;
    return (
      <>
        {players[offer.from].name} offers the <GiftName item={item(offer.gives)} /> for your{' '}
        <GiftName item={item(offer.gets)} />.{waiting > 1 && ` (${waiting} offers waiting)`}
        <br />
        <span className="er-prompt-actions">
          <button
            type="button"
            className="er-small-button"
            onClick={() => onTrade({ kind: 'answer', player: YOU, offer: offer.id, accept: true })}
          >
            Accept
          </button>
          <button
            type="button"
            className="er-small-button er-small-button-quiet"
            onClick={() => onTrade({ kind: 'answer', player: YOU, offer: offer.id, accept: false })}
          >
            Decline
          </button>
          {children}
        </span>
      </>
    );
  }
  return (
    <>
      You offered {players[offer.to].name} your <GiftName item={item(offer.gives)} /> for the{' '}
      <GiftName item={item(offer.gets)} />. Waiting for an answer…
      {state.offers.filter((o) => o.from === YOU).length > 1 &&
        ` (${state.offers.filter((o) => o.from === YOU).length} of your offers waiting)`}
      <br />
      <span className="er-prompt-actions">
        <button
          type="button"
          className="er-small-button er-small-button-quiet"
          onClick={() => onTrade({ kind: 'withdraw', player: YOU, offer: offer.id })}
        >
          Withdraw
        </button>
        {children}
      </span>
    </>
  );
}
