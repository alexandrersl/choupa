import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import satori from 'satori';
import sharp from 'sharp';
import logoSvg from '../public/logo.svg?raw';
import type { CardSide, MatchCard } from './share-card.ts';

export const IMAGE_WIDTH = 1200;
export const IMAGE_HEIGHT = 630;

const INK = '#141416';
const MUTED = '#6a6a74';
const FILL = '#ececef';
const LINE = '#e4e4e8';

// Satori reads woff, not woff2 nor variable fonts: hence the static Geist files.
const require = createRequire(import.meta.url);
const font = (weight: 400 | 600 | 700) => ({
  name: 'Geist',
  weight,
  style: 'normal' as const,
  data: readFileSync(require.resolve(`@fontsource/geist/files/geist-latin-${weight}-normal.woff`)),
});

let assets: Promise<{ fonts: ReturnType<typeof font>[]; logo: string }> | null = null;
function loadAssets() {
  assets ??= sharp(Buffer.from(logoSvg))
    .resize(128)
    .png()
    .toBuffer()
    .then((png) => ({ fonts: [font(400), font(600), font(700)], logo: `data:image/png;base64,${png.toString('base64')}` }));
  return assets;
}

interface Node {
  type: string;
  props: { style?: Record<string, string | number>; children?: (Node | string)[] | Node | string; [key: string]: unknown };
}

const el = (type: string, style: Record<string, string | number>, children: (Node | string | null | false)[] = []): Node => ({
  type,
  props: { style: { display: 'flex', ...style }, children: children.filter((c): c is Node | string => c !== null && c !== false) },
});

function teamRow(side: CardSide): Node {
  const colour = side.lost ? MUTED : INK;
  return el('div', { alignItems: 'center', gap: 32, height: 128 }, [
    el(
      'div',
      {
        width: 104,
        height: 104,
        borderRadius: 26,
        alignItems: 'center',
        justifyContent: 'center',
        background: `hsl(${side.hue}, 85%, 94%)`,
        color: `hsl(${side.hue}, 60%, 30%)`,
        fontSize: 38,
        fontWeight: 700,
      },
      [side.badge],
    ),
    el('div', { flex: 1, alignItems: 'center', gap: 20, minWidth: 0 }, [
      el('div', { fontSize: 56, fontWeight: 600, color: colour, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }, [side.name]),
      side.forfeit && el('div', { fontSize: 26, fontWeight: 600, color: MUTED, background: FILL, borderRadius: 12, padding: '6px 16px' }, ['Forfait']),
    ]),
    side.sets !== null && el('div', { fontSize: 104, fontWeight: 700, color: colour, width: 90, justifyContent: 'flex-end' }, [String(side.sets)]),
  ]);
}

function footer(card: MatchCard): Node {
  const status = el('div', { fontSize: 30, fontWeight: 600, color: MUTED, flex: 'none' }, [card.status]);
  if (card.sets.length > 0) {
    return el('div', { alignItems: 'center', justifyContent: 'space-between', gap: 24 }, [
      el(
        'div',
        { gap: 12 },
        card.sets.map((set) => el('div', { fontSize: 32, fontWeight: 600, color: INK, background: FILL, borderRadius: 14, padding: '10px 18px' }, [set])),
      ),
      status,
    ]);
  }
  const [first, ...rest] = card.lines;
  return el('div', { alignItems: 'flex-end', justifyContent: 'space-between', gap: 32 }, [
    el('div', { flexDirection: 'column', gap: 6, minWidth: 0, flex: 1 }, [
      first !== undefined && el('div', { fontSize: 36, fontWeight: 600, color: INK }, [first]),
      ...rest.map((line) => el('div', { fontSize: 30, color: MUTED, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }, [line])),
    ]),
    status,
  ]);
}

/** Preview image of a match page, shown by messaging apps and networks under a shared link. */
export async function matchImage(card: MatchCard): Promise<Buffer> {
  const { fonts, logo } = await loadAssets();
  const tree = el(
    'div',
    { width: IMAGE_WIDTH, height: IMAGE_HEIGHT, boxSizing: 'border-box', flexDirection: 'column', justifyContent: 'space-between', padding: '48px 56px', background: '#f6f6f7', fontFamily: 'Geist', color: INK },
    [
      el('div', { alignItems: 'center', justifyContent: 'space-between' }, [
        el('div', { alignItems: 'center', gap: 18 }, [
          { type: 'img', props: { src: logo, width: 60, height: 60 } },
          el('div', { fontSize: 30, fontWeight: 600 }, ['Volley 37 UFOLEP-FSGT']),
        ]),
        el('div', { fontSize: 30, color: MUTED }, [card.context]),
      ]),
      el('div', { flexDirection: 'column', background: '#ffffff', borderRadius: 32, padding: '16px 40px' }, [
        teamRow(card.home),
        el('div', { height: 2, background: LINE }),
        teamRow(card.away),
      ]),
      footer(card),
    ],
  );
  // Satori's own element type is React's; plain objects of the same shape are what it reads.
  const svg = await satori(tree as unknown as Parameters<typeof satori>[0], { width: IMAGE_WIDTH, height: IMAGE_HEIGHT, fonts });
  return sharp(Buffer.from(svg)).png({ palette: true }).toBuffer();
}
