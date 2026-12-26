# Elephant Roulette (shown as White Kitten)

The game is called **White Kitten** on the page and in the browser tab. The code, files
and web address still say Elephant Roulette (`/elephant-roulette`).

A white elephant gift swap: 4 to 10 pixel cats in a circle, a pile of wrapped gifts in
the middle. A proof of concept: you play against bots, who bring dummy gifts. It opens on
its own home page (Create Game, or join a demo lobby), then a lobby where the host sets
the game up, then your cat and gift, then the game. It's unlisted: not linked from the
site's home page, and `noindex` (in `page.tsx`).

## Who's working on this

Alex's girlfriend is the one working on Elephant Roulette, not Alex, and isn't a
developer. When talking with whoever is asking for changes here:

- Keep it plain and non-technical. Describe what changed in the game (what you see and
  what happens when you play), not how the code does it.
- Skip code names, file names, commands and jargon unless they ask. If a technical step
  is truly needed (like merging a pull request), say what it does and walk them through it.
- Show changes in the browser rather than explaining them, and ask about what they want
  the game to look and feel like rather than about implementation choices.
- The rest of this file is for whoever writes the code; it can stay technical.

- `game.ts`: the rules as a pure reducer (`legalActions`, `applyAction`). No timers or
  UI, so a server can run the same code when real players join.
- `bots.ts`: how the bots choose, in turns and in the trade phase. Each bot has its own taste per gift.
- `gifts.ts`: the gift you bring (a draft with a name, optional link, icon, wrapping,
  ribbon and box, saved in localStorage as `elephant-roulette-gift` and parsed strictly, since it
  will later come from other players: links must be http(s) web addresses) and the
  bots' dummy gifts (12). `THEME_ICONS` adds three icons for Sports, Art and Travel that only you can pick, and `iconsFor()` puts the game's theme's first. The setup panel shows two rows of them (`IconRow` measures how many fit) and a + that opens `IconPicker` with every icon and a search by name. `appeal` only steers the bots; a brought gift counts as 8.
- `draw.ts`: drawing the turn order as a pure reducer, like `game.ts`.
- `cats.ts`: how a cat looks (coat, fur length, markings, eyes, accessory) and your name, with a
  strict parser: the profile is saved in localStorage (`elephant-roulette-profile`) and
  will later come from other players.
- `sprites.tsx`: pixel art drawn in code as grids of characters (cats, wrapped boxes,
  the items). Its colors are artwork, outside the palette.
- `rooms.ts`: the host's settings (`RoomSettings`: description, or Other with the host's own,
  price, cats, trading, room color) with their cleaners, and the demo lobbies.
- `Lobby.tsx`: the home page, the lobby with its settings panel, and How to Play.
  Your cat in the home page's corner (`HomeCat`: a whole-screen view with `CatOptions`, shared with setup's `CatEditor`, the menu's Mute History Feed, and Past Games) is in `ElephantRoulette.tsx`, since it uses the saved profile, prefs and history. `InfoTip` (the i pop-up) is exported from `Lobby.tsx`.
- `history.ts`: your past games (`PastGame`: when, the game's name, what you brought and won), saved as `elephant-roulette-games` when a game ends, up to 30, with a strict parser.
- `ElephantRoulette.tsx`: the page and the game. `Game.stage` is where you are (`home`,
  `lobby`, `setup`, `drawing`, `playing`) and `Game.room` the game's room. Seats sit on a
  circle with CSS `cos()`/`sin()` (`.er-seat` in `globals.css`), all sized from the square
  stage.

## Rules

- Demo lobbies are bots; joining one, or creating a game, makes you the host. The host
  sets the theme (a guide for what to bring), the price (gifts worth it ±$5), 4 to 10
  cats (bots fill empty seats, and the cats already in keep theirs), Fill Empty Spaces with Bots (when it's off, only the
  cats who join play, and the game waits for at least 4: `RoomSettings.bots`,
  `tableSize()`), trading on or off, and the room color. Make Host hands it to a cat in the lobby, which hides the settings
  for you behind Ask to Be Host (`AskToHost`): a bot host says yes after `HOST_ANSWER_MS`
  plus up to `HOST_ANSWER_JITTER_MS`; online, the host will choose, and that's where it will matter.
- A player can leave at any time (`leave` in `game.ts`; offline, only you do, through
  Exit, so only the sim plays it). The game goes on: their turn passes on, and their
  gift stays, wrapped in the pile or opened in the middle (`holder` null). On a turn, a
  gift in the middle can be taken like a steal from nobody (it doesn't count as a steal
  or send anyone a turn). Once every player still in has a gift, any gift still wrapped
  opens in the middle. In the trade phase, anyone can swap their gift for one in the
  middle straight away (`swapMiddle`), no answer needed; with trading off they stay.

- Before Start, you set up your cat and name and the gift you bring (all kept between
  visits). The bots bring dummy gifts in random boxes, each in a wrapping nobody else has
  while there are enough wrappings (7) to go round.
- After Start, the table waits until every cat is ready (`Game.ready`; you are as soon as you press it, the bots after `BOT_READY_MS` plus up to `BOT_READY_JITTER_MS`; online, the other players once they've set up their gift). `Game.draw` stays null until then, and the last one ready deals the cards. Start also makes the table's gifts (`tableState`), so each pops into the pile as its cat gets ready (`.er-arriving`), and `playingGame` keeps them, adding the drawn order. This is the page's for now, not the rules'.
- The turn order is drawn with cards: one face-down card per cat, numbered from 1, and
  after a 5-second countdown (`Draw.opensAt`) every cat grabs one. First come, first served: a card goes straight to the cat who
  grabbed it, unless others grabbed it at the same time (within `GRAB_WINDOW_MS`, 300ms).
  Then they play rock paper scissors for it while everyone else carries on: if exactly
  two kinds are thrown, the losing kind is out; otherwise they throw again. The last cat
  standing keeps the card, and the rest grab another. A round of rock paper scissors has 10 seconds
  (`THROW_LIMIT_MS`; the page shows a countdown for the last 5): then the cats who
  didn't throw are out, a lone thrower gets the card, and with no throws at all it goes
  to one of them at random. When only one cat and one card are left, the card goes to
  that cat after 2 seconds, and if the draw sits still for 10 seconds, every cat left
  gets a card at random (`deal`). Actions carry the time (`at`), so
  a server can judge "at the same time" by its own clock.
- Then, if the game's settings have trading on (`GameSettings.trading`, on for now; the
  host will choose it once there are hosts), a trade phase: anyone can mark themselves
  open to trade, and anyone can offer their gift for an open cat's gift. A swap happens
  only when the other accepts. Accepting drops other offers for either gift, closing up
  drops offers waiting on you, and a declined swap can't be offered again. Frozen gifts
  can be traded. Done Trading takes a cat out of trading (and calls off its offers) until it
  rejoins; the game ends once every cat is done. With only one cat left trading, it ends after 10
  seconds. If trading goes quiet for 10 seconds, a
  15-second countdown runs (any change starts it over) and then `endTrading` ends it for
  everyone; the page runs that clock for now. Bots go done once they've nothing to do. In code this is
  `applyTrade` with its own `TradeAction`s, since anyone can act at any time.
- Emotes and nudges aren't part of the rules: a nudge only scoots your gift toward the
  middle to tempt the others.

- A turn has 30 seconds, then a 30-second countdown shows; at zero a wrapped gift is
  opened for that cat (in the final swap, they keep theirs). For now the page runs this
  clock; online, the server will.
- On your turn: open a wrapped gift (not the one you brought, unless it's the last) or
  steal an opened one.
- The player who loses a gift goes next, and can't take that gift straight back.
- A gift freezes after `MAX_STEALS` (3) steals.
- Once everyone holds a gift, the first player in the turn order can swap with anyone
  or keep theirs, and the game ends.

## Working on it

- **Run it:** `npm run dev`, then `/elephant-roulette`. After changing the rules
  (`game.ts`, `draw.ts`, `bots.ts`), run `npm run sim:elephant-roulette`: 2,000 bot-only
  games of 4 to 10 cats, some leaving partway, that throw on a stalled draw, an illegal
  move, a loop, a cat still in with no gift once the turns are over, or a bad ending (a
  cat still in without one gift, or leftovers that don't match the leavers). A cat with
  no gift can't trade or go done, so trading never ends: that's how a turn skipped by
  `leave` used to show up (a cat stolen from who left on its own place skipped the next
  cat in the order).
- **The page's clocks:** rules take time as `at`, but for now the page runs the
  countdowns (`useCountdown` for slow turns and quiet trading; the throw limit and the
  deal ticks in effects). Online, the server should own them (issue #81).
- **Saved data:** profile, gift, your menu settings (`elephant-roulette-prefs`) and past games (`elephant-roulette-games`) are
  each one localStorage key with a strict parser. Fields added later (`fur`, `ribbon`,
  and `icon` once it couldn't be empty) fall back to a default when missing, so older saves still load; keep doing that.
- **Touch screens:** `touch` (`(hover: none)`) makes a gift's first tap show what it is
  (`peek`, cleared by any move) and a second pick it. Gifts aren't `disabled` there, so
  they can be tapped to see them.
- **Gift travel:** a gift jumps to its new `left`/`top` and `GiftButton` animates it from
  the old spot with `translate` along an arc (`TRAVEL_LIFT`). `landing` covers that trip:
  the next cat's glow, your turn's prompt and the switch to trading wait for it.
- **Instructions and feed:** `guidance()` decides both: a `prompt` at the top when it's on
  you (it fades out when done, via `lastPrompt`), otherwise a `status` line on top of the
  feed. An offer to you rides in the prompt as `prompt.offer`. The gift reveal (`step` 0
  wrapped, 1 open, 2 gone) is derived from the log, keyed by its index.
- **Layout:** everything is a percent of the square stage. `SEAT_RADIUS` 41,
  `HELD_RADIUS` 27.5, `TRADE_RADIUS` 24, `pileRows()`, and `--er-px` (`pixelRatio()`:
  0.6% of the stage up to 7 cats, 0.56% for 8, 0.52% for 9 and 10; a quarter more while
  trading) were measured together, for every table size from 4 to 10, so no gift touches a cat, a name, a tile,
  another gift or the pile, on desktop and phone. Change one and measure again: boxes
  from each gift's `style.left/top` plus `offsetWidth/Height`, not
  `getBoundingClientRect` (the in-app browser leaves transitions where they start).
- **Testing in the in-app browser:** use a background tab, since every tab shares
  `elephant-roulette-profile` and `elephant-roulette-gift` (Alex plays in his; back them
  up or don't touch them). Drive the game with clicks from `javascript_tool`; scripts
  time out at 45 seconds, so start a loop in `window.__run` and check it in a second
  call. The mobile preset emulates a touch screen, so gifts need two clicks there. To
  force rock paper scissors, click a `.er-card[data-grabbed]` within 300ms of a
  bot grabbing it. Animations don't advance there, so read state, not looks.
- **Measuring layouts:** turn transitions off first (a `<style>` with
  `transition: none !important`), since a sprite's width transition leaves sizes from
  the last layout. To try every table size and box shape quickly, expose `setGame` from
  a temporary effect and set states directly (remove it before committing). Run one
  measuring loop at a time: a script that timed out keeps running and mixes its results
  in.
- **Lint traps:** stylelint's `no-descending-specificity` (put `:where(...)` rules right
  after the base rule, and give children a class rather than `> span`); the React
  Compiler's rules (no `setState` in an effect body, so derive from keys and set state in
  timer callbacks; no refs read in render, so don't pass handlers that touch refs into
  render-time helpers like `guidance()`).

## What Alex wants it to feel like

- A cozy holiday party: Fredoka (his pick over a pixel font), quiet text, warm palette.
  The palette is still a draft he hasn't approved (he approved the room colors Pine,
  Midnight and Cocoa, and picked mockup A, Gift Tags, for the home page and lobby).
- The bottom bar holds only emotes and buttons, with the emotes in the middle; on phones
  and narrow windows the buttons get a centered row of their own under them.
- Start sits in the setup panel, and a gift is always picked, so you can always start.
- The game has the whole screen: no site header.
- What you need to do goes at the top and fades out once done; everything else is the
  feed in the bottom right, `ash` text with no box, three lines showing.
- Instructions end with punctuation. Countdowns turn red and pulse from 10 seconds. The
  setup screen fits on one screen without scrolling.
- Nothing should overlap: gifts, cats, names, tiles, cards. Check before calling a
  layout change done.

## Not done yet

- Online play with friends (Cloudflare Durable Objects; issue #81): real lobbies in
  place of the demo ones, and leaving, hosting and Make Host between real players.
- Emotes are emoji, to be redrawn as pixel art.
