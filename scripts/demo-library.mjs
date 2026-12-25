// Writes the demo library: Guitar Pro files made from alphaTex, a library.json with example data (statuses,
// sections, a few months of practice sessions) and index.json (the file list, for the in-app demo, which can't
// list a folder on a static host). Used for the in-app demo (public/demo/, via scripts/demo_files.py) and for
// the screenshots (scripts/screenshots.py).
// Every piece is public domain or written for this project; never add copyrighted music here.
//
// Sheet music (PDFs) is written as HTML pages to <out-dir>/.render/; scripts/demo_files.py prints them to PDF
// with Chromium (Node has no PDF renderer). Folders starting with '.' are ignored by the app.
//
// Dates in library.json are relative to --today (default ANCHOR). index.json names that day as `anchor`;
// the in-app demo moves all dates so that the anchor becomes the visitor's today.
//
// Usage: node scripts/demo-library.mjs <out-dir> [--today YYYY-MM-DD]
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import * as alphaTab from '@coderline/alphatab';

const ANCHOR = '2026-12-05';
const args = process.argv.slice(2);
const out = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--today');
if (!out) {
  console.error('Usage: node scripts/demo-library.mjs <out-dir> [--today YYYY-MM-DD]');
  process.exit(1);
}
const todayKey = args.includes('--today') ? args[args.indexOf('--today') + 1] : ANCHOR;
const TODAY = new Date(`${todayKey}T12:00:00`);

const bars = (list) => list.join(' |\n');
const rep = (n, s) => Array(n).fill(s);

// ---------------------------------------------------------------- Exercises

// Chromatic 1-2-3-4: up from the low E string, then 4-3-2-1 back down.
const chromatic = `
\\title "Chromatic 1-2-3-4"
\\artist "Exercise"
\\tempo 80
.
\\track "Guitar"
\\staff {tabs}
\\section "Up"
${bars([6, 5, 4, 3, 2, 1].map((s) => `:16 ${rep(4, `1.${s} 2.${s} 3.${s} 4.${s}`).join(' ')}`))} |
\\section "Down"
${bars([1, 2, 3, 4, 5, 6].map((s) => `:16 ${rep(4, `4.${s} 3.${s} 2.${s} 1.${s}`).join(' ')}`))}
`;

// A minor pentatonic in its five positions: up and down in eighths, then the A of that position.
const BOXES = [
  { frets: [[5, 8], [5, 7], [5, 7], [5, 7], [5, 8], [5, 8]], home: '5.6' },
  { frets: [[8, 10], [7, 10], [7, 10], [7, 9], [8, 10], [8, 10]], home: '7.4' },
  { frets: [[10, 12], [10, 12], [10, 12], [9, 12], [10, 13], [10, 12]], home: '12.5' },
  { frets: [[12, 15], [12, 15], [12, 14], [12, 14], [13, 15], [12, 15]], home: '12.5' },
  { frets: [[15, 17], [15, 17], [14, 17], [14, 17], [15, 17], [15, 17]], home: '17.6' },
];
const boxBars = ({ frets, home }) => {
  const up = frets.flatMap((fs, i) => fs.map((f) => `${f}.${6 - i}`));
  const run = [...up, ...up.slice().reverse()];
  return [0, 8, 16].map((i) => `:8 ${run.slice(i, i + 8).join(' ')}`).concat(`${home}.1`);
};
const pentatonic = `
\\title "A Minor Pentatonic: 5 Positions"
\\artist "Exercise"
\\tempo 90
.
\\track "Guitar"
\\staff {score tabs}
${BOXES.map((b, i) => `\\section "Position ${i + 1}"\n${bars(boxBars(b))}`).join(' |\n')}
`;

// ---------------------------------------------------------------- Classical

// alphaTex: a duration given on a note (5.1.8) also counts for the notes after it, like :8. Note effects go
// before the duration (5.3{h}.8), beat effects after it (5.1.4{d}, (0.6 2.5).8{tu 3}).
// Ludwig van Beethoven, Ode to Joy: the whole theme (A A' B A') with a chord track.
const odeA = '0.1 0.1 1.1 3.1 | 3.1 1.1 0.1 3.2 | 1.2 1.2 3.2 0.1';
const odeEnd = `:4 ${odeA} | 3.2.4{d} 1.2.8 1.2.2`;
const C = '(0.1 1.2 0.3 2.4 3.5)';
const G = '(3.1 0.2 0.3 0.4 2.5 3.6)';
const ode = `
\\title "Ode to Joy"
\\artist "Ludwig van Beethoven"
\\tempo 100
.
\\track "Melody"
\\staff {score tabs}
\\section "Phrase A" :4 ${odeA} | 0.1.4{d} 3.2.8 3.2.2 |
\\section "Phrase A'" ${odeEnd} |
\\section "Phrase B" :4 3.2 3.2 0.1 1.2 | 3.2 0.1.8 1.1.8 0.1.4 1.2.4 | 3.2 0.1.8 1.1.8 0.1.4 3.2.4 | 1.2 3.2 0.3.2 |
\\section "Phrase A''" ${odeEnd}
\\track "Chords"
\\staff {tabs}
${bars([
  `${C}.1`, `${G}.1`, `${C}.1`, `${G}.1`,
  `${C}.1`, `${G}.1`, `${C}.1`, `${G}.2 ${C}.2`,
  `${G}.2 ${C}.2`, `${G}.2 ${C}.2`, `${G}.2 ${C}.2`, `${G}.1`,
  `${C}.1`, `${G}.1`, `${C}.1`, `${G}.2 ${C}.2`,
])}
`;

// Romance (anonymous, 19th century): the E minor part. Melody on the high E string, open B and G strings
// (or B and A over B7) in between, bass on the beat.
const romanceBar = ([m1, m2, m3], bass, inner = ['0.2', '0.3']) =>
  [`(${m1}.1 ${bass})`, inner[0], inner[1], `${m2}.1`, inner[0], inner[1], `${m3}.1`, inner[0], inner[1]]
    .map((n) => `${n}.8{tu 3}`)
    .join(' ');
const B7 = ['0.2', '2.3'];
const romance = `
\\title "Romance"
\\artist "Anonymous"
\\tempo 90
.
\\track "Guitar"
\\staff {score tabs}
\\ts 3 4
\\section "Theme" ${bars([
  romanceBar([7, 7, 7], '0.6'), romanceBar([7, 5, 3], '0.6'), romanceBar([3, 2, 0], '0.6'), romanceBar([0, 3, 7], '0.6'),
])} |
\\section "Climb" ${bars([
  romanceBar([12, 12, 12], '0.6'), romanceBar([12, 10, 8], '0.6'), romanceBar([8, 7, 5], '0.5'), romanceBar([5, 7, 8], '0.5'),
])} |
\\section "Turn" ${bars([
  romanceBar([7, 8, 7], '2.5', B7), romanceBar([11, 8, 7], '2.5', B7), romanceBar([7, 5, 3], '0.6'), romanceBar([2, 3, 2], '2.5', B7),
])} |
\\section "Ending" (0.1 0.2 0.3 2.4 2.5 0.6).2{d}
`;

// Johann Pachelbel, Canon in D: the ground with its eight chords, and over it the theme and two own variations.
const canonChords = {
  D: '0.4 2.3 3.2 2.1',
  A: '0.5 2.4 2.3 2.2',
  Bm: '2.5 4.4 4.3 3.2',
  'F#m': '2.6 4.5 4.4 2.3',
  G: '3.6 0.4 0.3 0.2',
};
const ground = ['D', 'A', 'Bm', 'F#m', 'G', 'D', 'G', 'A'];
const groundBars = [0, 2, 4, 6].map((i) => `:8 ${canonChords[ground[i]]} ${canonChords[ground[i + 1]]}`);
const canonMelody = [
  rep(4, 'r.1'),
  // Theme: one half note per chord.
  ['14.1.2 12.1.2', '10.1.2 9.1.2', '12.2.2 10.2.2', '12.2.2 9.1.2'],
  // Variation 1: two quarters per chord.
  [':4 14.1 10.1 12.1 9.1', '10.1 12.2 9.1 10.2', '12.2 10.1 10.2 7.2', '8.2 12.2 9.1 12.1'],
  // Variation 2: eighths running up the scale.
  [
    ':8 10.1 12.1 14.1 10.1 9.1 10.1 12.1 9.1',
    '12.2 9.1 10.1 12.2 10.2 12.2 9.1 10.2',
    '8.2 10.2 12.2 8.2 7.2 8.2 10.2 7.2',
    '8.2 10.2 12.2 8.2 10.2 12.2 9.1 12.1',
  ],
];
const canon = `
\\title "Canon in D"
\\artist "Johann Pachelbel"
\\tempo 70
.
\\track "Melody"
\\staff {score tabs}
\\ks D
${['Intro', 'Theme', 'Variation 1', 'Variation 2'].map((name, i) => `\\section "${name}" ${bars(canonMelody[i])}`).join(' |\n')} |
\\section "Ending" 10.1.1
\\track "Ground"
\\staff {score tabs}
\\ks D
${bars(rep(4, bars(groundBars)))} |
(${canonChords.D}).1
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

// ---------------------------------------------------------------- Folk

// Greensleeves: verse and refrain, melody with a bass note on each downbeat.
const gsBass = { Am: '0.5', C: '3.5', G: '3.6', Em: '0.6', E: '0.6' };
const gs = (chord, first, rest = '') => {
  const [fret, string, ...duration] = first.split('.');
  return `(${fret}.${string} ${gsBass[chord]}).${duration.join('.')} ${rest}`.trim();
};
// Melody notes (A3 = 2.3, B3 = 0.2, C4 = 1.2, D4 = 3.2, E4 = 0.1, F4 = 1.1, G3 = 0.3, G#3 = 1.3, E3 = 2.4,
// G4 = 3.1, F#4 = 2.1, F#3 = 4.4), first note of each bar with the bass.
const gsHalf1 = [
  ['Am', '1.2.2', '3.2.4'], ['C', '0.1.4{d}', '1.1.8 0.1.4'], ['G', '3.2.2', '0.2.4'], ['Em', '0.3.4{d}', '2.3.8 0.2.4'],
  ['Am', '1.2.2', '2.3.4'], ['E', '2.3.4{d}', '1.3.8 2.3.4'], ['E', '0.2.2', '1.3.4'], ['Am', '2.4.2', '2.3.4'],
];
const gsHalf2 = [
  ['Am', '1.2.2', '3.2.4'], ['C', '0.1.4{d}', '1.1.8 0.1.4'], ['G', '3.2.2', '0.2.4'], ['Em', '0.3.4{d}', '2.3.8 0.2.4'],
  ['Am', '1.2.4{d}', '0.2.8 2.3.4'], ['E', '1.3.4{d}', '4.4.8 1.3.4'], ['Am', '2.3.2{d}'], ['Am', '2.3.2{d}'],
];
const gsRefrain = (last) => [
  ['C', '3.1.2{d}'], ['C', '3.1.4{d}', '2.1.8 0.1.4'], ['G', '3.2.2', '0.2.4'], ['Em', '0.3.4{d}', '2.3.8 0.2.4'],
  ...last,
];
const greensleeves = `
\\title "Greensleeves"
\\artist "Traditional"
\\tempo 80
.
\\track "Guitar"
\\staff {score tabs}
\\ts 3 4
\\section "Verse" r.2 2.3.4 |
${bars([...gsHalf1, ...gsHalf2].map((b) => gs(...b)))} |
\\section "Refrain"
${bars(
  [
    ...gsRefrain([['Am', '1.2.2', '2.3.4'], ['E', '2.3.4{d}', '1.3.8 2.3.4'], ['E', '0.2.2', '1.3.4'], ['E', '2.4.2{d}']]),
    ...gsRefrain(gsHalf2.slice(4)),
  ].map((b) => gs(...b)),
)}
`;

// Scarborough Fair (traditional), own arrangement in DADGAD: the melody in D Dorian over open strings.
const sfIntro = (bass) => `:8 ${bass} 0.4 0.3 0.2 0.1 0.2`;
const scarborough = `
\\title "Scarborough Fair"
\\artist "Traditional"
\\tempo 100
.
\\track "Guitar"
\\staff {score tabs}
\\tuning (D4 A3 G3 D3 A2 D2)
\\ts 3 4 \\ks C
\\section "Intro" ${bars([sfIntro('0.6'), sfIntro('0.6'), sfIntro('5.6'), sfIntro('0.6')])} |
\\section "Verse" ${bars([
  '(0.4 0.6).2 0.4.4', '(0.2 0.5).2 0.2.4', '(2.4 3.5).4{d} 3.4.8 2.4.4', '(0.4 0.6).2{d}',
  '0.6.4 0.2.4 3.2.4', '(0.1 0.6).2 3.2.4', '(0.2 5.6).4 2.2.4 0.3.4', '(0.2 0.5).2{d}',
  '0.6.2 0.1.4', '(0.1 0.6).2 0.1.4', '(3.2 3.5).2 0.2.4', '(0.2 3.6).4 0.3.4 3.4.4',
  '(2.4 0.5).4 3.5.2', '(0.4 0.6).2 0.2.4', '(0.3 3.5).4 3.4.4 2.4.4', '(0.6 0.5 0.4 0.3 0.2 0.1).2{d}',
])}
`;

// House of the Rising Sun (traditional), own arrangement: a fingerpicked arpeggio in 6/8.
const arp = (bass, a, b, c) => `${bass}.8 ${a}.8 ${b}.8 ${c}.8 ${b}.8 ${a}.8`;
const Am = arp('0.5', '2.4', '2.3', '1.2');
const Cmaj = arp('3.5', '2.4', '0.3', '1.2');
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
\\section "Intro" ${bars([Am, Cmaj, D, F])} |
\\section "Verse" ${bars([Am, Cmaj, D, F, Am, Cmaj, E, E, Am, Cmaj, D, F, Am, E, Am, E])} |
\\section "Outro" ${bars([Am, Cmaj, D, F])} | (0.5 2.4 2.3 1.2 0.1).2{d}
`;

// ---------------------------------------------------------------- Blues

// Riffgriff Shuffle (written for this demo): a 12-bar blues in A with shuffle feel. Lead, rhythm, bass, drums.
const BLUES = ['A', 'A', 'A', 'A', 'D', 'D', 'A', 'A', 'E', 'D', 'A', 'E'];
const boogieString = { A: 5, D: 4, E: 6 };
const boogie = (chord) => {
  const s = boogieString[chord];
  return `:8 ${[2, 2, 4, 4, 5, 5, 4, 4].map((f) => `(0.${s} ${f}.${s - 1})`).join(' ')}`;
};
const walk = {
  A: ':8 0.3 4.3 2.2 4.2 5.2 4.2 2.2 4.3',
  D: ':8 0.2 4.2 2.1 4.1 5.1 4.1 2.1 4.2',
  E: ':8 0.4 4.4 2.3 4.3 5.3 4.3 2.3 4.4',
};
const shuffleDrums = (crash) =>
  `:8 (KickHit ${crash ? 'CrashMediumHit' : 'HiHatClosed'}) HiHatClosed (SnareHit HiHatClosed) HiHatClosed (KickHit HiHatClosed) HiHatClosed (SnareHit HiHatClosed) HiHatClosed`;
const bend = '{b (0 4)}';
const leadChorus = [
  `r.4 8.2${bend}.8 5.1.8 8.2.8 5.2.8 7.3{v}.4`,
  '5.3{v}.2 r.2',
  'r.4 5.3{h}.8 7.3.8 7.4.8 5.4.8 7.4{v}.4',
  'r.1',
  `r.4 10.1.8 8.1.8 10.2.8 8.2.8 7.3${bend}.4`,
  '10.2{v}.2 r.2',
  `r.8 5.1.8 8.1${bend}.8 5.1.8 8.2.8 5.2.8 7.3.4`,
  '7.4{v}.2 r.2',
  'r.4 7.2{sl}.8 9.2.8 9.2{v}.4 r.4',
  `8.2${bend}.8 5.1.8 8.2.4 5.2.4 7.3.4`,
  '7.3.4 5.3.4 7.4.4 5.4.4',
  '7.5{v}.2 r.2',
];
const leadSolo = [
  `:8 5.1 8.1 5.1 8.2${bend} 5.1 8.2 5.2 7.3`,
  ':8 5.2 7.3 5.3 7.3 7.4{v}.4 r.4',
  `10.1${bend}.4 8.1.8 10.2.8 8.2.8 10.2.8 9.3{v}.4`,
  '10.2{v}.2 r.2',
  `:8 10.1 8.1 10.2 8.2 7.3${bend}.4 7.3{v}.4`,
  ':8 5.3 7.3 5.3 7.4 7.4{v}.2',
  ':8 5.1{h} 8.1 5.1 8.2 5.2 8.2 5.2 7.3',
  '5.3{b (0 2)}.4 7.4.4 5.4.4 7.4{v}.4',
  ':8 7.2{sl} 9.2 7.2 9.3 9.3{v}.2',
  `:8 10.2 8.2 7.3${bend} 5.3 7.3{v}.2`,
  `5.1.4 8.2${bend}.4 5.2.4 7.3.4`,
  ':8 7.4 6.4 5.4 4.4 7.5{v}.2',
];
const A7 = '(0.5 2.4 0.3 2.2 0.1)';
const shuffle = `
\\title "Riffgriff Shuffle"
\\artist "Riff 'n' Griff demo"
\\tempo 112
.
\\track "Lead Guitar"
\\staff {score tabs}
\\tf triplet-8th
\\section "Chorus" ${bars(leadChorus)} |
\\section "Solo" ${bars(leadSolo)} |
\\section "Ending" (5.1 5.2 6.3 5.4 7.5 5.6).1
\\track "Rhythm Guitar"
\\staff {tabs}
${bars([...BLUES, ...BLUES].map(boogie))} | ${A7}.1
\\track "Bass"
\\staff {tabs}
\\tuning (G2 D2 A1 E1)
\\instrument electricbassfinger
${bars([...BLUES, ...BLUES].map((c) => walk[c]))} | 0.3.1
\\track "Drums"
\\instrument percussion
\\articulation defaults
${bars([...BLUES, ...BLUES].map((_, i) => shuffleDrums(i % 12 === 0)))} | (KickHit CrashMediumHit).1
`;

// ---------------------------------------------------------------- Metal

// Iron Gallop (written for this demo): Drop D, galloping palm-muted riffs, a chorus and a solo.
const gallop = (f) => `${f}.6{pm}.8 ${f}.6{pm}.16 ${f}.6{pm}.16`;
const pc = (f, d = 8) => `(${f}.6 ${f}.5 ${f}.4).${d}`;
const riffA = `${gallop(0)} ${gallop(0)} ${pc(3)} ${pc(5)} ${gallop(0)}`;
const riffB = `${gallop(0)} ${gallop(0)} ${pc(7)} ${pc(5)} ${pc(3)} ${pc(2)}`;
const chorus = [`${pc(0, 2)} ${pc(3, 2)}`, `${pc(5, 2)} ${pc(7, 2)}`, `${pc(0, 2)} ${pc(3, 2)}`, pc(5, 1)];
const bassOf = (bar) => bar.replace(/\((\d+)\.6 \d+\.5 \d+\.4\)/g, '$1.2').replace(/(\d+)\.6\{pm\}\.(\d+)/g, '$1.2.$2');
const ironForm = [
  ['Intro', [riffA, riffB, riffA, riffB]],
  ['Verse', [riffA, riffA, riffB, riffB, riffA, riffA, riffB, riffB]],
  ['Chorus', chorus],
  ['Solo', [riffA, riffA, riffB, riffB, riffA, riffA, riffB, riffB]],
  ['Chorus 2', chorus],
  ['Outro', [riffA, riffB, pc(0, 1)]],
];
const ironLead = {
  Solo: [
    `:16 10.1 13.1 10.1 13.2 10.2 13.2 10.2 12.3 12.3${bend}.4 12.3{v}.4`,
    `13.1${bend}.2 10.1{v}.2`,
    ':8 10.1 13.1 10.2 13.2 10.2 12.3 10.3 12.4',
    '12.4{v}.2 r.2',
    `:16 15.1 13.1 10.1 13.1 15.1 13.1 10.1 13.1 15.1.8 17.1.8 17.1{v}.4`,
    ':8 15.2 13.2 15.2 13.2 12.3 10.3 12.3{v}.4',
    `:16 ${rep(4, '10.1 13.1 10.2 13.2').join(' ')}`,
    '12.4{v}.1',
  ],
};
const ironGuitar = ironForm.map(([name, bs]) => `\\section "${name}" ${bars(bs)}`).join(' |\n');
const ironDrumBar = (bar, first) => {
  const crash = first ? 'CrashMediumHit' : 'HiHatClosed';
  if (bar === pc(0, 1)) return '(KickHit CrashMediumHit).1';
  if (bar.includes('.2) ') || bar.endsWith('.2') || bar.endsWith('.1')) {
    return `(KickHit ${first ? 'CrashMediumHit' : 'RideMiddle'}).4 (SnareHit RideMiddle).4 (KickHit RideMiddle).4 (SnareHit RideMiddle).4`;
  }
  const beat = (snare, top) => `(KickHit ${snare ? 'SnareHit ' : ''}${top}).8 KickHit.16 KickHit.16`;
  return [beat(false, crash), beat(true, 'HiHatClosed'), beat(false, 'HiHatClosed'), beat(true, 'HiHatClosed')].join(' ');
};
const iron = `
\\title "Iron Gallop"
\\artist "Riff 'n' Griff demo"
\\tempo 150
.
\\track "Rhythm Guitar"
\\staff {tabs}
\\tuning (E4 B3 G3 D3 A2 D2)
${ironGuitar}
\\track "Lead Guitar"
\\staff {tabs}
\\tuning (E4 B3 G3 D3 A2 D2)
${bars(ironForm.flatMap(([name, bs]) => ironLead[name] ?? bs.map(() => 'r.1')))}
\\track "Bass"
\\staff {tabs}
\\tuning (G2 D2 A1 E1)
\\instrument electricbassfinger
${bars(ironForm.flatMap(([, bs]) => bs.map(bassOf)))}
\\track "Drums"
\\instrument percussion
\\articulation defaults
${bars(ironForm.flatMap(([, bs]) => bs.map((b, i) => ironDrumBar(b, i === 0))))}
`;

// ---------------------------------------------------------------- files

const SHEETS = [{ path: 'Classical/Petzold/Minuet in G.pdf', tex: minuet }];

const PIECES = [
  { path: 'Exercises/Chromatic 1-2-3-4.gp', tex: chromatic },
  { path: 'Exercises/A Minor Pentatonic.gp', tex: pentatonic },
  { path: 'Classical/Beethoven/Ode to Joy.gp', tex: ode },
  { path: 'Classical/Romance.gp', tex: romance },
  { path: 'Classical/Pachelbel/Canon in D.gp', tex: canon },
  { path: 'Folk/Greensleeves.gp', tex: greensleeves },
  { path: 'Folk/Scarborough Fair.gp', tex: scarborough },
  { path: 'Folk/House of the Rising Sun.gp', tex: risingSun },
  { path: 'Blues/Riffgriff Shuffle.gp', tex: shuffle },
  { path: 'Metal/Iron Gallop.gp', tex: iron },
];

function readTex(tex, settings) {
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.logErrors = true;
  importer.initFromString(tex, settings);
  return importer.readScore();
}

/** Throws if a bar of any track is not exactly full: alphaTex accepts too long or short bars silently. */
function checkBars(path, score) {
  for (const track of score.tracks) {
    for (const staff of track.staves) {
      staff.bars.forEach((bar, i) => {
        const expected = bar.masterBar.calculateDuration();
        for (const voice of bar.voices) {
          if (voice.isEmpty) continue;
          const last = voice.beats[voice.beats.length - 1];
          const got = last.playbackStart + last.playbackDuration;
          if (got !== expected) {
            throw new Error(`${path}, track "${track.name}", bar ${i + 1}: ${got} ticks instead of ${expected}`);
          }
        }
      });
      if (staff.bars.length !== score.masterBars.length) {
        throw new Error(`${path}, track "${track.name}": ${staff.bars.length} bars, the score has ${score.masterBars.length}`);
      }
    }
  }
}

// Renders a piece as notation (SVG rows) into an A4 HTML page; Bravura comes from alphaTab's package.
function writeSheetHtml(piece) {
  const settings = new alphaTab.Settings();
  settings.core.engine = 'svg';
  settings.core.enableLazyLoading = false;
  settings.core.useWorkers = false;
  settings.display.scale = 1.2;
  const score = readTex(piece.tex, settings);
  checkBars(piece.path, score);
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
  const score = readTex(piece.tex, settings);
  checkBars(piece.path, score);
  const bytes = new alphaTab.exporter.Gp7Exporter().export(score, settings);
  const file = join(out, piece.path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, bytes);
  return { score, size: bytes.length };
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
  'Exercises/Chromatic 1-2-3-4.gp': {
    title: 'Chromatic 1-2-3-4',
    artist: 'Exercise',
    tags: ['Exercises'],
    status: 'mastered',
    source: 'Warm-up',
    notes: 'One finger per fret. Start slow, keep every note even.',
    addedAt: day(175),
  },
  'Exercises/A Minor Pentatonic.gp': {
    title: 'A Minor Pentatonic: 5 Positions',
    artist: 'Exercise',
    tags: ['Exercises', 'Blues'],
    status: 'wishlist',
    source: 'Warm-up',
    notes: 'Learn one position a week, then link them.',
    addedAt: day(12),
  },
  'Classical/Beethoven/Ode to Joy.gp': {
    title: 'Ode to Joy',
    artist: 'Ludwig van Beethoven',
    tags: ['Classical', 'Beethoven'],
    status: 'mastered',
    source: 'Public domain',
    notes: 'Play along with the chord track muted, then solo it.',
    addedAt: day(170),
    statusLog: [
      { date: day(170), status: 'learning' },
      { date: day(110), status: 'mastered' },
    ],
    lastPractice: { trackIndex: 0, loop: null, tempoPercent: 100 },
  },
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
    sections: [
      sec('s1', 'Theme', 0, 3, 'mastered', 100, 100, 9),
      sec('s2', 'Climb', 4, 7, 'learning', 100, 80, 1),
      sec('s3', 'Turn', 8, 12, 'new', 100),
    ],
  },
  'Classical/Pachelbel/Canon in D.gp': {
    title: 'Canon in D',
    artist: 'Johann Pachelbel',
    tags: ['Classical', 'Pachelbel'],
    status: 'wishlist',
    source: 'Own arrangement for two guitars',
    notes: 'Learn the ground first, then play the melody over it.',
    addedAt: day(8),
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
    lastPractice: { trackIndex: 0, loop: { fromBar: 17, toBar: 24 }, tempoPercent: 85 },
    sections: [sec('s1', 'Verse', 0, 16, 'mastered', 100, 100, 30), sec('s2', 'Refrain', 17, 32, 'learning', 100, 85, 18)],
  },
  'Folk/Scarborough Fair.gp': {
    title: 'Scarborough Fair',
    artist: 'Traditional',
    tags: ['Folk', 'DADGAD'],
    status: 'mastered',
    source: 'Own arrangement',
    notes: 'Tuning DADGAD. Let the open strings ring.',
    addedAt: day(140),
    statusLog: [
      { date: day(140), status: 'learning' },
      { date: day(85), status: 'mastered' },
    ],
    sections: [sec('s1', 'Intro', 0, 3, 'mastered', 100, 100, 60), sec('s2', 'Verse', 4, 19, 'mastered', 100, 100, 60)],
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
    sections: [
      sec('s1', 'Intro', 0, 3, 'mastered', 100, 100, 6),
      sec('s2', 'Verse', 4, 19, 'learning', 100, 75, 3),
      sec('s3', 'Outro', 20, 24, 'new', 100),
    ],
  },
  'Blues/Riffgriff Shuffle.gp': {
    title: 'Riffgriff Shuffle',
    artist: "Riff 'n' Griff demo",
    tags: ['Blues'],
    status: 'learning',
    source: 'Self-written',
    notes: 'Shuffle feel: long-short. Bends up to pitch, check with the fret two higher.',
    addedAt: day(35),
    statusLog: [{ date: day(35), status: 'learning' }],
    lastPractice: { trackIndex: 0, loop: { fromBar: 8, toBar: 11 }, tempoPercent: 80 },
    sections: [
      sec('s1', 'Chorus', 0, 11, 'learning', 100, 90, 4),
      sec('s2', 'Turnaround', 8, 11, 'learning', 100, 80, 4),
      sec('s3', 'Solo', 12, 23, 'new', 100),
    ],
  },
  'Metal/Iron Gallop.gp': {
    title: 'Iron Gallop',
    artist: "Riff 'n' Griff demo",
    tags: ['Metal'],
    status: 'learning',
    source: 'Self-written',
    notes: 'Drop D. Downpicking only, palm mute the gallops.',
    addedAt: day(30),
    statusLog: [{ date: day(30), status: 'learning' }],
    lastPractice: { trackIndex: 0, loop: { fromBar: 4, toBar: 11 }, tempoPercent: 80 },
    trainer: { start: 60, target: 100, step: 5, reps: 3 },
    sections: [
      sec('s1', 'Intro', 0, 3, 'learning', 100, 85, 2),
      sec('s2', 'Verse', 4, 11, 'learning', 100, 70, 2),
      sec('s3', 'Chorus', 12, 15, 'new', 100),
      sec('s4', 'Solo', 16, 23, 'new', 100),
    ],
  },
};

// Sessions: practice on most days, more often for songs being learned.
// [song, last day ago, first day ago, chance per day, minutes, tempo reached at the end (0: sheet music)]
const plan = [
  ['Exercises/Chromatic 1-2-3-4.gp', 0, 175, 0.35, 5, 100],
  ['Classical/Beethoven/Ode to Joy.gp', 110, 170, 0.5, 15, 100],
  ['Folk/Scarborough Fair.gp', 80, 140, 0.45, 15, 100],
  ['Folk/Greensleeves.gp', 20, 160, 0.3, 20, 90],
  ['Classical/Romance.gp', 0, 70, 0.55, 20, 80],
  ['Folk/House of the Rising Sun.gp', 0, 45, 0.5, 15, 75],
  ['Blues/Riffgriff Shuffle.gp', 1, 35, 0.45, 15, 85],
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

// Today's planner: routines, weekly goals, and how the last days went.
const routines = {
  daily: {
    name: 'Every day',
    items: [
      { id: 'p1', song: 'Exercises/Chromatic 1-2-3-4.gp', note: 'Warm-up', minutes: 5 },
      { id: 'p2', song: 'Metal/Iron Gallop.gp', sectionId: 's2', minutes: 10 },
      { id: 'p3', song: 'Classical/Romance.gp', sectionId: 's2' },
      { id: 'p4', song: 'Folk/Greensleeves.gp' },
    ],
  },
  electric: {
    name: 'Electric',
    items: [
      { id: 'e1', song: 'Exercises/A Minor Pentatonic.gp', note: 'Warm-up', minutes: 5 },
      { id: 'e2', song: 'Metal/Iron Gallop.gp', sectionId: 's4', minutes: 15 },
      { id: 'e3', song: 'Blues/Riffgriff Shuffle.gp', minutes: 10 },
    ],
  },
  classical: {
    name: 'Classical',
    items: [
      { id: 'c1', song: 'Classical/Romance.gp', sectionId: 's2', minutes: 10 },
      { id: 'c2', song: 'Classical/Petzold/Minuet in G.pdf', minutes: 10 },
      { id: 'c3', song: 'Classical/Beethoven/Ode to Joy.gp' },
    ],
  },
};
const planner = {
  dailyGoal: 30,
  routines,
  current: 'daily',
  weekGoals: [
    { id: 'w1', label: 'Classical: 2 songs', kind: 'songs', tag: 'Classical', count: 2 },
    { id: 'w2', label: 'Metal: 2 riffs', kind: 'sections', tag: 'Metal', count: 2 },
    { id: 'w3', label: '1 solo', kind: 'manual', count: 1 },
  ],
  days: {
    [day(4)]: { mood: 'ok', asked: true },
    [day(3)]: { mood: 'good', note: 'Romance: the climb finally flows', asked: true },
    [day(1)]: { mood: 'tough', note: 'Tired, short session', asked: true },
    [day(0)]: { done: ['p1'] },
  },
  ticks: {},
};

// ---------------------------------------------------------------- write
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const piece of PIECES) {
  const { score, size } = writeGp(piece);
  console.log(`${piece.path}: ${score.masterBars.length} bars, ${score.tracks.length} track(s), ${(size / 1024).toFixed(1)} KB`);
}
for (const piece of SHEETS) {
  const score = writeSheetHtml(piece);
  console.log(`${piece.path}: ${score.masterBars.length} bars (HTML in .render/, printed to PDF by demo_files.py)`);
}
for (const path of Object.keys(songs)) {
  if (![...PIECES, ...SHEETS].some((p) => p.path === path)) throw new Error(`library.json names a missing file: ${path}`);
}
writeFileSync(join(out, 'library.json'), JSON.stringify({ version: 1, songs, sessions, plan: planner }, null, 2));
writeFileSync(
  join(out, 'index.json'),
  JSON.stringify({ anchor: todayKey, files: [...PIECES, ...SHEETS].map((p) => p.path).sort() }, null, 2),
);
console.log(`library.json: ${Object.keys(songs).length} songs, ${sessions.length} sessions`);
