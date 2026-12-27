'use client';

// The screens before a game: the home page (start a game, or join a lobby) and the
// lobby (what the game is, who's in, and the host's settings). For now the lobbies on
// the home page are demos, filled with bots, and joining one makes you its host.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Player } from './game';
import {
  type Lobby,
  type RoomSettings,
  BUDGET_SPREAD,
  DESCRIPTION_MAX,
  MAX_CATS,
  MIN_CATS,
  PRICE_MAX,
  PRICE_MIN,
  PRICE_STEP,
  ROOMS,
  THEMES,
  THEME_MAX,
  budget,
  descriptionOf,
  cleanCats,
  cleanDescription,
  cleanPrice,
  cleanTheme,
  tableSize,
  themeName,
} from './rooms';
import { Cat, WrappedGift } from './sprites';

/** An empty seat: a cat's outline. */
function EmptySeat() {
  return (
    <svg className="er-seat-empty" viewBox="0 0 10 9" aria-hidden="true">
      <path d="M1 8.5V1.5l2 1.5h4l2-1.5v7z" />
    </svg>
  );
}

/** The colored stamp that says a game's theme. */
/** Two bits of text in one spot that fade from one to the other, as wide and tall as the
    longer, so nothing around them moves when they swap. */
function FadeSwap({ on, yes, no }: { on: boolean; yes: string; no: string }) {
  return (
    <span className="er-fade-swap">
      <span className="er-fade-text" data-shown={on ? '' : undefined} aria-hidden={!on}>
        {yes}
      </span>
      <span className="er-fade-text" data-shown={on ? undefined : ''} aria-hidden={on}>
        {no}
      </span>
    </span>
  );
}

function ThemeStamp({ settings }: { settings: RoomSettings }) {
  return (
    <span className="er-stamp" data-theme={settings.theme}>
      {themeName(settings)}
    </span>
  );
}

export function HomeScreen({
  lobbies,
  cats,
  onCreate,
  onJoin,
  onHelp,
}: {
  lobbies: Lobby[];
  /** How each lobby's bots look, by name. */
  cats: (name: string) => Player['look'];
  onCreate: () => void;
  onJoin: (lobby: Lobby) => void;
  onHelp: () => void;
}) {
  return (
    <div className="er-screen">
      <div className="er-screen-inner">
        <header className="er-home-head">
          <span className="er-home-gift" aria-hidden="true">
            <WrappedGift wrap={0} shape={0} className="er-sprite" />
          </span>
          <h1 className="er-home-title">White Kitten</h1>
          <p className="er-home-line">Bring a gift, open one, steal a better one.</p>
          <div className="er-home-actions">
            <button type="button" className="er-button er-grow" onClick={onCreate}>
              Create Game
            </button>
            <button type="button" className="er-button er-button-quiet" onClick={onHelp}>
              How to Play
            </button>
          </div>
        </header>

        <section className="er-join" aria-labelledby="er-join-title">
          <div className="er-join-head">
            <h2 id="er-join-title" className="er-section-title">
              Join a Game
            </h2>
            <span className="er-quiet">{lobbies.length} open</span>
          </div>
          <ul className="er-tags">
            {lobbies.map((lobby, i) => {
              const { settings } = lobby;
              const open = settings.cats - lobby.here.length;
              return (
                <li key={lobby.id}>
                  <button
                    type="button"
                    className="er-lobby-tag"
                    // Every other tag hangs crooked the other way
                    data-tilt={i % 2 ? 'right' : undefined}
                    onClick={() => onJoin(lobby)}
                    aria-label={`${lobby.name}: ${themeName(settings)}, $${settings.price}, ${lobby.here.length} of ${settings.cats} cats`}
                  >
                    <span className="er-tag-hole" aria-hidden="true" />
                    <span className="er-tag-body">
                      <span className="er-tag-row">
                        <span className="er-tag-name">{lobby.name}</span>
                        <span className="er-tag-price">${settings.price}</span>
                      </span>
                      <span className="er-tag-row">
                        <ThemeStamp settings={settings} />
                        <span className="er-tag-seats" aria-hidden="true">
                          {lobby.here.map((name) => (
                            <Cat key={name} look={cats(name)} className="er-sprite" />
                          ))}
                          {Array.from({ length: open }, (_, i) => (
                            <EmptySeat key={i} />
                          ))}
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}

export function LobbyScreen({
  name,
  settings,
  players,
  here,
  host,
  onSettings,
  onHost,
  onLeave,
  onNext,
}: {
  name: string;
  settings: RoomSettings;
  /** The table as it will be: you, the cats already here, then bots. */
  players: Player[];
  /** The cats already here (bots, for now), by name. */
  here: string[];
  /** Who hosts: null for you, or a cat's name. */
  host: string | null;
  onSettings: (settings: RoomSettings) => void;
  onHost: (host: string | null) => void;
  onLeave: () => void;
  onNext: () => void;
}) {
  const youHost = host === null;
  // Who just said yes to you hosting, to say so over the settings as they appear
  const [gaveHost, setGaveHost] = useState<string | null>(null);
  const size = tableSize(settings, here);
  const botSeats = settings.cats - 1 - here.length;
  const fillers = settings.bots ? botSeats : 0;
  // With no bots, the game waits for enough cats to join
  const short = size < MIN_CATS;
  return (
    <div className="er-screen">
      <div className="er-screen-inner">
        <button type="button" className="er-back" onClick={onLeave}>
          ‹ All Games
        </button>

        {/* What the game is: its theme, name and what to bring */}
        <section className="er-invite" aria-labelledby="er-lobby-title">
          <span className="er-tag-row">
            <span className="er-invite-tags">
              <ThemeStamp settings={settings} />
              <span className="er-invite-host">
                {youHost ? 'Hosted by you' : `Hosted by ${host}`}
              </span>
            </span>
            <span className="er-tag-price">${settings.price}</span>
          </span>
          <h1 id="er-lobby-title" className="er-invite-title">
            {name}
          </h1>
          <p className="er-invite-text">{descriptionOf(settings)}</p>
        </section>

        <section className="er-here" aria-labelledby="er-here-title">
          <h2 id="er-here-title" className="er-section-title">
            Cats Here{' '}
            <span className="er-quiet">
              {/* With no bots there's no set number: it's whoever joins */}
              {settings.bots
                ? `${here.length + 1} of ${size}`
                : `${here.length + 1} ${here.length ? 'cats' : 'cat'}`}
            </span>
          </h2>
          <ul className="er-here-list">
            <li className="er-here-cat" data-host={youHost ? '' : undefined}>
              <Cat look={players[0].look} className="er-sprite" />
              <span className="er-here-name">{players[0].name}</span>
              {youHost && <span className="er-here-badge">Host</span>}
            </li>
            {here.map((cat, i) => (
              <li key={cat} className="er-here-cat" data-host={host === cat ? '' : undefined}>
                <Cat look={players[i + 1].look} className="er-sprite" />
                <span className="er-here-name">{cat}</span>
                {host === cat ? (
                  <span className="er-here-badge">Host</span>
                ) : (
                  youHost && (
                    <button
                      type="button"
                      className="er-link-button"
                      onClick={() => {
                        setGaveHost(null);
                        onHost(cat);
                      }}
                      aria-label={`Make ${cat} the host`}
                    >
                      Make Host
                    </button>
                  )
                )}
              </li>
            ))}
            {/* Stays put when bots are switched off, and fades to its other words */}
            {(fillers > 0 || !settings.bots) && (
              <li className="er-here-cat er-here-bots">
                <FadeSwap
                  on={settings.bots}
                  // The seats bots would fill, so it reads right as it fades out too
                  yes={`${botSeats} ${botSeats === 1 ? 'seat' : 'seats'} for bots`}
                  no="Open for cats to join"
                />
              </li>
            )}
          </ul>
        </section>

        {youHost ? (
          <RoomSettingsPanel
            settings={settings}
            // Everyone already here keeps their seat
            minCats={Math.max(MIN_CATS, here.length + 1)}
            gaveHost={gaveHost}
            onChange={onSettings}
          />
        ) : (
          <AskToHost
            host={host}
            onYes={() => {
              setGaveHost(host);
              onHost(null);
            }}
          />
        )}

        <div className="er-lobby-actions">
          <button type="button" className="er-button er-button-quiet" onClick={onLeave}>
            Leave
          </button>
          <button type="button" className="er-button er-grow" onClick={onNext} disabled={short}>
            Next: Your Gift
          </button>
        </div>
        {short && (
          <p className="er-settings-hint er-lobby-wait" aria-live="polite">
            Waiting for at least {MIN_CATS} cats to join, or turn on Fill Empty Spaces with Bots.
          </p>
        )}
      </div>
    </div>
  );
}

/** How long a bot host takes to say yes when you ask to host, plus up to the jitter. */
const HOST_ANSWER_MS = 1200;
const HOST_ANSWER_JITTER_MS = 1200;

/** While another cat hosts, the settings are theirs: in their place, who hosts and a
    button to ask them. Offline the host is a bot and says yes after a moment; online,
    the host will choose. */
function AskToHost({ host, onYes }: { host: string; onYes: () => void }) {
  const [asked, setAsked] = useState(false);
  const answer = useRef<number | undefined>(undefined);
  // Leaving the lobby while waiting calls the question off
  useEffect(() => () => window.clearTimeout(answer.current), []);
  return (
    <section className="er-settings er-ask-host" aria-labelledby="er-settings-title">
      <h2 id="er-settings-title" className="er-section-title">
        Game Settings
      </h2>
      <p className="er-ask-host-text">
        {host} is the host, so {host} sets up the game.
      </p>
      {asked ? (
        <p className="er-ask-host-wait" role="status">
          Asked {host} to let you host. Waiting for an answer…
        </p>
      ) : (
        <button
          type="button"
          className="er-button er-button-quiet er-ask-host-button"
          onClick={() => {
            setAsked(true);
            answer.current = window.setTimeout(
              onYes,
              HOST_ANSWER_MS + Math.random() * HOST_ANSWER_JITTER_MS
            );
          }}
        >
          Ask to Be Host
        </button>
      )}
    </section>
  );
}

/** The host's settings, which only the host sees. */
function RoomSettingsPanel({
  settings,
  minCats,
  gaveHost,
  onChange,
}: {
  settings: RoomSettings;
  minCats: number;
  /** Who just made you the host, if anyone, so it can say so. */
  gaveHost: string | null;
  onChange: (settings: RoomSettings) => void;
}) {
  const set = (change: Partial<RoomSettings>) => onChange({ ...settings, ...change });
  // The price as it's being typed: it can be empty for a moment, and the slider follows
  // it once it's a number
  const [priceText, setPriceText] = useState(String(settings.price));
  const setPrice = (price: number) => {
    setPriceText(String(price));
    set({ price });
  };

  return (
    <section
      className="er-settings"
      aria-labelledby="er-settings-title"
      // Fades in when it's just been handed to you
      data-new={gaveHost ? '' : undefined}
    >
      <h2 id="er-settings-title" className="er-section-title">
        Game Settings
      </h2>
      {gaveHost && (
        <p className="er-settings-note" role="status">
          {gaveHost} said yes, so you&rsquo;re the host now.
        </p>
      )}
      <fieldset className="er-settings-body">
        {/* Shows on the game's tag above, as it's typed */}
        <label className="er-field">
          <span className="er-field-label">Description</span>
          <textarea
            className="er-description"
            rows={2}
            value={settings.description}
            maxLength={DESCRIPTION_MAX}
            placeholder={descriptionOf({ ...settings, description: '' })}
            onChange={(e) => set({ description: cleanDescription(e.target.value) })}
          />
        </label>

        <fieldset className="er-option-row">
          <legend className="er-field-label">Theme, a guide for what to bring</legend>
          <div className="er-options">
            {THEMES.map((theme) => (
              <label key={theme.id} className="er-option" data-theme={theme.id}>
                <input
                  type="radio"
                  name="er-room-theme"
                  checked={settings.theme === theme.id}
                  onChange={() => set({ theme: theme.id })}
                />
                {theme.name}
              </label>
            ))}
          </div>
          {settings.theme === 'other' && (
            <label className="er-field">
              <span className="er-field-label">Your Theme</span>
              <input
                type="text"
                value={settings.customTheme}
                maxLength={THEME_MAX}
                placeholder="Like Cozy Nights"
                autoComplete="off"
                onChange={(e) => set({ customTheme: cleanTheme(e.target.value) })}
              />
            </label>
          )}
        </fieldset>

        <div className="er-option-row">
          <label className="er-field-label" htmlFor="er-room-price">
            Price
          </label>
          <div className="er-price">
            <input
              id="er-room-price"
              className="er-range"
              type="range"
              min={PRICE_MIN}
              max={PRICE_MAX}
              step={PRICE_STEP}
              value={Math.min(PRICE_MAX, settings.price)}
              onChange={(e) => setPrice(Number(e.target.value))}
            />
            <span className="er-price-box">
              <span aria-hidden="true">$</span>
              <input
                className="er-price-input"
                type="text"
                inputMode="numeric"
                aria-label="Price in dollars"
                value={priceText}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
                  setPriceText(digits);
                  if (digits) set({ price: cleanPrice(Number(digits)) });
                }}
                onBlur={() => setPriceText(String(settings.price))}
              />
            </span>
          </div>
          <p className="er-settings-hint">
            Budget ±${BUDGET_SPREAD}, gifts worth {budget(settings.price)}.
          </p>
        </div>

        <div className="er-option-row">
          <span className="er-field-label" id="er-room-cats">
            Cats at the Table
          </span>
          <div className="er-stepper" role="group" aria-labelledby="er-room-cats">
            <button
              type="button"
              className="er-stepper-button"
              aria-label="Fewer cats"
              // With no bots, the table is whoever joins
              disabled={!settings.bots || settings.cats <= minCats}
              onClick={() => set({ cats: cleanCats(settings.cats - 1) })}
            >
              −
            </button>
            <output
              className="er-stepper-count"
              aria-live="polite"
              // With no bots it's not the table's size, so it dims
              data-off={settings.bots ? undefined : ''}
            >
              {settings.cats}
            </output>
            <button
              type="button"
              className="er-stepper-button"
              aria-label="More cats"
              disabled={!settings.bots || settings.cats >= MAX_CATS}
              onClick={() => set({ cats: cleanCats(settings.cats + 1) })}
            >
              +
            </button>
          </div>
          <p className="er-settings-hint">
            Current game {MIN_CATS} to {MAX_CATS} players.
            <br />
            <FadeSwap
              on={settings.bots}
              yes="Bots fill empty seats."
              no="Only the cats who join play."
            />
          </p>
        </div>

        <label className="er-toggle">
          <input
            className="er-toggle-input"
            type="checkbox"
            role="switch"
            checked={settings.bots}
            onChange={(e) => set({ bots: e.target.checked })}
          />
          <span className="er-toggle-track" aria-hidden="true" />
          Fill Empty Spaces with Bots
        </label>

        <div className="er-toggle-row">
          <label className="er-toggle">
            <input
              className="er-toggle-input"
              type="checkbox"
              role="switch"
              checked={settings.trading}
              onChange={(e) => set({ trading: e.target.checked })}
            />
            <span className="er-toggle-track" aria-hidden="true" />
            Trading After the Last Swap
          </label>
          <InfoTip id="er-trade-info" label="What's trading?">
            Once every cat has a gift, anyone can offer to swap gifts with another cat. A swap only
            happens if both say yes, and the game ends when everyone is done trading.
          </InfoTip>
        </div>

        <fieldset className="er-option-row">
          <legend className="er-field-label">Room Color</legend>
          <div className="er-rooms">
            {ROOMS.map((room) => (
              <label key={room.id} className="er-room" data-room={room.id}>
                <input
                  className="er-room-input"
                  type="radio"
                  name="er-room-color"
                  checked={settings.room === room.id}
                  onChange={() => set({ room: room.id })}
                />
                <span className="er-room-rug" aria-hidden="true" />
                {room.name}
              </label>
            ))}
          </div>
        </fieldset>
      </fieldset>
    </section>
  );
}

const RULES: ReactNode[] = [
  'Everyone selects a gift to bring to the game.',
  'Draw a card to determine turn order. If two players grab a card at the same time, you play rock paper scissors for it.',
  'On your turn, open a wrapped gift or steal an opened one. If yours is stolen, you go next, but you can’t take it straight back.',
  'A gift is frozen once it’s been stolen three times.',
  'Once everyone has selected a gift, the first player can choose to swap with anyone.',
  'If trading is on, offer your gift to another player who’s open to trading to swap gifts, or accept other players’ offers.',
  'If you like your selected gift, you can choose to purchase that item.',
];

/** The rules, in a box over the page. */
export function HowToPlay({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('button')?.focus();
  }, []);
  return (
    <div
      className="er-menu-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        className="er-menu er-rules"
        role="dialog"
        aria-modal="true"
        aria-labelledby="er-rules-title"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
      >
        <h2 id="er-rules-title" className="er-menu-title">
          How to Play
        </h2>
        <ol className="er-rules-list">
          {RULES.map((rule, i) => (
            <li key={i}>
              <span className="er-rules-number" aria-hidden="true">
                {i + 1}
              </span>
              {rule}
            </li>
          ))}
        </ol>
        <button type="button" className="er-button" onClick={onClose}>
          Got It
        </button>
      </div>
    </div>
  );
}

/** A little i in a circle beside a setting, showing what it means in a pop-up above it.
    Tapping opens it, hovering shows it too, and a tap anywhere else or Escape closes it. */
export function InfoTip({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (
        e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)
      ) {
        // Escape closes the pop-up, not whatever it sits in
        if (e instanceof KeyboardEvent) e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close, true);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close, true);
    };
  }, [open]);
  return (
    <div className="er-info-wrap" ref={ref}>
      <button
        type="button"
        className="er-info"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        i
      </button>
      <p id={id} className="er-info-pop" role="status" hidden={!open}>
        {children}
      </p>
    </div>
  );
}
