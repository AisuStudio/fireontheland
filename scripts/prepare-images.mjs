#!/usr/bin/env node
// Pulls every image the site needs out of two local sources and writes them,
// re-encoded and scaled for the web, to assets/img/.
//
//   1. the Squarespace archive of aisu.studio   (~/Documents/Claude/Design/scrape)
//   2. the BCS-24 grant application PDF          (Creative Cloud Files/Fire/_Concepts/BCS 24)
//
// Why re-encode rather than copy: Squarespace served most files as WebP behind a
// .jpg/.png extension. Copying them keeps the wrong container and some browsers
// choke on it. `sips` decodes what is actually there and writes a real JPEG.
//
// Run once locally; only the results under assets/img/ get committed.
// Usage: node scripts/prepare-images.mjs

import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { inflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, join, basename } from 'node:path';
import { homedir } from 'node:os';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const OUT = join(ROOT, 'assets', 'img');
const ARCHIVE = join(homedir(), 'Documents/Claude/Design/scrape/assets/images');
const CC = join(homedir(), 'Creative Cloud Files  amen@dominikheilig.com 19287D445361A2480A490D4D@AdobeID/Fire');
const ANTRAG = join(CC, '_Concepts/BCS 24/FOTL_Antrag.pdf');
const SMC = join(CC, 'FOTL Exhibition/MARKETING/_FOTL_SMC');
const TMP = join(ROOT, '.tmp-images');

// ---------------------------------------------------------------- helpers

function size(src) {
  const out = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', src]).toString();
  return {
    w: Number(out.match(/pixelWidth:\s*(\d+)/)[1]),
    h: Number(out.match(/pixelHeight:\s*(\d+)/)[1])
  };
}

// never enlarge: a 600px source blown up to 1100 is bigger on disk and softer on screen
function convert(src, dest, maxEdge, quality = 78) {
  mkdirSync(dirname(dest), { recursive: true });
  const { w, h } = size(src);
  const edge = Math.min(maxEdge, Math.max(w, h));
  execFileSync('sips', [
    '-s', 'format', 'jpeg',
    '-s', 'formatOptions', String(quality),
    '-Z', String(edge),
    src, '--out', dest
  ], { stdio: 'ignore' });
}

// square-crop first, so portraits stay portraits and don't letterbox in the grid
function square(src, dest, edge, quality = 80) {
  mkdirSync(dirname(dest), { recursive: true });
  const { w, h } = size(src);
  const side = Math.min(w, h);
  execFileSync('sips', [
    '-s', 'format', 'jpeg',
    '-s', 'formatOptions', String(quality),
    '-c', String(side), String(side),
    '-Z', String(Math.min(edge, side)),
    src, '--out', dest
  ], { stdio: 'ignore' });
}

// A poster frame for the promo video. macOS can render one without ffmpeg.
function posterFrame(src, dest, maxEdge) {
  mkdirSync(TMP, { recursive: true });
  execFileSync('qlmanage', ['-t', '-s', '1600', '-o', TMP, src], { stdio: 'ignore' });
  const png = join(TMP, basename(src) + '.png');
  if (!existsSync(png)) throw new Error('no thumbnail for ' + src);
  convert(png, dest, maxEdge);
}

// The application PDF has no text layer worth mining, but every photo and every
// watercolour sits in it as a plain JPEG. Walk the raw file and write them out in
// document order, which is what the manifest below refers to.
function unpackAntrag() {
  if (!existsSync(ANTRAG)) {
    console.warn(`! ${ANTRAG} not found — skipping every pdf:* entry`);
    return 0;
  }
  mkdirSync(TMP, { recursive: true });
  const buf = readFileSync(ANTRAG);
  let n = 0, at = 0;
  for (;;) {
    const s = buf.indexOf('stream', at);
    if (s < 0) break;
    let p = s + 6;
    while (buf[p] === 0x0d || buf[p] === 0x0a) p++;
    const e = buf.indexOf('endstream', p);
    at = s + 6;
    if (e < 0) continue;
    if (buf[p] === 0xff && buf[p + 1] === 0xd8) {          // JPEG SOI
      n++;
      writeFileSync(join(TMP, `img${String(n).padStart(3, '0')}.jpg`), buf.subarray(p, e));
      at = e;
    }
  }
  return n;
}

// ---------------------------------------------------------------- manifest
// "pdf:NNN" = the Nth JPEG in FOTL_Antrag.pdf, everything else = archive filename.
// mode: w<n> long edge, s<n> square, raw = byte copy (animation).

const JOBS = [
  // cover art
  ['_BT_FOTL_Cover_MU_teal-8c49bea2.png', 'cover-teal.jpg', 'w1400'],

  // team portraits
  ['oliver-42eabd93.jpg',            'team/oliver.jpg',   's600'],
  ['Dom_2-b0b3a21d.jpg',             'team/dom.jpg',      's600'],
  ['BT-Dieter-Study-4-6abe2a18.jpg', 'team/dieter.jpg',   's600'],
  ['Jonathan-Portrait-b22c2cb6.jpg', 'team/jonathan.jpg', 's600'],

  // reading sample
  ['BT_Storyboard_03_18x25_2-923e4eb5.jpg',  'novel/storyboard-1.jpg', 'w1100'],
  ['BT_Storyboard_03_18x25_23-28b9fb80.jpg', 'novel/storyboard-2.jpg', 'w1100'],
  ['BT_Storyboard_03_18x25_24-794a98f8.jpg', 'novel/storyboard-3.jpg', 'w1100'],
  ['BT_Storyboard_03_18x25_25-0d2b910c.jpg', 'novel/storyboard-4.jpg', 'w1100'],

  // the four research-trip photos that stay on /about
  ['SAM_3458-271aab79.JPG', 'novel/photo-1.jpg', 'w1100'],
  ['SAM_3635-372af669.JPG', 'novel/photo-2.jpg', 'w1100'],
  ['SAM_3774-b793a073.JPG', 'novel/photo-3.jpg', 'w1100'],
  ['SAM_3603-eb00661d.JPG', 'novel/photo-4.jpg', 'w1100'],

  // --- trip post: photographs
  ['IMG_4561-d762bfbf.jpeg', 'trip/departure.jpg',  'w1100'],
  ['IMG_4687-191ead97.jpeg', 'trip/plane.jpg',      'w1100'],
  ['pdf:014',                'trip/yellowknife.jpg','w1100'],
  ['pdf:023',                'trip/crew.jpg',       'w1100'],
  ['pdf:021',                'trip/main-tent.jpg',  'w1100'],
  ['pdf:022',                'trip/inside-tent.jpg','w1100'],
  ['pdf:016',                'trip/desk-work.jpg',  'w1100'],
  ['pdf:015',                'trip/after-fire.jpg', 'w1100'],
  ['SAM_3725-8cf2072e.JPG',  'trip/burnt-shed.jpg', 'w1100'],
  ['pdf:020',                'trip/propane.jpg',    'w1100'],
  ['pdf:017',                'trip/tower-build.jpg','w1100'],
  ['pdf:024',                'trip/tower-done.jpg', 'w1100'],
  ['pdf:013',                'trip/snowmobile.jpg', 'w1100'],
  ['pdf:025',                'trip/burnt-forest.jpg','w1100'],
  ['SAM_3494-38f79747.JPG',  'trip/camp.jpg',       'w1100'],

  // --- trip post: sketchbook
  ['pdf:042', 'trip/sk-montreal.jpg',     'w1100'],
  ['pdf:038', 'trip/sk-yzf.jpg',          'w1100'],
  ['pdf:040', 'trip/sk-fort-simpson.jpg', 'w1100'],
  ['pdf:039', 'trip/sk-portrait-1.jpg',   'w1100'],
  ['pdf:041', 'trip/sk-portrait-2.jpg',   'w1100'],
  ['pdf:031', 'trip/sk-crew.jpg',         'w1100'],
  ['pdf:029', 'trip/sk-heads.jpg',        'w1100'],

  // --- exhibition post: the actual campaign artwork (Creative Cloud, MARKETING/_FOTL_SMC)
  ['cc:FOTL_Exhib_STD_WebFlyer_02.png',   'exhibition/poster.jpg',     'w1200'],
  ['cc:Carousel/FOTL Car_02.png',         'exhibition/arctic-day.jpg', 'w1200'],
  ['SAM_3886-70644780.JPG',                 'exhibition/landscape.jpg', 'w1400'],
];

// PermafrostNet 2023 — cover first, then the gallery in the order of the original post
const PFN = [
  'BT_PFN_GAM-23+22-281c9182.jpeg', 'BT_PFN_GAM-23+8-27e1c0d7.jpeg',
  'BT_PFN_GAM-23+2-61f4ee32.jpeg',  'BT_PFN_GAM-23+23-85a07d02.jpg',
  'BT_PFN_GAM-23+20-b9ccd976.jpeg', 'BT_PFN_GAM-23+10-959ef7ab.jpeg',
  'BT_PFN_GAM-23+3-52ec77f0.jpeg',  'BT_PFN_GAM-23+27-78a38887.jpg',
  'BT_PFN_GAM-23+11-cbd2ab8d.jpeg', 'BT_PFN_GAM-23+15-851289ca.jpeg',
  'BT_PFN_GAM-23+28-ce2946ea.jpg',  'BT_PFN_GAM-23+13-bb18d0cb.jpeg',
  'BT_PFN_GAM-23+5-b6a05d5d.jpeg',  'BT_PFN_GAM-23+16-39530abd.jpeg',
  'BT_PFN_GAM-23+25-2206ea40.jpg',  'BT_PFN_GAM-23+26-4e787d86.jpg',
  'BT_PFN_GAM-23+9-7f973f25.jpeg',  'BT_PFN_GAM-23+19-36fe8c87.jpeg',
  'BT_PFN_GAM-23+22-9720ef2e.jpeg', 'BT_PFN_GAM-23+17-45c23fe2.jpeg',
  'BT_PFN_GAM-23+14-e616fe59.jpeg',
  '72174361-346B-43E8-8352-689ACB1C206C-8bc54e4e.JPG',
];
PFN.forEach((f, i) => JOBS.push([f, `permafrostnet/pfn-${String(i + 1).padStart(2, '0')}.jpg`, 'w1100']));

// ---------------------------------------------------------------- run

const pdfCount = unpackAntrag();
console.log(`unpacked ${pdfCount} images from the application PDF`);

// prefer the layered master over the Squarespace re-encode where one exists
const BETTER = {
  'Jonathan-Portrait-b22c2cb6.jpg': join(CC, 'Social Media/Instagram 2023/_export/Jonathan-Portrait.jpg'),
};

let done = 0, missing = [];
for (const [src, rel, mode] of JOBS) {
  const from = src.startsWith('pdf:')
    ? join(TMP, `img${src.slice(4)}.jpg`)
    : src.startsWith('cc:')
      ? join(SMC, src.slice(3))
      : (BETTER[src] && existsSync(BETTER[src]) ? BETTER[src] : join(ARCHIVE, src));
  if (!existsSync(from)) { missing.push(`${src} -> ${rel}`); continue; }
  const dest = join(OUT, rel);
  if (mode === 'raw') { mkdirSync(dirname(dest), { recursive: true }); copyFileSync(from, dest); }
  else if (mode[0] === 's') square(from, dest, Number(mode.slice(1)));
  else convert(from, dest, Number(mode.slice(1)));
  done++;
}

// promo video + its poster frame. The A6 flyer stays out: it prints "May 6",
// and the Arctic Day was later moved to Thursday the 7th. The carousel slide
// with the same stale date is shown on the page, but captioned as such.
const EXTRAS = [
  [join(SMC, 'FOTL_VideoAd_16_9.mp4'), join(ROOT, 'assets', 'video', 'promo.mp4')],
];
for (const [from, dest] of EXTRAS) {
  if (!existsSync(from)) { missing.push(`${from} -> ${dest}`); continue; }
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(from, dest);
  done++;
}
const promo = join(SMC, 'FOTL_VideoAd_16_9.mp4');
if (existsSync(promo)) {
  posterFrame(promo, join(OUT, 'exhibition/promo-poster.jpg'), 1200);
  done++;
}

rmSync(TMP, { recursive: true, force: true });

console.log(`wrote ${done} files to assets/img/`);
if (missing.length) {
  console.log(`\n${missing.length} source(s) missing:`);
  for (const m of missing) console.log('  ' + m);
}
