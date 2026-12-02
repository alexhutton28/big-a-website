# Elephant Roulette

A white elephant gift swap: seven pixel cats in a circle, a pile of wrapped gifts in
the middle. A proof of concept: you play against six bots, who bring dummy gifts. It's
unlisted: not linked from the home page, and `noindex` (in `page.tsx`).

- `game.ts`: the rules as a pure reducer (`legalActions`, `applyAction`). No timers or
  UI, so a server can run the same code when real players join.
- `bots.ts`: how the bots choose, in turns and in the trade phase. Each bot has its own taste per gift.
- `gifts.ts`: the gift you bring (a draft with a name, optional link, icon, wrapping and
  box, saved in localStorage as `elephant-roulette-gift` and parsed strictly, since it
  will later come from other players: links must be http(s) web addresses) and the
  bots' dummy gifts (12). `appeal` only steers the bots; a brought gift counts as 8.
- `draw.ts`: drawing the turn order as a pure reducer, like `game.ts`.
- `cats.ts`: how a cat looks (coat, markings, eyes, accessory) and your name, with a
  strict parser: the profile is saved in localStorage (`elephant-roulette-profile`) and
  will later come from other players.
- `sprites.tsx`: pixel art drawn in code as grids of characters (cats, wrapped boxes,
  the items). Its colors are artwork, outside the palette.
- `ElephantRoulette.tsx`: the page. Seats sit on a circle with CSS `cos()`/`sin()`
  (`.er-seat` in `globals.css`), all sized from the square stage.

## Rules

- Before Start, you set up your cat and name and the gift you bring (all kept between
  visits). The bots bring dummy gifts in random boxes, each in a wrapping nobody else has.
- The turn order is drawn with cards: one face-down card per cat, numbered 1 to 7, and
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
