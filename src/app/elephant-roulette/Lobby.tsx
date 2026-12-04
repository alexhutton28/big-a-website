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
  MAX_CATS,
  MIN_CATS,
  PRICE_MAX,
  PRICE_MIN,
  PRICE_STEP,
  ROOMS,
  THEMES,
  THEME_MAX,
  budget,
  cleanCats,
  cleanPrice,
  cleanTheme,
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
          <h1 className="er-home-title">Elephant Roulette</h1>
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
  onHelp,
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
  onHelp: () => void;
}) {
  const youHost = host === null;
  const fillers = settings.cats - 1 - here.length;
  return (
    <div className="er-screen">
      <div className="er-screen-inner">
        <button type="button" className="er-back" onClick={onLeave}>
          ‹ All Games
        </button>

        {/* What the game is: its theme, name and what to bring */}
        <section className="er-invite" aria-labelledby="er-lobby-title">
          <span className="er-tag-row">
            <ThemeStamp settings={settings} />
            <span className="er-invite-host">
              {youHost ? 'Hosted by you' : `Hosted by ${host}`}
            </span>
          </span>
          <h1 id="er-lobby-title" className="er-invite-title">
            {name}
          </h1>
          <p className="er-invite-text">
            Everyone brings a wrapped gift. Take turns opening one or stealing someone else&rsquo;s.
            Theme: {themeName(settings)}, worth {budget(settings.price)}.
          </p>
          <button type="button" className="er-small-button er-invite-help" onClick={onHelp}>
            How to Play
          </button>
        </section>

        <section className="er-here" aria-labelledby="er-here-title">
          <h2 id="er-here-title" className="er-section-title">
            Cats Here{' '}
            <span className="er-quiet">
              {here.length + 1} of {settings.cats}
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
                      onClick={() => onHost(cat)}
                      aria-label={`Make ${cat} the host`}
                    >
                      Make Host
                    </button>
                  )
                )}
              </li>
            ))}
            {fillers > 0 && (
              <li className="er-here-cat er-here-bots">
                {fillers} {fillers === 1 ? 'seat' : 'seats'} for bots
              </li>
            )}
          </ul>
        </section>

        <RoomSettingsPanel
          settings={settings}
          // Everyone already here keeps their seat
          minCats={Math.max(MIN_CATS, here.length + 1)}
          host={host}
          onChange={onSettings}
          onTakeHost={() => onHost(null)}
        />

        <div className="er-lobby-actions">
          <button type="button" className="er-button er-button-quiet" onClick={onLeave}>
            Leave
          </button>
          <button type="button" className="er-button er-grow" onClick={onNext}>
            Next: Your Gift
          </button>
        </div>
      </div>
    </div>
  );
}

/** The host's settings. Anyone else sees them, and can ask to be host. */
function RoomSettingsPanel({
  settings,
  minCats,
  host,
  onChange,
  onTakeHost,
}: {
  settings: RoomSettings;
  minCats: number;
  host: string | null;
  onChange: (settings: RoomSettings) => void;
  onTakeHost: () => void;
}) {
  const set = (change: Partial<RoomSettings>) => onChange({ ...settings, ...change });
  const locked = host !== null;
  // The price as it's being typed: it can be empty for a moment, and the slider follows
  // it once it's a number
  const [priceText, setPriceText] = useState(String(settings.price));
  const setPrice = (price: number) => {
    setPriceText(String(price));
    set({ price });
  };

  return (
    <section className="er-settings" aria-labelledby="er-settings-title">
      <h2 id="er-settings-title" className="er-section-title">
        Game Settings
      </h2>
      {locked && (
        <p className="er-settings-note">
          {host} is the host, so only {host} changes these.{' '}
          <button type="button" className="er-link-button" onClick={onTakeHost}>
            Be the Host
          </button>
        </p>
      )}
      <fieldset className="er-settings-body" disabled={locked}>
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
            Budget ±${BUDGET_SPREAD}, so gifts worth {budget(settings.price)}.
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
              disabled={settings.cats <= minCats}
              onClick={() => set({ cats: cleanCats(settings.cats - 1) })}
            >
              −
            </button>
            <output className="er-stepper-count" aria-live="polite">
              {settings.cats}
            </output>
            <button
              type="button"
              className="er-stepper-button"
              aria-label="More cats"
              disabled={settings.cats >= MAX_CATS}
              onClick={() => set({ cats: cleanCats(settings.cats + 1) })}
            >
              +
            </button>
          </div>
          <p className="er-settings-hint">
            Current game {MIN_CATS} to {MAX_CATS} players. Bots fill empty seats.
          </p>
        </div>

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
  'Everyone brings a wrapped gift, and they all go in a pile in the middle.',
  'Grab a card to draw when you go. Grab the same card as someone at the same moment and you play rock paper scissors for it.',
  'On your turn, open a wrapped gift or steal an opened one. If yours is stolen, you go next, but you can’t take it straight back.',
  'A gift is frozen once it’s been stolen three times.',
  'Once everyone has a gift, whoever went first can swap with anyone, or keep theirs.',
  'If trading is on, offer your gift for an open cat’s, and you swap when they accept.',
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
