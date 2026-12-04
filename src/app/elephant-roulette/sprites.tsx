// Pixel art drawn in code: each sprite is a grid of characters, one per pixel, with a
// color for each character. Drawn as SVG rects so it stays crisp at any size. These
// colors are artwork, not interface (see Exceptions in design/pages/elephant-roulette.md).

import type { CSSProperties } from 'react';
import { COATS, EYES, FURS, MARKINGS, type CatLook } from './cats';
import { DEFAULT_RIBBONS } from './gifts';

type Grid = string[];
type Colors = Record<string, string>;

const OUTLINE = '#1a1220';

export function PixelSprite({
  grid,
  colors,
  overlay,
  className,
}: {
  grid: Grid;
  colors: Colors;
  /** Drawn on top, the same size as `grid`: a cat's accessory. */
  overlay?: { grid: Grid; colors: Colors };
  className?: string;
}) {
  const width = grid[0].length;
  const height = grid.length;
  const rects = [];
  for (const [layer, layerGrid, layerColors] of [
    [0, grid, colors],
    ...(overlay ? [[1, overlay.grid, overlay.colors] as const] : []),
  ] as const) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const fill = layerColors[layerGrid[y]?.[x]];
        if (fill)
          rects.push(
            <rect key={`${layer}:${x},${y}`} x={x} y={y} width={1.02} height={1.02} fill={fill} />
          );
      }
    }
  }
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={className}
      style={{ '--er-w': width } as CSSProperties}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {rects}
    </svg>
  );
}

// A sitting cat, facing out. f fur, l muzzle and belly, s stripes, e eyes, w eye shine,
// p nose and inner ears, o outline
const CAT: Grid = [
  '..o..........o..',
  '.ofo........ofo.',
  '.opfo......ofpo.',
  '.offffffffffffo.',
  'offffsfssfsffffo',
  'offeeffffffeeffo',
  'offewffffffewffo',
  'offffllppllffffo',
  'offfllllllllfffo',
  '.offfllllllfffo.',
  '..offffffffffo..',
  '.offffllllffffo.',
  'offffllllllffffo',
  'offffllllllffffo',
  'offffllllllffffo',
  '.oooooooooooooo.',
];

// A long-haired cat, two pixels wider: tufts in its ears, a ruff that pokes out past
// its cheeks, a fluffy bib and tufts down its sides
const LONG_HAIR_CAT: Grid = [
  '...o..........o...',
  '..ofo........ofo..',
  '..oplo......olpo..',
  '..offffffffffffo..',
  '.offffsfssfsffffo.',
  '.offeeffffffeeffo.',
  '.offewffffffewffo.',
  '.offffllppllffffo.',
  'offffllllllllffffo',
  'foffllllllllllffof',
  '.offllllllllllffo.',
  '..offllllllllffo..',
  '.offffllllllffffo.',
  'ofoffllllllllffofo',
  '.offffllllllffffo.',
  '..oooooooooooooo..',
];

/** A grid drawn 16 pixels wide, padded with a blank pixel each side to the long-haired
    cat's 18. Every cat is drawn 18 wide, so a box holding a cat stays the same size
    whichever fur it has. */
const widen = (grid: Grid): Grid => grid.map((row) => `.${row}.`);
const SHORT_HAIR_CAT = widen(CAT);

// Accessories, drawn over the cat on the same 16 by 16 grid
const BLANK = '................';
const ACCESSORY_ART: ({ grid: Grid; colors: Colors } | null)[] = [
  null,
  // Santa hat, pom-pom over the right ear
  {
    grid: ['........rrrrr...', '......rrrrrrrww.', '....rrrrrrrr.ww.', '..wwwwwwwwwwww..'],
    colors: { r: '#d6455d', w: '#fff3dc' },
  },
  // Bow on the left ear
  {
    grid: ['kk.kk...........', 'kkdkk...........', 'k...k...........'],
    colors: { k: '#ef7a8c', d: '#c2506a' },
  },
  // Scarf with a hanging end
  {
    grid: [
      ...Array(10).fill(BLANK),
      '..ssssssssssss..',
      '..tttttttttttt..',
      '..........ss....',
      '..........tt....',
    ],
    colors: { s: '#3e9e6e', t: '#2f7a4c' },
  },
  // Collar with a bell
  {
    grid: [...Array(10).fill(BLANK), '..cccccccccccc..', '.......bb.......'],
    colors: { c: '#d6455d', b: '#f4c95d' },
  },
];

export function Cat({ look, className }: { look: CatLook; className?: string }) {
  const coat = COATS[look.coat] ?? COATS[0];
  const tuxedo = MARKINGS[look.markings] === 'Tuxedo';
  const tabby = MARKINGS[look.markings] === 'Tabby';
  const accessory = ACCESSORY_ART[look.accessory];
  const long = FURS[look.fur] === 'Long';
  return (
    <PixelSprite
      grid={long ? LONG_HAIR_CAT : SHORT_HAIR_CAT}
      className={className}
      overlay={accessory ? { ...accessory, grid: widen(accessory.grid) } : undefined}
      colors={{
        o: OUTLINE,
        f: coat.fur,
        l: tuxedo ? '#f4f1ec' : coat.light,
        s: tabby ? coat.dark : coat.fur,
        e: (EYES[look.eyes] ?? EYES[0]).color,
        w: '#ffffff',
        p: '#f29bb0',
      }}
    />
  );
}

// Wrapped boxes in different shapes and sizes. w wrap, h wrap shine, r ribbon, o outline
export const SHAPES: Grid[] = [
  // Square box
  [
    '...rr..rr...',
    '..r..rr..r..',
    '...rrrrrr...',
    'ooooorrooooo',
    'owwwwrrwwwwo',
    'orrrrrrrrrro',
    'ooooorrooooo',
    '.owwwrrwwwo.',
    '.ohwwrrwwwo.',
    '.owwwrrwwwo.',
    '.owwwrrwwwo.',
    '.oooorroooo.',
  ],
  // Tall box
  [
    '..r....r..',
    '...r..r...',
    '....rr....',
    'oooorroooo',
    'owwwrrwwwo',
    'oooorroooo',
    '.owwrrwwo.',
    '.ohwrrwwo.',
    '.owwrrwwo.',
    '.orrrrrro.',
    '.owwrrwwo.',
    '.owwrrwwo.',
    '.owwrrwwo.',
    '.owwrrwwo.',
    '.oooooooo.',
  ],
  // Long flat box
  [
    '......r..r......',
    '.......rr.......',
    'ooooooorrooooooo',
    'owwwwwwrrwwwwwwo',
    'orrrrrrrrrrrrrro',
    'ohwwwwwrrwwwwwwo',
    'owwwwwwrrwwwwwwo',
    'owwwwwwrrwwwwwwo',
    'oooooooooooooooo',
  ],
  // Little cube
  [
    '..r...r..',
    '...rrr...',
    'ooooroooo',
    'owwwrwwwo',
    'orrrrrrro',
    'ohwwrwwwo',
    'owwwrwwwo',
    'owwwrwwwo',
    'ooooooooo',
  ],
  // Round hatbox
  [
    '......r......',
    '.....rrr.....',
    '...ooooooo...',
    '.oowwwrwwwoo.',
    'owwwwwrwwwwwo',
    'oowwwwrwwwwoo',
    'orrrrrrrrrrro',
    'ohwwwwrwwwwwo',
    'owwwwwrwwwwwo',
    'owwwwwrwwwwwo',
    '.oowwwrwwwoo.',
    '...ooooooo...',
  ],
  // Gift bag
  [
    '...rrrrr...',
    '..r.....r..',
    '..r.....r..',
    'ooooooooooo',
    'owwwwwwwwwo',
    'ohwwwwwwwwo',
    'owwwwwwwwwo',
    'owwwrrrwwwo',
    'owwwrrrwwwo',
    'owwwwwwwwwo',
    'owwwwwwwwwo',
    'owwwwwwwwwo',
    'owwwwwwwwwo',
    'ooooooooooo',
  ],
];

/** The names of `SHAPES`, in order, for the gift picker. */
export const SHAPE_NAMES = ['Square', 'Tall', 'Long', 'Cube', 'Hatbox', 'Bag'];

/** Wrapping papers. As many as `WRAP_COLORS` in gifts.ts. */
export const WRAPS: { name: string; wrap: string; shine: string }[] = [
  { name: 'Cranberry', wrap: '#d6455d', shine: '#ef7a8c' },
  { name: 'Spruce', wrap: '#3e9e6e', shine: '#6cc596' },
  { name: 'Icicle', wrap: '#8fd3f4', shine: '#c9ecfb' },
  { name: 'Tinsel', wrap: '#f4c95d', shine: '#fbe3a1' },
  { name: 'Grape', wrap: '#7a5bd1', shine: '#a68cf0' },
  { name: 'Eggnog', wrap: '#fff3dc', shine: '#ffffff' },
  { name: 'Tangerine', wrap: '#e8913a', shine: '#f5b878' },
];

/** Ribbon colors. As many as `RIBBON_COLORS` in gifts.ts; each wrapping comes with one
    (`DEFAULT_RIBBONS`), and whoever brings a gift can pick another. */
export const RIBBONS: { name: string; color: string }[] = [
  { name: 'Gold', color: '#f4c95d' },
  { name: 'Snow', color: '#fff3dc' },
  { name: 'Cranberry', color: '#d6455d' },
  { name: 'Spruce', color: '#3e9e6e' },
  { name: 'Icicle', color: '#8fd3f4' },
  { name: 'Grape', color: '#7a5bd1' },
];

export function WrappedGift({
  wrap,
  ribbon = DEFAULT_RIBBONS[wrap % WRAPS.length],
  shape,
  className,
}: {
  wrap: number;
  ribbon?: number;
  shape: number;
  className?: string;
}) {
  const w = WRAPS[wrap % WRAPS.length];
  const r = RIBBONS[ribbon % RIBBONS.length];
  return (
    <PixelSprite
      grid={SHAPES[shape % SHAPES.length]}
      className={className}
      colors={{ o: OUTLINE, w: w.wrap, h: w.shine, r: r.color }}
    />
  );
}

const ITEM_SPRITES: Record<string, { grid: Grid; colors: Colors }> = {
  duck: {
    grid: [
      '............',
      '....yyy.....',
      '...yyyyy....',
      '...yykyyoo..',
      '...yyyyyoo..',
      '....yyy.....',
      '.yy.yyyy....',
      'yyyyyyyyyy..',
      'yyyyyyyyyyy.',
      '.yyyyyyyyy..',
      '..yyyyyyy...',
      '............',
    ],
    colors: { y: '#f7d046', o: '#e8913a', k: OUTLINE },
  },
  globe: {
    grid: [
      '....gggg....',
      '..gggsgggg..',
      '.ggsggggsgg.',
      '.gggggtgggg.',
      'gggggtttgggg',
      'ggsgtttttggg',
      'gggggtttgsgg',
      '.ggggwwwggg.',
      '..wwwwwwww..',
      '..bbbbbbbb..',
      '.bbbbbbbbbb.',
      '............',
    ],
    colors: { g: '#bfe6f7', s: '#ffffff', t: '#3e9e6e', w: '#f2f6fa', b: '#7a4a32' },
  },
  cactus: {
    grid: [
      '.....f......',
      '....ccc.....',
      '....cdc..c..',
      '.c..ccc..c..',
      '.c..cdc.cc..',
      '.cc.ccc.c...',
      '..cccdccc...',
      '....ccc.....',
      '..pppppppp..',
      '...pppppp...',
      '...pppppp...',
      '....pppp....',
    ],
    colors: { c: '#5cb87a', d: '#2f7a4c', f: '#f29bb0', p: '#c8643c' },
  },
  lava: {
    grid: [
      '.....mm.....',
      '....mmmm....',
      '....llll....',
      '...llbbll...',
      '...lbbbll...',
      '...llllll...',
      '..lllllbll..',
      '..llllbbll..',
      '..lbblllll..',
      '...mmmmmm...',
      '..mmmmmmmm..',
      '.mmmmmmmmmm.',
    ],
    colors: { m: '#9aa0b0', l: '#7a5bd1', b: '#ff8a4c' },
  },
  mug: {
    grid: [
      '...s..s.....',
      '....s..s....',
      '...s..s.....',
      '.wwwwwwww...',
      '.wccccccw...',
      '.wwwwwwwwww.',
      '.wrrrrrrw.w.',
      '.wrrrrrrw.w.',
      '.wwwwwwwwww.',
      '.wwwwwwww...',
      '..wwwwww....',
      '............',
    ],
    colors: { s: '#d9dce6', w: '#fff3dc', c: '#6b4a3a', r: '#d6455d' },
  },
  sock: {
    grid: [
      '...wwwww....',
      '...rrrrr....',
      '...wwwww....',
      '...rrrrr....',
      '...rrrrr....',
      '...rrgrr....',
      '...rrrrr....',
      '...rrrrrr...',
      '...rrrrrrrr.',
      '...rrrrrrrww',
      '....rrrrrww.',
      '............',
    ],
    colors: { w: '#ffffff', r: '#d6455d', g: '#3e9e6e' },
  },
  disco: {
    grid: [
      '.....c......',
      '.....c......',
      '....dsds....',
      '...sdsdsd...',
      '..sdhdsdsd..',
      '..dsdsdsds..',
      '..sdsdsdsd..',
      '..dsdsdsds..',
      '...dsdsds...',
      '....sdsd....',
      '............',
      '............',
    ],
    colors: { c: '#9aa0b0', s: '#e4e8f0', d: '#8fa0bf', h: '#ffffff' },
  },
  yarn: {
    grid: [
      '............',
      '....yyyy....',
      '..yydyyyyy..',
      '.yyyydyyyyy.',
      '.ydyyydyyyy.',
      'yyydyyydyyyy',
      'yyyydyyydyyy',
      '.yyyydyyydy.',
      '.yyyyydyyyy.',
      '..yyyyyydy..',
      '....yyyy..dd',
      '...........d',
    ],
    colors: { y: '#ef7a8c', d: '#c2506a' },
  },
  fish: {
    grid: [
      '............',
      '....ff......',
      '...bbbb....f',
      '..bbbbbb..ff',
      '.bkbbbbbbbff',
      'bbbbbbbbbbf.',
      'blllllllbbff',
      '.lllllllbbff',
      '..llllll..f.',
      '....ff......',
      '............',
      '............',
    ],
    colors: { b: '#5aa9e6', l: '#cfe8fb', k: OUTLINE, f: '#3b7fc0' },
  },
  candle: {
    grid: [
      '.....o......',
      '....ofo.....',
      '....ofo.....',
      '.....k......',
      '..jjjjjjjj..',
      '..jwwwwwwj..',
      '..jwwwwwwj..',
      '..jrrrrrrj..',
      '..jrrrrrrj..',
      '..jwwwwwwj..',
      '..jjjjjjjj..',
      '............',
    ],
    colors: { o: '#ff8a4c', f: '#f7d046', k: '#33303a', j: '#9aa0b0', w: '#fff3dc', r: '#3e9e6e' },
  },
  hat: {
    grid: [
      '............',
      '............',
      '...hhhhhh...',
      '...hshhhh...',
      '...hshhhh...',
      '...hhhhhh...',
      '...hhhhhh...',
      '...bbbbbb...',
      '...hhhhhh...',
      '.hhhhhhhhhh.',
      '............',
      '............',
    ],
    colors: { h: '#5b4fa8', s: '#8577d6', b: '#d6455d' },
  },
  mouse: {
    grid: [
      '............',
      '............',
      '............',
      '....gg......',
      '...pggg.....',
      '..ggggggg...',
      '.kgggggggg..',
      'pggggggggg.t',
      '.gggggggg.t.',
      '..g....g.t..',
      '........t...',
      '............',
    ],
    colors: { g: '#9aa0b0', p: '#f29bb0', t: '#f29bb0', k: OUTLINE },
  }, // Sports
  trophy: {
    grid: [
      '..yyyyyyyy..',
      'yyyyyyyyyyyy',
      'y.yysyyyyy.y',
      'y.yysyyyyy.y',
      '.yyysyyyyyy.',
      '..yyyyyyyd..',
      '...yyyyyd...',
      '.....yd.....',
      '.....yd.....',
      '....yyyd....',
      '..bbbbbbbb..',
      '..bbbbbbbb..',
    ],
    colors: { y: '#f4c95d', d: '#c99a2e', s: '#fff3dc', b: '#7a4a32' },
  },
  medal: {
    grid: [
      '.rr......bb.',
      '..rr....bb..',
      '...rr..bb...',
      '....rrbb....',
      '....yyyy....',
      '...yyyyyy...',
      '..yysyyyyd..',
      '..ysyyyyyd..',
      '..yyyyyyyd..',
      '..yyyyyydd..',
      '...ydddddd..',
      '....dddd....',
    ],
    colors: { r: '#d6455d', b: '#6fb7ff', y: '#f4c95d', d: '#c99a2e', s: '#fff3dc' },
  },
  dumbbell: {
    grid: [
      '............',
      '............',
      '............',
      '.gg......gg.',
      'gggg....gggg',
      'ggggmmmmgggg',
      'ggggmmmmgggg',
      'gggg....gggg',
      '.gg......gg.',
      '............',
      '............',
      '............',
    ],
    colors: { g: '#5a5f73', m: '#c9cdd8' },
  },
  // Art
  palette: {
    grid: [
      '............',
      '...tttttt...',
      '..ttrrttbbt.',
      '.tttrrttbbtt',
      '.ttttttttttt',
      '.tyyttt..ttt',
      '.tyyttt..tt.',
      '.ttttttttt..',
      '..tggttpptt.',
      '..tggttppt..',
      '...tttttt...',
      '............',
    ],
    colors: { t: '#e3b98a', r: '#d6455d', b: '#6fb7ff', y: '#f4c95d', g: '#5cb87a', p: '#a98be8' },
  },
  brush: {
    grid: [
      '..........hh',
      '.........hhh',
      '........hhh.',
      '.......hhh..',
      '......hhh...',
      '.....fff....',
      '....fff.....',
      '...ppp......',
      '..ppp.......',
      '.ppp........',
      '.pp.........',
      'p...........',
    ],
    colors: { h: '#c8643c', f: '#c9cdd8', p: '#5b8def' },
  },
  crayon: {
    grid: [
      '.....rr.....',
      '....rrrr....',
      '...rrrrrr...',
      '...wwwwww...',
      '...rrrrrr...',
      '...rrrrrr...',
      '...rrrrrr...',
      '...rrrrrr...',
      '...rrrrrr...',
      '...rrrrrr...',
      '...wwwwww...',
      '...rrrrrr...',
    ],
    colors: { r: '#ef7a8c', w: '#fff3dc' },
  },
  // Travel
  suitcase: {
    grid: [
      '............',
      '....hhhh....',
      '....h..h....',
      '.bbbbbbbbbb.',
      '.bbsbbbbsbb.',
      '.bbsbbbbsbb.',
      '.bbsbbbbsbb.',
      '.bbsbbbbsbb.',
      '.bbsbbbbsbb.',
      '.bbbbbbbbbb.',
      '..k......k..',
      '............',
    ],
    colors: { h: '#4f2d1d', b: '#3e9e6e', s: '#f4c95d', k: '#33303a' },
  },
  plane: {
    grid: [
      '............',
      '............',
      '.t..........',
      '.tt.........',
      '.ttt........',
      '.wwwwwwwwww.',
      'wwbwbwbwbwwr',
      '.wwwwwwwwww.',
      '.....ww.....',
      '....ww......',
      '...ww.......',
      '............',
    ],
    colors: { t: '#d6455d', w: '#f2f6fa', b: '#6fb7ff', r: '#d6455d' },
  },
  camera: {
    grid: [
      '............',
      '............',
      '...kkk......',
      '.kkkkkkkkkk.',
      '.kkkggggkrk.',
      '.kkgllllgkk.',
      '.kkglwllgkk.',
      '.kkgllllgkk.',
      '.kkkggggkkk.',
      '.kkkkkkkkkk.',
      '............',
      '............',
    ],
    colors: { k: '#4a4652', g: '#9aa0b0', l: '#6fb7ff', w: '#ffffff', r: '#d6455d' },
  },
};

export function GiftItemSprite({ sprite, className }: { sprite: string; className?: string }) {
  const art = ITEM_SPRITES[sprite];
  return <PixelSprite grid={art.grid} colors={art.colors} className={className} />;
}
