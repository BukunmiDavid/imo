// Generates the ìmọ̀ brand raster assets from a single vector definition.
// Run: node tools/pipeline/make-brand-assets.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const assets = path.join(root, 'assets');

const NAVY = '#23235A';
const NAVY_DEEP = '#1A1A46';

/** The coral tile with an open book and an amber bookmark. */
function mark({ size = 1024, tile = 520, monochrome = false } = {}) {
  const c = size / 2;
  const s = tile / 520; // scale relative to the 520 design grid
  const page = monochrome ? '#FFFFFF' : '#FFFFFF';
  const spine = monochrome ? '#FFFFFF' : '#F2B44C';
  const ribbon = monochrome ? '#FFFFFF' : '#F2B44C';
  const fill = monochrome ? '#FFFFFF' : 'url(#coral)';
  const shine = monochrome ? 'none' : 'rgba(255,255,255,0.22)';

  return `
  <g transform="translate(${c} ${c}) scale(${s})">
    <rect x="-260" y="-260" width="520" height="520" rx="150" fill="${fill}"/>
    <rect x="-242" y="-242" width="484" height="484" rx="136" fill="none" stroke="${shine}" stroke-width="8"/>
    <path d="M -168 -92 Q -84 -128 0 -92 L 0 120 Q -84 86 -168 120 Z" fill="${page}"/>
    <path d="M 168 -92 Q 84 -128 0 -92 L 0 120 Q 84 86 168 120 Z" fill="${page}"/>
    <rect x="-10" y="-112" width="20" height="238" rx="10" fill="${spine}"/>
    <path d="M 70 -92 h 48 v 118 l -24 -21 l -24 21 Z" fill="${ribbon}"/>
  </g>`;
}

function svg({ size = 1024, background = null, rounded = 0, content = '' } = {}) {
  const defs = `
    <defs>
      <linearGradient id="coral" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#FF6A5E"/>
        <stop offset="0.55" stop-color="#E84A3F"/>
        <stop offset="1" stop-color="#C92F28"/>
      </linearGradient>
    </defs>`;
  const bg = background
    ? `<rect width="${size}" height="${size}" rx="${rounded}" fill="${background}"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${defs}${bg}${content}</svg>`;
}

async function render(svgString, file, size) {
  const out = path.join(assets, file);
  await sharp(Buffer.from(svgString), { density: 384 })
    .resize(size, size)
    .png()
    .toFile(out);
  console.log(`wrote ${path.relative(root, out)}`);
}

const base = 1024;

// Main app icon: navy field, full-bleed coral mark.
await render(
  svg({
    size: base,
    background: NAVY,
    content: `
      <defs>
        <radialGradient id="glow" cx="0.5" cy="0.28" r="0.72">
          <stop offset="0" stop-color="#35357A"/>
          <stop offset="1" stop-color="${NAVY_DEEP}"/>
        </radialGradient>
      </defs>
      <rect width="${base}" height="${base}" fill="url(#glow)"/>
      ${mark({ size: base, tile: 640 })}
    `,
  }),
  'icon.png',
  base,
);

// Adaptive foreground: transparent, mark kept inside the 66% safe circle.
await render(
  svg({
    size: base,
    content: mark({ size: base, tile: 540 }),
  }),
  'android-icon-foreground.png',
  base,
);

// Adaptive background: plain navy, matching the brand.
await render(
  svg({
    size: base,
    background: NAVY,
    content: `<rect width="${base}" height="${base}" fill="${NAVY_DEEP}"/>`,
  }),
  'android-icon-background.png',
  base,
);

// Monochrome adaptive layer: single-colour silhouette on transparency.
await render(
  svg({
    size: base,
    content: mark({ size: base, tile: 540, monochrome: true }),
  }),
  'android-icon-monochrome.png',
  base,
);

// Splash: transparent mark so the configured navy background shows through.
await render(
  svg({
    size: 512,
    content: mark({ size: 512, tile: 440 }),
  }),
  'splash-icon.png',
  512,
);

// Favicon: navy rounded tile with the mark.
await render(
  svg({
    size: 64,
    background: NAVY,
    rounded: 14,
    content: mark({ size: 64, tile: 52 }),
  }),
  'favicon.png',
  64,
);

console.log('brand assets ready');
