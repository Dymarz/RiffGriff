// Content of the start page tabs: why the app exists, a guide and the imprint.
// Screenshots come from scripts/screenshots.py (demo library, public domain or self-written pieces).

import { useRef, useState } from 'preact/hooks';
import type { InfoPage } from '../lib/store';

export const INFO_TABS: { id: InfoPage; label: string }[] = [
  { id: 'why', label: 'Why Riff ’n’ Griff' },
  { id: 'guide', label: 'Guide' },
  { id: 'imprint', label: 'Imprint' },
];

function Shot({ name, alt, caption }: { name: string; alt: string; caption?: string }) {
  const src = `screenshots/${name}.webp`;
  return (
    <figure class="shot">
      <a href={src} target="_blank" rel="noopener" title="Open full size">
        <img src={src} alt={alt} width={1440} height={900} loading="lazy" />
      </a>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

export function InfoTabs({ page }: { page: InfoPage }) {
  return (
    <nav class="tabs info-tabs" aria-label="About Riff ’n’ Griff">
      {INFO_TABS.map((t) => (
        <a key={t.id} href={`#/${t.id}`} class={page === t.id ? 'active' : ''} aria-current={page === t.id ? 'page' : undefined}>
          {t.label}
        </a>
      ))}
    </nav>
  );
}

/** Why, Guide or Imprint. */
export function InfoContent({ page }: { page: InfoPage }) {
  if (page === 'guide') return <GuidePage />;
  if (page === 'imprint') return <ImprintPage />;
  return <WhyPage />;
}

const TOUR = [
  { shot: 'song', label: 'Player', title: 'Play your own tabs', text: 'Tab and notation from your Guitar Pro files. Loop any bars, slow down to 25\u00a0%, metronome and count-in.' },
  { shot: 'song-sections', label: 'Sections', title: 'Learn it part by part', text: 'Split a song into intro, verse or solo. Each part keeps its status, target tempo and best tempo.' },
  { shot: 'today', label: 'Today', title: 'A plan for today', text: 'The songs you are learning, longest-neglected first, each with its next section and tempo.' },
  { shot: 'library', label: 'Library', title: 'Everything in one place', text: 'Tabs, PDFs and photos of sheet music. Tags from your folders, status, source and notes.' },
  { shot: 'history', label: 'History', title: 'See the hours add up', text: 'Streak, minutes per week, time per song and the state of your library.' },
  { shot: 'history-songs', label: 'Progress', title: 'Progress per song', text: 'Status phases, sessions and the tempo you reached, song by song.' },
];

/** Swipeable screenshots of the main features: a native scroll-snap row with buttons, chips and arrow keys. */
export function FeatureTour() {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const go = (i: number) => {
    const el = track.current;
    if (!el) return;
    const n = (i + TOUR.length) % TOUR.length;
    el.scrollTo({ left: n * el.clientWidth, behavior: 'smooth' });
    setIndex(n);
  };
  const onScroll = () => {
    const el = track.current;
    if (el) setIndex(Math.round(el.scrollLeft / el.clientWidth));
  };
  const slide = TOUR[index];
  return (
    <section
      class="tour"
      aria-roledescription="carousel"
      aria-label="Features"
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') go(index - 1);
        if (e.key === 'ArrowRight') go(index + 1);
      }}
    >
      <div class="tour-chips" role="tablist" aria-label="Feature">
        {TOUR.map((t, i) => (
          <button key={t.shot} role="tab" aria-selected={i === index} class={i === index ? 'active' : ''} onClick={() => go(i)}>
            {t.label}
          </button>
        ))}
      </div>
      <div class="tour-frame">
        <div class="tour-track" ref={track} onScroll={onScroll} tabIndex={0}>
          {TOUR.map((t, i) => (
            <figure key={t.shot} class="tour-slide" aria-label={`${i + 1} of ${TOUR.length}: ${t.title}`}>
              <img src={`screenshots/${t.shot}.webp`} alt={t.title} width={1440} height={900} loading={i ? 'lazy' : 'eager'} />
            </figure>
          ))}
        </div>
        <button class="tour-prev" aria-label="Previous" onClick={() => go(index - 1)}>‹</button>
        <button class="tour-next" aria-label="Next" onClick={() => go(index + 1)}>›</button>
      </div>
      <div class="tour-caption" aria-live="polite">
        <strong>{slide.title}</strong> <span>{slide.text}</span>
      </div>
    </section>
  );
}

export function WhyCards() {
  return (
        <div class="why-grid">
          <section>
            <h3>Your files, not a catalogue</h3>
            <p>
              Open the folder where your Guitar Pro tabs already live, from TuxGuitar, Guitar Pro or a book’s download.
              PDFs and photos of sheet music sit right next to them.
            </p>
          </section>
          <section>
            <h3>Local and private</h3>
            <p>
              No account, no upload, no tracking. Everything is saved in one <code>library.json</code> inside your folder,
              so you can back it up or sync it like any other file. Works offline once loaded.
            </p>
          </section>
          <section>
            <h3>A plan for today</h3>
            <p>
              Give songs a status: wishlist, learning, mastered or needs refresh. <em>Today</em> lists what to practice,
              longest-neglected first, and opens each piece where you left off.
            </p>
          </section>
          <section>
            <h3>Progress per section and tempo</h3>
            <p>
              Split a song into intro, verse or solo. Each section keeps its status, target tempo and the best tempo you
              have played it at. The tempo trainer raises the speed step by step.
            </p>
          </section>
        </div>
  );
}

export function WhyPage() {
  return (
    <article class="info">
      <h2 class="info-title">Practice whole songs, not just riffs.</h2>
      <p class="info-lead">
        Online tab sites are great for finding a song and looping a riff. Riff ’n’ Griff is for what comes after:
        a shelf of pieces you are learning, a plan for today, and a record of how far each part has come.
      </p>

      <FeatureTour />

      <WhyCards />

      <h3>Compared with online tab sites</h3>
      <table class="compare">
        <thead>
          <tr>
            <th />
            <th>Typical tab site</th>
            <th>Riff ’n’ Griff</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>Music</th>
            <td>Their catalogue</td>
            <td>Your own files: Guitar Pro, PDF, photos</td>
          </tr>
          <tr>
            <th>Account and data</th>
            <td>Account, data on their servers</td>
            <td>No account, everything stays in your folder</td>
          </tr>
          <tr>
            <th>Organizing</th>
            <td>Favourites</td>
            <td>Tags from your folders, status, source, notes</td>
          </tr>
          <tr>
            <th>Practice</th>
            <td>Loop and tempo</td>
            <td>Plus sections, tempo trainer, a plan for today</td>
          </tr>
          <tr>
            <th>Progress</th>
            <td>–</td>
            <td>Practice log, tempo per section, history</td>
          </tr>
        </tbody>
      </table>
    </article>
  );
}

export function GuidePage() {
  return (
    <article class="info">
      <h2 class="info-title">Guide</h2>
      <nav class="info-toc">
        <a href="#guide-setup">1 · Set up your folder</a>
        <a href="#guide-tracked">2 · What is tracked</a>
        <a href="#guide-practice">3 · How to practice</a>
      </nav>

      <section id="guide-setup">
        <h3>1 · Set up your folder</h3>
        <p>
          Riff ’n’ Griff reads one folder and all its subfolders. It shows Guitar Pro files (<code>.gp3</code>,{' '}
          <code>.gp4</code>, <code>.gp5</code>, <code>.gpx</code>, <code>.gp</code>), PDFs and photos (<code>.jpg</code>,{' '}
          <code>.png</code>). A layout that works well:
        </p>
        <pre class="tree">{`Guitar/
├─ Classical/
│  ├─ Romance.gp5
│  └─ Tarrega/
│     └─ Lagrima.pdf
├─ Folk/
│  └─ Greensleeves.gp
├─ Metal/
│  └─ Iron Gallop.gp
├─ Etudes/
│  └─ Carcassi Op. 60 No. 7/     ← only photos: one piece
│     ├─ 1.jpg
│     └─ 2.jpg
└─ library.json                  ← written by Riff ’n’ Griff`}</pre>
        <ul>
          <li>
            <strong>Folder names become tags.</strong> <code>Classical/Tarrega/Lagrima.pdf</code> gets the tags
            Classical and Tarrega. You can change them later.
          </li>
          <li>
            <strong>A folder with only photos is one piece.</strong> Its pages are the photos, sorted by file name
            (2 before 10).
          </li>
          <li>
            <strong>Files are known by their path.</strong> If you move or rename a file, its entry shows up as
            orphaned in the library.
          </li>
          <li>
            Open the folder in <strong>Chrome or Edge</strong> on a desktop computer and allow reading and writing.
            Next time one click opens it again.
          </li>
        </ul>
        <Shot name="library" alt="Library with tags, status and minutes practiced" caption="The library: search, filter by type, status and tag." />
      </section>

      <section id="guide-tracked">
        <h3>2 · What is tracked</h3>
        <p>
          Everything goes into <code>library.json</code> in your folder. Nothing leaves your computer.
        </p>
        <table class="compare">
          <tbody>
            <tr>
              <th>Sessions</th>
              <td>Playing time per piece, counted only while playback (or the timer for sheet music) runs. Saved from 1 minute on.</td>
            </tr>
            <tr>
              <th>Tempo</th>
              <td>The highest tempo of each session, and the best tempo of each section.</td>
            </tr>
            <tr>
              <th>Status</th>
              <td>Wishlist, learning, mastered or needs refresh, with the date of every change.</td>
            </tr>
            <tr>
              <th>Sections</th>
              <td>Name, bars, status, target and best tempo.</td>
            </tr>
            <tr>
              <th>Where you left off</th>
              <td>Track, loop and tempo for tabs; the page for sheet music.</td>
            </tr>
            <tr>
              <th>Details</th>
              <td>Title, artist, tags, source and your notes.</td>
            </tr>
          </tbody>
        </table>
        <p class="muted small">The browser only remembers your theme and which folder you opened last.</p>
      </section>

      <section id="guide-practice">
        <h3>3 · How to practice</h3>
        <ul>
          <li>
            <strong>Today</strong> lists the songs you are learning or need to refresh, longest-neglected first. One
            click opens a song at its next section and tempo.
          </li>
          <li>
            <strong>Loop:</strong> drag across bars or click one bar and Shift-click another. <kbd>L</kbd> turns the
            loop on and off.
          </li>
          <li>
            <strong>Tempo:</strong> 25 to 150 % with <kbd>+</kbd> and <kbd>−</kbd>, with metronome and count-in. The{' '}
            <strong>tempo trainer</strong> starts slow and speeds up after a set number of clean repetitions.
          </li>
          <li>
            <strong>Sections:</strong> save a loop as a section, or import the song’s markers. Click a section to loop it,
            Shift-click to chain several.
          </li>
          <li>
            <strong>Sheet music:</strong> two pages side by side like a music stand, or one scrolling column. Turn pages
            with the arrow keys or Page Up/Down, which is what most foot switches send.
          </li>
          <li>
            <strong>Keys:</strong> <kbd>Space</kbd> play/pause, <kbd>Esc</kbd> stop.
          </li>
        </ul>
        <Shot name="song-sections" alt="Song with intro, verse and chorus sections and their tempos" caption="Sections with status, target and best tempo." />
        <Shot name="history-songs" alt="Timeline per song with status phases and sessions" caption="History per song: status phases, sessions and tempo." />
      </section>
    </article>
  );
}

export function ImprintPage() {
  return (
    <article class="info">
      <h2 class="info-title">Imprint</h2>
      <p>
        Riff ’n’ Griff is a private open source project by{' '}
        <a href="https://github.com/Dymarz" target="_blank" rel="noopener">
          Dymi
        </a>
        .
      </p>
      <p class="muted">Address and contact details follow before the app is hosted publicly (§ 5 DDG).</p>
      <h3>Privacy</h3>
      <p>
        The app has no server of its own and no account. Your files and your <code>library.json</code> never leave your
        computer. The browser only remembers your theme and which folder you opened last.
      </p>
    </article>
  );
}
