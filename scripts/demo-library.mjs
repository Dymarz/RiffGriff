// Writes a demo tab folder for screenshots: Guitar Pro files made from alphaTex plus a library.json
// with statuses, sections and a few months of practice sessions.
// Every piece is public domain or written for this project; never add copyrighted music here.
//
// Sheet music (PDFs) is written as HTML pages to <out-dir>/.render/; scripts/screenshots.py prints
// them to PDF with Chromium (Node has no PDF renderer). Folders starting with '.' are ignored by the app.
//
// Usage: node scripts/demo-library.mjs <out-dir> [--today YYYY-MM-DD]
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import * as alphaTab from '@coderline/alphatab';

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith('--'));
if (!out) {
  console.error('Usage: node scripts/demo-library.mjs <out-dir> [--today YYYY-MM-DD]');
  process.exit(1);
}
const todayArg = args[args.indexOf('--today') + 1];
const TODAY = args.includes('--today') ? new Date(`${todayArg}T12:00:00`) : new Date();

// ---------------------------------------------------------------- pieces (alphaTex)
const triplets = (melody, bass) =>
  melody
    .map((m, i) => {
      const first = bass[i] ? `(${m} ${bass[i]})` : m;
      return `${first}.8{tu 3} 0.2.8{tu 3} 0.3.8{tu 3}`;
    })
    .join(' ');

const romanceBars = [
  [['7.1', '7.1', '7.1'], ['0.6']],
  [['7.1', '5.1', '3.1'], ['0.6']],
  [['3.1', '2.1', '0.1'], ['0.6']],
  [['0.1', '3.1', '7.1'], ['0.6']],
  [['12.1', '12.1', '12.1'], ['0.6']],
  [['12.1', '10.1', '8.1'], ['0.6']],
  [['8.1', '7.1', '5.1'], ['0.5']],
  [['5.1', '7.1', '8.1'], ['0.5']],
];
const romance = `
\\title "Romance"
\\artist "Anonymous"
\\tempo 90
.
\\track "Guitar"
\\staff {score tabs}
\\ts 3 4
${romanceBars.map(([m, b], i) => (i === 0 ? '\\section "Theme" ' : i === 4 ? '\\section "Climb" ' : '') + triplets(m, b)).join(' | ')}
`;

const ode = `
\\title "Ode to Joy"
\\artist "Ludwig van Beethoven"
\\tempo 100
.
\\track "Melody"
\\staff {score tabs}
\\section "Phrase A"
:4 0.1 0.1 1.1 3.1 | 3.1 1.1 0.1 3.2 | 1.2 1.2 3.2 0.1 | 0.1.4{d} 3.2.8 3.2.2 |
\\section "Phrase B"
:4 0.1 0.1 1.1 3.1 | 3.1 1.1 0.1 3.2 | 1.2 1.2 3.2 0.1 | 3.2.4{d} 1.2.8 1.2.2
\\track "Chords"
\\staff {tabs}
:2 (0.1 1.2 0.3 2.4 3.5) (0.1 1.2 0.3 2.4 3.5) | (3.1 0.2 0.3 0.4 2.5 3.6).1 | (0.1 1.2 0.3 2.4 3.5).1 | (3.1 0.2 0.3 0.4 2.5 3.6).1 |
(0.1 1.2 0.3 2.4 3.5).1 | (3.1 0.2 0.3 0.4 2.5 3.6).1 | (0.1 1.2 0.3 2.4 3.5).2 (3.1 0.2 0.3 0.4 2.5 3.6).2 | (0.1 1.2 0.3 2.4 3.5).1
`;

const greensleeves = `
\\title "Greensleeves"
\\artist "Traditional"
\\tempo 80
.
\\track "Guitar"
\\staff {score tabs}
\\ts 3 4
\\section "Verse"
r.2 5.1.4 | 8.1.2 10.1.4 | 12.1.4{d} 13.1.8 12.1.4 | 10.1.2 7.1.4 | 3.1.4{d} 5.1.8 7.1.4 |
8.1.2 5.1.4 | 5.1.4{d} 4.1.8 5.1.4 | 7.1.2 4.1.4 | 0.1.2 5.1.4 |
\\section "Refrain"
8.1.2 10.1.4 | 12.1.4{d} 13.1.8 12.1.4 | 10.1.2 7.1.4 | 3.1.4{d} 5.1.8 7.1.4 | 8.1.4{d} 7.1.8 5.1.4 |
4.1.4{d} 2.1.8 4.1.4 | 5.1.2. | 5.1.2.
`;

const arp = (bass, a, b, c) => `${bass}.8 ${a}.8 ${b}.8 ${c}.8 ${b}.8 ${a}.8`;
const Am = arp('0.5', '2.4', '2.3', '1.2');
const C = arp('3.5', '2.4', '0.3', '1.2');
const D = arp('0.4', '2.3', '3.2', '2.1');
const F = arp('1.6', '3.4', '2.3', '1.2');
const E = arp('0.6', '2.5', '2.4', '1.3');
const risingSun = `
\\title "House of the Rising Sun"
\\artist "Traditional"
\\tempo 76
.
\\track "Guitar"
\\staff {score tabs}
\\ts 6 8
\\section "Intro" ${Am} | ${C} | ${D} | ${F} |
\\section "Verse" ${Am} | ${C} | ${D} | ${F} | ${Am} | ${C} | ${E} | ${E} |
${Am} | ${C} | ${D} | ${F} | ${Am} | ${E} | ${Am} | ${E}
`;

const gallop = (f, s) => `${f}.${s}.8 ${f}.${s}.16 ${f}.${s}.16`;
const pc = (f, s, d = 8) => `(${f}.${s} ${f + 2}.${s - 1}).${d}`;
const riffA = `${gallop(0, 6)} ${gallop(0, 6)} ${pc(3, 6)} ${pc(5, 6)} ${gallop(0, 6)}`;
const riffB = `${gallop(0, 6)} ${gallop(0, 6)} ${pc(7, 6)} ${pc(5, 6)} ${pc(3, 6)} ${pc(2, 6)}`;
const bassLine = (n) => Array(n).fill(':8 0.4 0.4 0.4 0.4 0.4 0.4 0.4 0.4').join(' | ');
const iron = `
\\title "Iron Gallop"
\\artist "Riff 'n' Griff demo"
\\tempo 150
.
\\track "Rhythm Guitar"
\\staff {tabs}
\\section "Intro" ${riffA} | ${riffB} | ${riffA} | ${riffB} |
\\section "Verse" ${riffA} | ${riffA} | ${riffB} | ${riffB} |
\\section "Chorus" ${pc(0, 6, 2)} ${pc(3, 6, 2)} | ${pc(5, 6, 2)} ${pc(7, 6, 2)} | ${pc(0, 6, 2)} ${pc(3, 6, 2)} | ${pc(5, 6, 1)}
\\track "Bass"
\\staff {tabs}
`;
// The bass tuning is set in writeGp(): the alphaTex tuning syntax differs between alphaTab versions.
const ironTex = iron + bassLine(15) + ' | 0.4.1';

const chromatic = `
\\title "Chromatic 1-2-3-4"
\\artist "Exercise"
\\tempo 80
.
\\track "Guitar"
\\staff {tabs}
${[6, 5, 4, 3, 2, 1].map((s) => `:16 1.${s} 2.${s} 3.${s} 4.${s} 1.${s} 2.${s} 3.${s} 4.${s} 1.${s} 2.${s} 3.${s} 4.${s} 1.${s} 2.${s} 3.${s} 4.${s}`).join(' | ')}
`;

const cMajor = `
\\title "C Major Scale"
\\artist "Exercise"
\\tempo 90
.
\\track "Guitar"
\\staff {score tabs}
:8 3.5 0.4 2.4 3.4 0.3 2.3 0.2 1.2 | 1.2 0.2 2.3 0.3 3.4 2.4 0.4 3.5 | 3.5.1
`;

// Christian Petzold, Minuet in G major (BWV Anh. 114), melody. Shown as sheet music (PDF), not as a tab.
const minuetA = (ending) =>
  `10.1.4 3.1.8 5.1.8 7.1.8 8.1.8 | 10.1.4 3.1.4 3.1.4 | 12.1.4 8.1.8 10.1.8 12.1.8 14.1.8 | 15.1.4 3.1.4 3.1.4 |
   8.1.4 10.1.8 8.1.8 7.1.8 5.1.8 | 7.1.4 8.1.8 7.1.8 5.1.8 3.1.8 | ${ending}`;
const minuet = `
\\title "Minuet in G"
\\artist "Christian Petzold"
\\tempo 110
.
\\track "Melody"
\\staff {score}
\\ts 3 4 \\ks G
\\section "A" ${minuetA('2.1.4 3.1.8 5.1.8 7.1.8 3.1.8 | 5.1.2{d}')} |
${minuetA('5.1.4 7.1.8 5.1.8 3.1.8 2.1.8 | 3.1.2{d}')} |
\\section "B" 19.1.4 15.1.8 17.1.8 19.1.8 15.1.8 | 17.1.4 10.1.8 12.1.8 14.1.8 10.1.8 | 15.1.4 12.1.8 14.1.8 15.1.8 10.1.8 |
9.1.4 7.1.8 9.1.8 5.1.4 | 5.1.8 7.1.8 9.1.8 10.1.8 12.1.8 14.1.8 | 15.1.4 14.1.4 12.1.4 | 14.1.4 5.1.4 9.1.4 | 10.1.2{d} |
10.1.4 3.1.8 2.1.8 3.1.4 | 12.1.4 3.1.8 2.1.8 3.1.4 | 10.1.4 8.1.4 7.1.4 | 5.1.8 3.1.8 2.1.8 3.1.8 5.1.4 |
3.2.8 0.1.8 2.1.8 3.1.8 5.1.8 7.1.8 | 8.1.4 7.1.4 5.1.4 | 7.1.8 10.1.8 3.1.4 2.1.4 | 3.1.2{d}
`;

const SHEETS = [{ path: 'Classical/Petzold/Minuet in G.pdf', tex: minuet }];

const PIECES = [
  { path: 'Classical/Romance.gp', tex: romance },
  { path: 'Classical/Beethoven/Ode to Joy.gp', tex: ode },
  { path: 'Folk/Greensleeves.gp', tex: greensleeves },
  { path: 'Folk/House of the Rising Sun.gp', tex: risingSun },
  { path: 'Metal/Iron Gallop.gp', tex: ironTex, bass: true },
  { path: 'Exercises/Chromatic 1-2-3-4.gp', tex: chromatic },
  { path: 'Exercises/C Major Scale.gp', tex: cMajor },
];

// Renders a piece as notation (SVG rows) into an A4 HTML page; Bravura comes from alphaTab's package.
function writeSheetHtml(piece) {
  const settings = new alphaTab.Settings();
  settings.core.engine = 'svg';
  settings.core.enableLazyLoading = false;
  settings.core.useWorkers = false;
  settings.display.scale = 1.2;
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.initFromString(piece.tex, settings);
  const score = importer.readScore();
  // Written at sounding pitch like keyboard music, not an octave up like guitar notation.
  for (const staff of score.tracks[0].staves) staff.displayTranspositionPitch = 0;
  const renderer = new alphaTab.rendering.ScoreRenderer(settings);
  renderer.width = 700;
  const rows = [];
  renderer.partialRenderFinished.on((r) => rows.push(r.renderResult));
  renderer.renderScore(score, [0]);
  // Two pages, so the music stand view shows them side by side: the second starts halfway (row 0 is the title).
  const secondPage = 1 + Math.ceil((rows.length - 1) / 2);
  const bravura = new URL('../node_modules/@coderline/alphatab/dist/font/Bravura.woff2', import.meta.url).href;
  const fontSize = settings.display.resources.engravingSettings.musicFontSize;
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face { font-family: 'alphaTab'; src: url('${bravura}') format('woff2'); font-display: block; }
@page { size: A4; margin: 18mm 12mm; }
body { margin: 0; background: #fff; }
.row { break-inside: avoid; }
.page2 { break-before: page; padding-top: 4mm; }
.row svg { display: block; overflow: visible; }
.at { font-family: 'alphaTab'; font-size: ${fontSize}px; line-height: 1; overflow: visible !important; }
.at-surface-svg text { dominant-baseline: alphabetic; white-space: pre; }
</style></head><body>${rows.map((r, i) => `<div class="row${i === secondPage ? ' page2' : ''}">${r}</div>`).join('\n')}</body></html>`;
  const file = join(out, '.render', `${piece.path}.html`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
  return score;
}

function writeGp(piece) {
  const settings = new alphaTab.Settings();
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.logErrors = true;
  importer.initFromString(piece.tex, settings);
  const score = importer.readScore();
  if (piece.bass) {
    const bass = score.tracks[1];
    bass.staves[0].stringTuning.tunings = [43, 38, 33, 28]; // G2 D2 A1 E1
    bass.playbackInfo.program = 33; // electric bass (finger)
  }
  const bytes = new alphaTab.exporter.Gp7Exporter().export(score, settings);
  const file = join(out, piece.path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, bytes);
  return score;
}

// ---------------------------------------------------------------- library.json
const day = (offset) => {
  const d = new Date(TODAY);
  d.setDate(d.getDate() - offset);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const sec = (id, name, fromBar, toBar, status, targetTempo, cleanTempo, lastDays) => ({
  id,
  name,
  fromBar,
  toBar,
  status,
  targetTempo,
  ...(cleanTempo
    ? { cleanTempo, cleanAt: `${day(lastDays)}T19:30:00`, lastTempo: cleanTempo + 5, lastPracticed: `${day(lastDays)}T19:30:00` }
    : {}),
});

const songs = {
  'Classical/Romance.gp': {
    title: 'Romance',
    artist: 'Anonymous',
    tags: ['Classical'],
    status: 'learning',
    source: 'Own arrangement',
    notes: 'Keep the bass note ringing. Thumb rest on the 6th string.',
    addedAt: day(120),
    statusLog: [
      { date: day(120), status: 'wishlist' },
      { date: day(70), status: 'learning' },
    ],
    lastPractice: { trackIndex: 0, loop: { fromBar: 4, toBar: 7 }, tempoPercent: 75 },
    trainer: { start: 60, target: 100, step: 5, reps: 2 },
    sections: [sec('s1', 'Theme', 0, 3, 'mastered', 100, 100, 9), sec('s2', 'Climb', 4, 7, 'learning', 100, 80, 1)],
  },
  'Classical/Beethoven/Ode to Joy.gp': {
    title: 'Ode to Joy',
    artist: 'Ludwig van Beethoven',
    tags: ['Classical', 'Beethoven'],
    status: 'mastered',
    source: 'Public domain',
    notes: '',
    addedAt: day(170),
    statusLog: [
      { date: day(170), status: 'learning' },
      { date: day(110), status: 'mastered' },
    ],
    lastPractice: { trackIndex: 0, loop: null, tempoPercent: 100 },
  },
  'Folk/Greensleeves.gp': {
    title: 'Greensleeves',
    artist: 'Traditional',
    tags: ['Folk'],
    status: 'refresh',
    source: 'Folk song book',
    notes: 'Refrain still shaky after the break.',
    addedAt: day(160),
    statusLog: [
      { date: day(160), status: 'learning' },
      { date: day(95), status: 'mastered' },
      { date: day(20), status: 'refresh' },
    ],
    lastPractice: { trackIndex: 0, loop: { fromBar: 9, toBar: 16 }, tempoPercent: 85 },
    sections: [sec('s1', 'Verse', 0, 8, 'mastered', 100, 100, 30), sec('s2', 'Refrain', 9, 16, 'learning', 100, 85, 18)],
  },
  'Folk/House of the Rising Sun.gp': {
    title: 'House of the Rising Sun',
    artist: 'Traditional',
    tags: ['Folk'],
    status: 'learning',
    source: 'Own arrangement',
    notes: 'Arpeggios: alternate thumb and fingers evenly.',
    addedAt: day(45),
    statusLog: [
      { date: day(60), status: 'wishlist' },
      { date: day(45), status: 'learning' },
    ],
    lastPractice: { trackIndex: 0, loop: { fromBar: 4, toBar: 11 }, tempoPercent: 70 },
    trainer: { start: 55, target: 100, step: 5, reps: 2 },
    sections: [sec('s1', 'Intro', 0, 3, 'mastered', 100, 100, 6), sec('s2', 'Verse', 4, 19, 'learning', 100, 75, 3)],
  },
  'Metal/Iron Gallop.gp': {
    title: 'Iron Gallop',
    artist: "Riff 'n' Griff demo",
    tags: ['Metal'],
    status: 'learning',
    source: 'Self-written',
    notes: 'Downpicking only. Palm mute the gallops.',
    addedAt: day(30),
    statusLog: [{ date: day(30), status: 'learning' }],
    lastPractice: { trackIndex: 0, loop: { fromBar: 0, toBar: 3 }, tempoPercent: 80 },
    trainer: { start: 60, target: 100, step: 5, reps: 3 },
    sections: [
      sec('s1', 'Intro', 0, 3, 'learning', 100, 85, 2),
      sec('s2', 'Verse', 4, 7, 'learning', 100, 70, 2),
      sec('s3', 'Chorus', 8, 11, 'new', 100),
    ],
  },
  'Exercises/Chromatic 1-2-3-4.gp': {
    title: 'Chromatic 1-2-3-4',
    artist: 'Exercise',
    tags: ['Exercises'],
    status: 'mastered',
    source: 'Warm-up',
    notes: '',
    addedAt: day(175),
  },
  'Classical/Petzold/Minuet in G.pdf': {
    title: 'Minuet in G',
    artist: 'Christian Petzold',
    tags: ['Classical', 'Petzold'],
    status: 'learning',
    source: 'Public domain',
    notes: 'Bars 17–24: keep the eighths even.',
    metronome: { bpm: 110, beats: 3 },
    addedAt: day(25),
    statusLog: [{ date: day(25), status: 'learning' }],
    lastPage: 1,
    pdfView: { mode: 'stand', zoom: 'page' },
  },
  'Exercises/C Major Scale.gp': {
    title: 'C Major Scale',
    artist: 'Exercise',
    tags: ['Exercises'],
    status: 'wishlist',
    source: 'Warm-up',
    notes: '',
    addedAt: day(10),
  },
};

// Sessions: practice on most days, more often for songs being learned.
const plan = [
  ['Exercises/Chromatic 1-2-3-4.gp', 0, 175, 0.35, 5, 100],
  ['Classical/Beethoven/Ode to Joy.gp', 110, 170, 0.5, 15, 100],
  ['Folk/Greensleeves.gp', 20, 160, 0.3, 20, 90],
  ['Classical/Romance.gp', 0, 70, 0.55, 20, 80],
  ['Folk/House of the Rising Sun.gp', 0, 45, 0.5, 15, 75],
  ['Metal/Iron Gallop.gp', 0, 30, 0.6, 25, 85],
  ['Classical/Petzold/Minuet in G.pdf', 0, 25, 0.35, 15, 0],
];
const sessions = [];
for (let d = 175; d >= 1; d--) {
  for (const [song, until, from, chance, minutes, tempo] of plan) {
    if (d > from || d < until || rand() > chance) continue;
    const progress = 1 - (d - until) / Math.max(1, from - until);
    sessions.push({
      song,
      date: `${day(d)}T${String(18 + Math.floor(rand() * 3)).padStart(2, '0')}:${String(Math.floor(rand() * 6) * 10).padStart(2, '0')}:00`,
      minutes: Math.max(3, Math.round(minutes * (0.5 + rand()))),
      maxTempoPercent: tempo ? Math.min(100, Math.round((tempo - 25 + 25 * progress) / 5) * 5 + 5) : 0, // sheet music: no tempo
    });
    // Most tab sessions end with a confirmed clean repetition a little below the highest played-back tempo.
    const last = sessions[sessions.length - 1];
    if (tempo && rand() < 0.75) last.cleanTempoPercent = Math.max(25, last.maxTempoPercent - 5 - Math.floor(rand() * 2) * 5);
  }
}
// Today so far: the warm-up and a bit of Iron Gallop (18 of 30 minutes).
sessions.push(
  { song: 'Exercises/Chromatic 1-2-3-4.gp', date: `${day(0)}T17:40:00`, minutes: 5, maxTempoPercent: 100, cleanTempoPercent: 95 },
  { song: 'Metal/Iron Gallop.gp', date: `${day(0)}T17:50:00`, minutes: 13, maxTempoPercent: 85, cleanTempoPercent: 75 },
);
sessions.sort((a, b) => a.date.localeCompare(b.date));

// Today's planner: a routine, weekly goals, and how the last days went.
const planner = {
  dailyGoal: 30,
  routine: [
    { id: 'p1', song: 'Exercises/Chromatic 1-2-3-4.gp', note: 'Warm-up', minutes: 5 },
    { id: 'p2', song: 'Metal/Iron Gallop.gp', sectionId: 's2', minutes: 10 },
    { id: 'p3', song: 'Classical/Romance.gp', sectionId: 's2' },
  ],
  weekGoals: [
    { id: 'w1', label: 'Classical: 2 songs', kind: 'songs', tag: 'Classical', count: 2 },
    { id: 'w2', label: 'Metal: 2 riffs', kind: 'sections', tag: 'Metal', count: 2 },
    { id: 'w3', label: '1 solo', kind: 'manual', count: 1 },
  ],
  days: {
    [day(4)]: { mood: 'ok', asked: true },
    [day(3)]: { mood: 'good', note: 'Romance: the climb finally flows', asked: true },
    [day(1)]: { mood: 'tough', note: 'Tired, short session', asked: true },
    [day(0)]: {
      items: [
        { id: 'p1', song: 'Exercises/Chromatic 1-2-3-4.gp', note: 'Warm-up', minutes: 5 },
        { id: 'p2', song: 'Metal/Iron Gallop.gp', sectionId: 's2', minutes: 10 },
        { id: 'p3', song: 'Classical/Romance.gp', sectionId: 's2' },
        { id: 'p4', song: 'Folk/Greensleeves.gp', suggested: true },
        { id: 'p5', song: 'Classical/Petzold/Minuet in G.pdf', suggested: true },
      ],
      done: ['p1'],
    },
  },
  ticks: {},
};

// ---------------------------------------------------------------- write
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const piece of PIECES) {
  const score = writeGp(piece);
  console.log(`${piece.path}: ${score.masterBars.length} bars, ${score.tracks.length} track(s)`);
}
for (const piece of SHEETS) {
  const score = writeSheetHtml(piece);
  console.log(`${piece.path}: ${score.masterBars.length} bars (HTML in .render/, printed to PDF by screenshots.py)`);
}
writeFileSync(join(out, 'library.json'), JSON.stringify({ version: 1, songs, sessions, plan: planner }, null, 2));
console.log(`library.json: ${Object.keys(songs).length} songs, ${sessions.length} sessions`);
