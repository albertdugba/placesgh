// Renders public/og.png, og-demos.png and og-toilets.png, the previews shown when those pages are shared.
// Run after `data`: pnpm --filter @placesgh/web og
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as fontkit from 'fontkit';
import sharp from 'sharp';
import { decompress } from 'wawoff2';
import { FIGURES } from '../src/lib/demos/toilet-signs';
import { formatCount, formatThousands } from '../src/lib/format';

type Point = [x: number, y: number];

type MapData = {
  origin: [minLng: number, maxLat: number];
  scale: number;
  width: number;
  height: number;
  country: string;
  regions: { d: string }[];
  places: [x: number, y: number, count: number][];
  settlements: Point[];
};

type Query = { city: string; km: number; path: string; at: Point; total: number; points: Point[] };

type Text = { font: fontkit.Font; text: string; x: number; y: number; size: number; fill: string; tracking?: number };

type Copy = { lines: { text: string; fill: string }[]; summary: string; address: string };

type Tooltip = { query: Query; x: number; y: number };

const WIDTH = 1200;
const HEIGHT = 630;
const MARGIN = 64;

const BRAND = '#8ce1b5';
const LAND = '#faf8f2';
const INK = '#171c19';
const FOREST = '#006b3f';
const FOUND = '#e9b949';
const GREEN_BRIGHT = '#3ddc84';

const MAP_HEIGHT = 582;
const MAP_LEFT = 752;
const MAP_TOP = 24;

const GRID = 9;
const SETTLEMENT_WEIGHT = 0.35;
const NEIGHBOUR_WEIGHT = 0.5;

const TIP_PADDING = 18;
const TIP_HEIGHT = 84;

const root = join(import.meta.dirname, '..');

const readJson = (path: string) => JSON.parse(readFileSync(join(root, path), 'utf8'));

async function loadFont(path: string) {
  const file = readFileSync(join(root, 'node_modules/@fontsource-variable', path));

  return fontkit.create(Buffer.from(await decompress(file))) as fontkit.Font;
}

const archivo = await loadFont('archivo/files/archivo-latin-wdth-normal.woff2');
const geistMono = await loadFont('geist-mono/files/geist-mono-latin-wght-normal.woff2');

const headline = archivo.getVariation({ wght: 800, wdth: 78 });
const brand = archivo.getVariation({ wght: 800, wdth: 88 });
const body = archivo.getVariation({ wght: 480, wdth: 100 });
const bold = archivo.getVariation({ wght: 700, wdth: 100 });
const mono = geistMono.getVariation({ wght: 500 });

const scaleOf = ({ font, size }: Pick<Text, 'font' | 'size'>) => size / font.unitsPerEm;

function widthOf(text: Pick<Text, 'font' | 'size' | 'text' | 'tracking'>) {
  const { glyphs, advanceWidth } = text.font.layout(text.text);

  return advanceWidth * scaleOf(text) + glyphs.length * (text.tracking ?? 0);
}

function drawText(text: Text) {
  const scale = scaleOf(text);
  const { glyphs, positions } = text.font.layout(text.text);
  let pen = text.x;

  return glyphs
    .map((glyph, index) => {
      const position = positions[index]!;
      const shape = `<path transform="translate(${pen + position.xOffset * scale} ${text.y}) scale(${scale} ${-scale})" d="${glyph.path.toSVG()}" fill="${text.fill}"/>`;
      pen += position.xAdvance * scale + (text.tracking ?? 0);

      return shape;
    })
    .join('');
}

function toRings(path: string): Point[][] {
  return path
    .split('M')
    .filter((part) => part.trim())
    .map((part) => {
      const numbers = part.match(/-?\d+(\.\d+)?/g)!.map(Number);

      return Array.from(
        { length: Math.floor(numbers.length / 2) },
        (_, index): Point => [numbers[index * 2]!, numbers[index * 2 + 1]!],
      );
    });
}

function crossesEdge([x, y]: Point, [x1, y1]: Point, [x2, y2]: Point) {
  return y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1;
}

function isInside(point: Point, rings: Point[][]) {
  const crossings = rings.flatMap((ring) => ring.filter((corner, index) => crossesEdge(point, corner, ring.at(index - 1)!)));

  return crossings.length % 2 === 1;
}

const cellKey = (column: number, row: number) => `${column},${row}`;

function densityOf(map: MapData) {
  const density = new Map<string, number>();

  const add = (x: number, y: number, weight: number) => {
    const key = cellKey(Math.floor(x / GRID), Math.floor(y / GRID));
    density.set(key, (density.get(key) ?? 0) + weight);
  };

  for (const [x, y, count] of map.places) add(x, y, count);
  for (const [x, y] of map.settlements) add(x, y, SETTLEMENT_WEIGHT);

  return density;
}

const AROUND = [-1, 0, 1].flatMap((column) => [-1, 0, 1].map((row): Point => [column, row]));

function gridDots(map: MapData) {
  const density = densityOf(map);
  const rings = toRings(map.country);
  const columns = Array.from({ length: Math.ceil(map.width / GRID) }, (_, index) => index);
  const rows = Array.from({ length: Math.ceil(map.height / GRID) }, (_, index) => index);

  const dots = columns
    .flatMap((column) => rows.map((row): Point => [column, row]))
    .map(([column, row]) => ({
      at: [(column + 0.5) * GRID, (row + 0.5) * GRID] as Point,
      weight: Math.log1p(
        AROUND.reduce((sum, [x, y]) => sum + (density.get(cellKey(column + x, row + y)) ?? 0) * (x || y ? NEIGHBOUR_WEIGHT : 1), 0),
      ),
    }))
    .filter((dot) => isInside(dot.at, rings));

  const heaviest = Math.max(...dots.map((dot) => dot.weight));

  return dots
    .map(({ at: [x, y], weight }) => {
      const share = weight / heaviest;

      return `<circle cx="${x}" cy="${y}" r="${(1.1 + 2.3 * share).toFixed(2)}" opacity="${(0.3 + 0.65 * share).toFixed(2)}"/>`;
    })
    .join('');
}

const mapScale = (map: MapData) => MAP_HEIGHT / map.height;

function mapLayer(map: MapData, queries: Query[]) {
  const borders = map.regions.map((region) => `<path d="${region.d}"/>`).join('');
  const found = queries
    .flatMap((query) => query.points)
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4"/>`)
    .join('');

  return `<g transform="translate(${MAP_LEFT} ${MAP_TOP}) scale(${mapScale(map)})">
    <path d="${map.country}" fill="${LAND}" stroke="${FOREST}" stroke-width="1.6" stroke-linejoin="round"/>
    <g fill="none" stroke="${FOREST}" stroke-width="0.6" opacity="0.4">${borders}</g>
    <g fill="${FOREST}">${gridDots(map)}</g>
    <g fill="${FOUND}">${found}</g>
  </g>`;
}

function tooltipLayer({ query, x, y }: Tooltip) {
  const left = x + TIP_PADDING;
  const verb = { font: mono, text: 'GET', size: 21 };
  const path = { font: mono, text: query.path, size: 21 };
  const place = { font: body, text: `${query.km} km around ${query.city}`, size: 19 };
  const total = { font: bold, text: `${formatCount(query.total)} results`, size: 19 };
  const pathLeft = left + widthOf(verb) + 12;
  const totalLeft = left + widthOf(place) + 34;
  const right = Math.max(pathLeft + widthOf(path), totalLeft + widthOf(total));

  return `<rect x="${x}" y="${y}" width="${right - x + TIP_PADDING}" height="${TIP_HEIGHT}" rx="12" fill="${INK}"/>
    ${drawText({ ...verb, x: left, y: y + 34, fill: '#fff' })}
    ${drawText({ ...path, x: pathLeft, y: y + 34, fill: FOUND })}
    ${drawText({ ...place, x: left, y: y + 63, fill: '#c5cfc8' })}
    <circle cx="${totalLeft - 14}" cy="${y + 57}" r="4.5" fill="${GREEN_BRIGHT}"/>
    ${drawText({ ...total, x: totalLeft, y: y + 63, fill: '#fff' })}`;
}

function copyLayer({ lines, summary, address }: Copy) {
  const mark = readFileSync(join(root, 'scripts/mark.svg'), 'utf8')
    .replace('<svg ', `<svg x="${MARGIN}" y="54" width="50" height="50" `)
    .replaceAll('currentColor', FOREST);

  return [
    mark,
    drawText({ font: brand, text: 'PlacesGH', x: MARGIN + 64, y: 91, size: 36, fill: FOREST }),
    ...lines.map((line, index) => drawText({ ...line, font: headline, x: MARGIN - 4, y: 236 + index * 98, size: 106, tracking: -2 })),
    drawText({ font: body, text: summary, x: MARGIN, y: 494, size: 31, fill: INK }),
    drawText({ font: mono, text: address, x: MARGIN, y: 570, size: 28, fill: INK }),
  ].join('');
}

async function writeImage(name: string, layers: string[], background = BRAND) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
    <rect width="${WIDTH}" height="${HEIGHT}" fill="${background}"/>
    ${layers.join('')}
  </svg>`;

  await sharp(Buffer.from(svg))
    .png({ compressionLevel: 9 })
    .toFile(join(root, 'public', name));
  console.log(`wrote public/${name}`);
}

function toiletMapLayer(map: MapData, toilets: { lat: number; lng: number }[]) {
  const [minLng, maxLat] = map.origin;
  const dots = toilets
    .map(({ lat, lng }) => `<circle cx="${(lng - minLng) * map.scale}" cy="${(maxLat - lat) * map.scale}" r="5"/>`)
    .join('');

  return `<g transform="translate(${MAP_LEFT} ${MAP_TOP}) scale(${mapScale(map)})">
    <path d="${map.country}" fill="none" stroke="#fff" stroke-opacity="0.45" stroke-width="1.6" stroke-linejoin="round"/>
    <g fill="${BRAND}">${dots}</g>
  </g>`;
}

function toiletSignLayer() {
  const figures = FIGURES.replace('<svg ', `<svg x="${MARGIN}" y="60" width="185" height="170" color="#fff" `);
  const lines = ['Toilet', 'finder'].map((text, index) =>
    drawText({ font: headline, text, x: MARGIN - 6, y: 372 + index * 122, size: 146, tracking: -3, fill: '#fff' }),
  );

  return [figures, ...lines, drawText({ font: mono, text: 'placesgh.dev/toilets', x: MARGIN, y: 572, size: 28, fill: BRAND })].join(
    '',
  );
}

const map: MapData = readJson('src/data/map.json');
const queries: Query[] = readJson('src/data/queries.json');
const queryAt = (city: string) => queries.find((query) => query.city === city)!;

const kumasi = queryAt('Kumasi');
const tamale = queryAt('Tamale');

const HOME_COPY: Copy = {
  lines: [
    { text: "Ghana's places,", fill: FOREST },
    { text: 'in one free', fill: INK },
    { text: 'open API.', fill: INK },
  ],
  summary: `Over ${formatThousands(readJson('src/data/coverage.json').total)} schools, hospitals, banks and more`,
  address: 'placesgh.dev',
};

const DEMOS_COPY: Copy = {
  lines: [
    { text: 'Build', fill: FOREST },
    { text: 'something', fill: INK },
    { text: 'with it.', fill: INK },
  ],
  summary: 'Live demos, with the code to copy',
  address: 'placesgh.dev/demos',
};

const MAP_LAYERS = [
  mapLayer(map, [kumasi, tamale]),
  tooltipLayer({ query: tamale, x: 806, y: 78 }),
  tooltipLayer({ query: kumasi, x: 838, y: 316 }),
];

await writeImage('og.png', [...MAP_LAYERS, copyLayer(HOME_COPY)]);
await writeImage('og-demos.png', [...MAP_LAYERS, copyLayer(DEMOS_COPY)]);
await writeImage('og-toilets.png', [toiletMapLayer(map, readJson('src/data/toilets.json')), toiletSignLayer()], INK);
