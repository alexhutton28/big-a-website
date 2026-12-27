# Page System: Elephant Roulette

> The white elephant game at `/elephant-roulette`. Adds to `design/hutton-design-system.md` and wins on this page.

**Version 0.19 · December 3, 2026 · Size: small · Scope: `.er-page`**

Draft for the proof of concept: Alex chose the font (Fredoka), but the palette isn't approved yet.

## Feel

- A cozy holiday party at night: cats in a circle on a rug, a pile of gifts in the middle.
- Pixel art, crisp and warm.
- Playful tension: every steal is a little moment.

## Color

| Name         | Hex       | Semantic roles | Used for                                             |
| ------------ | --------- | -------------- | ---------------------------------------------------- |
| Hearth       | `#2B1D2F` |                | Page background                                      |
| Rug          | `#4A2C45` |                | The rug the circle sits on, and the bottom bar       |
| Eggnog       | `#FFF3DC` |                | Text                                                 |
| Ash          | `#B9A6B5` |                | Quiet text: the feed and steal counts                |
| Tinsel       | `#F4C95D` |                | Whose turn it is, gifts you can take, and links      |
| Cranberry    | `#D6455D` |                | Steals, card backs, contested cards and field errors |
| Spruce       | `#3E9E6E` |                | Buttons                                              |
| Icicle       | `#8FD3F4` |                | Frozen gifts                                         |
| Pine         | `#1E2A24` |                | The Pine room's background, in place of Hearth       |
| Pine Rug     | `#2F4A3C` |                | The Pine room's rug and bar, in place of Rug         |
| Midnight     | `#1B2033` |                | The Midnight room's background, in place of Hearth   |
| Midnight Rug | `#2E3A5C` |                | The Midnight room's rug and bar, in place of Rug     |
| Cocoa        | `#2A1E18` |                | The Cocoa room's background, in place of Hearth      |
| Cocoa Rug    | `#4A3328` |                | The Cocoa room's rug and bar, in place of Rug        |

## Typography

Fredoka, through the `fredoka` class: soft, round and warm for a cozy party, and quiet enough to stay readable (the pixel art carries the pixel look). Chosen by Alex from a comparison of Nunito, Varela Round, Quicksand, Fredoka, Baloo 2 and the first draft's Pixelify Sans. Loaded in `src/app/elephant-roulette/layout.tsx`, weights 400 and 600.

## Motion

| Token             | Value                          |
| ----------------- | ------------------------------ |
| `duration-unwrap` | 450ms                          |
| `duration-glow`   | 1.6s                           |
| `duration-travel` | 1.1s                           |
| `duration-emote`  | 1.8s                           |
| `duration-fade`   | 400ms                          |
| `duration-hold`   | 1.5s                           |
| `duration-banner` | 2.4s                           |
| `ease-travel`     | cubic-bezier(0.45, 0, 0.25, 1) |

- Every open and steal glides the gift from where it was (the pile, the middle, or the cat it was taken from) to the cat who chose it, over `duration-travel`, rising on a gentle arc (22% of the distance at its highest) and swelling a little at the top. It's moved with `translate` from where it was rather than by sliding `left` and `top`, so it stays smooth on phones. An opened gift travels still wrapped, then pops open over `duration-unwrap`. `TRAVEL_MS` in `ElephantRoulette.tsx` matches `duration-travel`.
- The next cat lights up only once the gift has landed with the cat who took it.
- Before the cards open, a 5, 4, 3, 2, 1 countdown pops up above the fan in big `tinsel` numbers (each over `duration-unwrap`), then Go! swells and fades over a second; the cards can't be grabbed until then.
- A round of rock paper scissors waiting on a throw shows a countdown after 5 seconds, red and pulsing from the start (`Throw within 5s` for you, beside Waiting for … to throw for others).
- A nudge shows a hand over the cat pointing toward its gift (👉 👈 👆 👇, whichever is closest).
- A turn that runs past 30 seconds gets a 30-second countdown under its instruction, in `tinsel`; from 10 seconds the number turns `cranberry` and pulses each second. At zero a wrapped gift is opened for that cat (or, in the final swap, they keep theirs).
- The cat editor is a button and a drawer that slides open and shut (its grid row grows from nothing, and its content fades) over `duration-unwrap`, and the setup panel is pinned to the top, so it grows downward.
- At the end, every gift shakes three times for the cat who won it, once the last swap has landed, and what you went home with pops up big in the middle of the circle (2% of the stage a pixel) on a soft `tinsel` glow, with its name (linked) under it.
- Drawing cards: a card someone grabs lifts out of the fan, then flips and slides (over `duration-travel`) to sit in front of its cat, straightening up. Bots grab after `BOT_GRAB_MS` plus up to `BOT_GRAB_JITTER_MS` and throw after `BOT_DRAW_MS` plus up to `BOT_DRAW_JITTER_MS`; the cards stay up `ORDER_SETTLE_MS` once all are taken.
- Rock paper scissors: each cat's throw pops up over its head when everyone has thrown, and stays until the next round. Once the card is decided, the throws stay for `duration-hold`, then fade.
- Trading starts once the final swap has landed: Trading Time! pops up in `tinsel` in the middle of the rug and fades over `duration-banner` while the gifts glide out to their trading spots, and their names fade in as they arrive. Your Turn! pops up the same way at the start of each of your turns, and Rock Paper Scissors! each round you have to throw.
- A nudge scoots the gift toward the middle of the circle and back over `NUDGE_MS` (700ms), with a 👉 over its cat.
- Emotes float up from a cat and fade over `duration-emote` (`EMOTE_MS` matches it).
- The cat whose turn it is glows, pulsing over `duration-glow`.
- Bots wait `BOT_DELAY_MS` (the gift's trip plus 1.3s) in `ElephantRoulette.tsx` before they move, so each move can be followed.
- Reduced motion: gifts jump to their new cat and open at once, cards flip and throws appear at once, a nudge blinks the gift in place, emotes fade in place, and the turn glow stays lit without pulsing.

## Components

### Home and lobby

- The game is called White Kitten on the page. It opens on its own home page (mockup A, Gift Tags, picked by Alex): a wrapped gift, White Kitten in 32px, "Bring a gift, open one, steal a better one." in `ash`, then Create Game (main button, stretching) and How to Play (quiet, in `rug`). Under it, Join a Game with how many are open, and each lobby as a paper gift tag in `eggnog`: a pointed end with a hole, the name and price in `hearth`, a theme stamp (Sports `spruce`, Art `cranberry`, Travel `icicle`, Anything Goes `tinsel`, Other `rug`), and the cats already in drawn small, with cat outlines for open seats. Tags hang straight and tip a degree on hover or focus, every other one the other way. Create Game and How to Play, and the Join a Game line, start where the tags' bodies do (past their 24px pointed ends), so their left edges line up. The lobbies are demos for now, and joining one makes you its host.
- Your cat sits in the home page's top right corner (2px a pixel, in a small `rug` box), and changes as soon as you change it. Clicking it opens a whole-screen view over the home page (fading in), with ‹ Back at the top (a quiet `rug` button; Escape works too) and three sections split by faint lines: Your Cat (the same preview, name and choices as setup), Settings (Mute History Feed, the same switch as the game's menu, kept between visits, with an i pop-up saying what it does, lined up with the setting's left edge), and Past Games (newest first, up to 30: each game's name and date on a `rug` card, then what you went home with and what you brought, each with its icon; empty, a quiet line says they'll show up there). Under them, Clear Game History (a `tinsel` link) asks first in a box edged in `cranberry`: Clear your past game? (or Clear all N past games?) This can't be undone., with Keep Them (quiet, focused) and Clear History (`cranberry`, the new danger button).
- The lobby: ‹ All Games, then the game's own tag (theme stamp, who hosts and its price on top, then its name in 28px and the game's description), Cats Here (each in a `rug` tile with its cat; the host outlined in `tinsel` with Host; Make Host on the others while you host; a dashed tile for the seats bots will fill), Game Settings in a `rug` panel, then Leave and Next: Your Gift.
- Game Settings: Description (two lines, the host's own words for the tag, which shows the default, "Everyone chooses a gift to bring. Take turns opening one or stealing someone else's.", while it's empty), Theme (Anything Goes, Sports, Art, Travel or Other, which opens a Your Theme field), Price (a `tinsel` slider from $5 to $100 in $5 steps beside a $ text box; either moves the other; the text box takes any whole dollar amount up to $999) with Budget ±$5 and the range under it, Cats at the Table (a − and + stepper, 4 to 10, never fewer than the cats already in) with "Current game 4 to 10 players. Bots fill empty seats.", Fill Empty Spaces with Bots (the menu's switch, on by default; flipping it moves nothing: the dashed bots tile and the line under Cats at the Table fade to their other words in place (Open for cats to join, Only the cats who join play.), the number dims, and the waiting note fades in under the buttons; off, only the cats who join play, the cat count steps aside, and Next waits, with a note, until there are at least 4), Trading After the Last Swap (with a small i in an `ash` circle, `tinsel` when hovered or open: hovering or tapping it shows what trading is in a pop-up above it, `hearth` with `eggnog` text like a gift's hover name, and a tap anywhere else or Escape closes it), and Room Color (four little rugs on their own backgrounds; Plum's always shows the palette's own Hearth and Rug, whatever room you're in). While another cat hosts, the panel shows only Game Settings, who hosts (Biscuit is the host, so Biscuit sets up the game.) and Ask to Be Host (a quiet button in `hearth`); asking swaps the button for an `ash` line, Asked Biscuit to let you host. Waiting for an answer…, and once the host says yes the settings fade in with "Biscuit said yes, so you're the host now." over them. A bot host always says yes after a moment; online, the host will choose.
- The room color applies from the lobby on: the page, the rug, the bar and every panel that uses `hearth` and `rug` take the room's pair (Plum is Hearth and Rug).
- How to Play is the menu's panel, wider (26rem, the menu's others are 300px), with the seven rules numbered on `eggnog` tiles (the last: if you like your gift, you can buy it), and Got It.
- Setup ends with the hint (what you're bringing, the theme and what gifts are worth) under Ribbon, then Back (to the lobby, in `rug` so it stands out) and Start stretching beside it, like the lobby's Leave and Next.
- The Icon choices are the 12 bots' gifts plus three for each theme with things of its own (Sports: Trophy, Gold Medal, Dumbbell; Art: Paint Palette, Paintbrush, Crayon; Travel: Suitcase, Toy Plane, Camera), with the game's theme's first.

### Circle

- The game has the whole screen: no site header.
- A square stage, as big as the space allows, with the rug as a circle inside it. The host's 4 to 10 seats sit evenly around it, with you at the bottom. The wrapped gifts sit in the middle: one row for 4, two for 5 to 8, three for 9 and 10. The pixel art is 0.6% of the stage a pixel up to 7 cats, 0.56% for 8 and 0.52% for 9 and 10, so every gift still fits; gift names while trading are at most 1.1 stage widths shared among the seats. The card fan spreads at most 36% of the stage wide, its end cards always tilting 21° and dipping 4.5%.
- Gifts in the middle (a leaver's, or left over once everyone has one) sit at their spot in the pile, opened. On a turn they can be taken like a steal; while trading, tapping one swaps yours for it straight away.
- Each cat's number tile shows its place in the turn order.
- The cats sit on the rug's edge, 41% from the middle (`SEAT_RADIUS`), and each holds its gift just in front of it, inside the circle around the pile, 27.5% from the middle (`HELD_RADIUS`). The pixel art is 0.6% of the stage a pixel so every gift fits there clear of the cats, each other and the pile, and the gift buttons' padding is a pixel of the art, so phones keep the same fit.
- Each cat's name sits on the outside of the cat (below it, or above it for the cats across the top). A tile on its outer top corner, mostly above its head (`--er-tile-lift`, 0.65 of the tile, or 0.45 on phones, where its 12px text is big for the stage and would touch the gift in front), shows its number; once trading starts, it shows its trade status instead (🤝 open, 👍 done, nothing otherwise), and at the end it's gone. The top cats' names sit above the tile.
- While trading, the pile is gone, so gifts draw bigger (0.75% of the stage a pixel) with their names under them and no steal pips (anything can be traded), centered 24% from the middle (`TRADE_RADIUS`); they shrink back when the game ends.
- On your turn, tapping a frozen gift someone holds adds "This gift has reached max steals and is locked." in `icicle` under the instruction, for 3 seconds.
- The gift preview in setup stands in a frame the size of the biggest box (16 by 15 pixels), so changing boxes doesn't move anything.
- Hovering or focusing a gift says who brought it (From Mochi), and what it is once it's open (Lava Lamp, from Mochi), except while trading, when the name is already under it.
- Touch screens: gifts have no names under them, even while trading. The first tap on a gift says what it is, and a second tap picks it (steal, open or offer); tapping anywhere else, or any move, puts it away. Unwrapping your gift is one tap.
- A picked gift is shown big (2.6 times) in the middle, still wrapped, while the other gifts blur and fade; its cat taps it to unwrap it (Tap your gift to unwrap it!), or it unwraps itself after 2 seconds (`UNWRAP_WAIT_MS`). Once it's open its name shows under it, in 1.3 times the table's text, and it has no hover pop-up (while it's still wrapped, the pop-up says who brought it). It stays open there for `REVEAL_SHOW_MS`, then goes to its cat as the others come back into focus. Bots wait for the reveal to finish.
- Pixel art is drawn at one size of pixel (`--er-px`), so gifts in bigger box shapes draw bigger.

### Cat editor

- Folded up to start (a `<details>`): a small cat, "Your Cat" with your name in `ash`, and Edit in `tinsel`. Opened, it shows a big preview of your cat (6px a pixel) with your name under it, beside a Name field and five rows of radio choices: Coat and Eyes as color swatches, Fur (Short, or Long: two pixels wider, with ear tufts, a ruff poking out past the cheeks, a fluffy bib and tufts down the sides), Markings and Accessory as words. The chosen one is outlined in `tinsel`. The bots each have their own look, some with accessories.
- An empty name shows as "You". Your name is bold at the table.

### Gift editor

- Under the folded cat editor: a preview of your wrapped gift with its icon beside it and its name on one line under them (cut short with … when long), as tall as the Name and Link fields beside it (from the top of Name to the bottom of Link), then radio rows for Icon (two rows of the pixel-art icons, as many as fit the panel's width, ending in a grey square with a + that opens Choose an Icon: every icon in the menu's panel, a little wider, on `hearth` squares, with a Search icons field that filters them by name as you type, No icons match "…" when none do, and Close; picking one closes it. The icon you picked always shows in the rows, taking the last spot if it would be hidden), Wrapping and Ribbon (color swatches; each wrapping comes with its own ribbon, and the bots keep theirs) and Box (each shape, in your wrapping and ribbon). The setup panel fits on one screen without scrolling, down to a 375 by 667 phone: on wide panels (680px and up) the choices sit in a second column, and on phones the icons and boxes draw at 2px a pixel in 34px tiles, swatches are 20px, the preview is 3px a pixel instead of 4px, and each row's label sits beside its choices. A link that isn't a web address outlines the field in `cranberry` with a message under it. The gift starts with the first icon picked, and an empty name goes by the icon's (shown as the Name placeholder), so Start only ever waits on a bad link. It's kept between visits.
- Once a gift is opened, its name links to the real thing wherever the feed names it, in `tinsel`, opening in a new tab.

### Card fan

- After Start, you sit at the table with Waiting for everyone to be ready… at the top, and each cat gets the blue thumbs up tile (the done-trading one) once it has its gift and is ready, yours straight away. As each cat gets ready, its wrapped gift pops into its spot in the middle (growing from small with a little bounce over `duration-unwrap`), and shrinks away again if the cat stops being ready. Once every cat has one, the thumbs go, the gifts make way for the cards, and they come back in the same spots when the game starts.
- Then one face-down card per cat fans out over the rug (no gifts yet): `cranberry` backs with a `tinsel` stripe pattern. Free cards are buttons; a card being grabbed lifts, yours with a `tinsel` edge. A card that's someone's flips to show its number and their cat, and moves in front of them at 85% size, clear of the fan and the other cards; a contested one stays in the fan, face up with a `cranberry` tint and the cats playing for it.
- Each cat's tile shows ? until it has a card, then its number.
- A round that doesn't settle the card says so at the top: "It's a tie! You both threw rock. Throw again for card 2." (or "Still tied!" when only some threw the same), the first part in `tinsel` with a pop.
- When you're in a duel, Rock, Paper and Scissors buttons appear in the bottom bar, their edges pulsing with a `tinsel` glow over `duration-glow` (steady with reduced motion) so it's clear they're what to press.

### Trade phase

- After the final swap, when trading is on. A quiet `hearth` button by Done Trading says what pressing it does: Open to Trade, then Stop Taking Offers once you're open, while the status says you're open to trade. (It names the action rather than toggling a state, since a pressed-looking toggle didn't make closing clear.) An offer to you, or yours waiting on an answer, takes the instruction's place at the top, with Accept and Decline (and how many offers are waiting, when there's more than one) or Withdraw under it, and the Trading ends in countdown on the same row, so the bottom bar keeps its size. The trade button holds the room of its longer label either way, so the bar doesn't shift when it changes. Open cats' tiles show 🤝, in `spruce`; it goes when they stop taking offers. Done Trading marks you done: your tile turns `icicle` blue with a 👍, your trade buttons give way to Rejoin Trading, and the instruction says you're waiting for the others. The round ends when every cat is done. If trading goes quiet for 10 seconds, a 15-second Trading ends in countdown shows under the instruction (any offer, answer or change starts it over), and at zero the round ends. Once only one cat is left trading, a 10-second countdown runs instead; if a cat rejoins, the quiet rule is back.
- Gifts you can offer for glow `spruce`. On your turn, gifts you can open or steal glow `tinsel` (no red for steals): a bright glow round the gift's own shape (no box), brighter still when hovered. Tapping one sends your offer.
- Offers to you and from you are listed under the status: Accept and Decline, or Withdraw. A trade shows 🤝 over both cats; a turned-down offer shows 🙅.

### Bottom bar, instructions and feed

- The bottom bar holds only the emotes (42px, 8px apart), in the middle, and the buttons, once the game is on; there's no bar during setup. Under 64rem the buttons get a centered row of their own under the emotes, only while there are any, so the bar is just the emotes until you need a button; from 64rem they sit at the right, on the same line, with the emotes still in the middle. The table sits above room for the bar at its tallest, and the bar sits at the bottom of it, so the table never resizes as buttons come and go (Done Trading, Rejoin Trading, rock paper scissors). The setup panel lists Icon, Box, Wrapping, then Ribbon, and every cat is drawn 18 pixels wide (short-haired ones with a blank pixel each side), so nothing shifts when you change fur.
- Instructions (whenever it's on you: grab a card, rock paper scissors, your turn, the final swap, trading time, plus Waiting for your turn… while other cats take theirs, until you've opened a gift, since then no turn is coming unless yours is stolen or you get the final swap) sit at the top of the page in `eggnog`, centered, with room for three lines (two, and a countdown under them; on phones 14px with room for five, since they wrap more and an offer adds a row of buttons) and one more while trading, when the circle shrinks a little to make room, clear of the menu button on both sides. They fade out over `duration-fade` once you've done what they asked, staying in place while they fade.
- Everything else (whose turn it is, who's throwing) and the game's history, trade offers, turn-downs and cats finishing trading included, sit in a feed in the bottom right: plain `ash` text with no box, newest first. Three lines show; older ones slide down and fade out where they meet the bar. Hovering or focusing the feed scrolls back through the whole game; touch screens can always swipe it.
- Tapping the feed opens the history up big over the table (below the menu button), at 16px with a History title and a Minimize button that puts it back. While it's open, a countdown that's running shows in its top corner, red and pulsing from 10 seconds like the others.
- When the game ends, the instructions at the top fade out while the circle keeps its size (it keeps trading's extra room above it), so nothing jumps.
- At the end, once the last gift has landed, the prize has popped up and the gifts have shaken, a box comes up over the dimmed table (the menu's panel): what you went home with at 6px a pixel, Game Over!, You went home with the (linked name)!, then Buy This Gift when whoever brought it gave a link, Play Again (back to your cat and gift, in the same room), History Log (opens the big history; Minimize brings the box straight back) and Back to Home (the game's home page). It takes focus once it's up.
- During the game the circle sits between the two, with room for two lines of instructions above (`--er-prompt-height`) and three lines of feed below (`--er-feed-height`).
- Hovering or focusing an emote shows its name over it, including Nudge your gift, even while it's off. Not on touch screens, where a tap would leave it stuck.
- Before Start, the bottom of the setup panel has the hint (what you're bringing, or that the link needs fixing) and Start beside it.

### Menu

- A menu button in the top right corner once the game is on (40px, 36px on phones, in `hearth` with a faint border), its three bars drawn in CSS so they sit exactly in the middle. It opens a small `rug` panel over the dimmed page with four buttons: Resume (the main button), then History Log, Settings and Exit (quiet). The game keeps going while it's open.
- History Log opens the big history. Settings has a Mute History Feed switch (a `spruce` track when on), kept between visits, which hides the feed in the corner; the History Log still has everything. Exit asks Leave the Game? (The others will carry on without you.) with Stay and Leave; Leave goes to the game's home page.

### Emotes

- Five emotes (clap, laugh, gasp, love it, grumpy) in the bottom bar, usable any time after Start. Bots react to steals and opens, and everyone claps at the end. They are emoji for the proof of concept, to be redrawn as pixel art.
- A sixth, Nudge your gift (👉), is on while you hold a gift that isn't frozen: it pushes the gift toward the middle to tempt others into taking it. Now and then the bot with the least appealing gift nudges theirs.

## Exceptions

| Where                                                | Allowed    | Why                                                  |
| ---------------------------------------------------- | ---------- | ---------------------------------------------------- |
| Pixel art in `src/app/elephant-roulette/sprites.tsx` | Raw colors | They are artwork built in code, not interface colors |

## Changelog

- **December 3, 2026 · v0.19:** A home page with demo lobbies as gift tags, a lobby with the host's settings (theme with Other, price, 4 to 10 cats, trading, room color), How to Play, room colors Pine, Midnight and Cocoa, tables of 4 to 10, and gifts in the middle when someone leaves.
- **December 3, 2026 · v0.18:** Ribbon colors, long-haired cats, a ☰ menu (history log, settings, exit), a big history, no site header, Start in the setup panel with a gift always picked, an end-of-game box, centered emotes, tap-to-see gifts on touch screens, arcing gift travel, a Trading Time! banner, a setup panel that fits small phones, and centered phone controls.
- **December 1, 2026 · v0.17:** Gift reveals in the middle, a last-trader countdown, raised corner tiles that go at the end, trade-time hover text and offer counts.
- **December 1, 2026 · v0.16:** Tiles back in the cats' corners, bigger named gifts while trading, offers at the top, hover text on gifts, and periods on instructions.
- **December 1, 2026 · v0.15:** A wider circle with held gifts inside it, name lines with the tiles, a rock paper scissors time limit, Rejoin Trading, and a nudge hand that points at the gift.
- **December 1, 2026 · v0.14:** Fredoka replaces Pixelify Sans.
- **December 1, 2026 · v0.13:** Held gifts go clockwise of their cats, claimed cards no longer overlap, and offers show in the history.
- **December 1, 2026 · v0.12:** Done Trading per cat with 👍 tiles and a quiet-trading countdown, urgent seconds in red, a 5-second card countdown, the end-of-game shake and prize, and a sliding cat drawer.
- **December 1, 2026 · v0.11:** Draw countdown, slow-turn countdown, Waiting for your turn, new trading instructions, and a cat editor that opens downward.
- **December 1, 2026 · v0.10:** Instructions at the top that fade out, a bigger bottom bar, emote names on hover, and a setup panel that fits on one screen.
- **December 1, 2026 · v0.9:** Cat editor folds up, a slimmer bottom bar with only emotes and buttons, and a feed of the game in the bottom right.
- **December 1, 2026 · v0.8:** Offers move onto the rug, the trade button names its action, and gift names wrap in the preview.
- **December 1, 2026 · v0.7:** The card draw is first come, first served; rock paper scissors only for cards grabbed at the same time.
- **December 1, 2026 · v0.6:** Trade phase.
- **December 1, 2026 · v0.5:** Your own gift (name, link, icon, wrapping and box), a card draw with rock paper scissors for the turn order, and nudges.
- **November 30, 2026 · v0.4:** Cat editor and names added.
- **November 30, 2026 · v0.3:** Gift picker added.
- **November 30, 2026 · v0.2:** Gift travel, number draw and emotes added.
- **November 30, 2026 · v0.1:** Initial draft for the proof of concept.
