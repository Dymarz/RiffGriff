// Content of the start page tabs: why the app exists, a guide and the imprint.
// Screenshots come from scripts/screenshots.py (demo library, public domain or self-written pieces).

import { useRef, useState } from 'preact/hooks';
import type { InfoPage } from '../lib/store';

export const INFO_TABS: { id: InfoPage; label: string }[] = [
  { id: 'why', label: 'Why Riff ’n’ Griff' },
  { id: 'guide', label: 'Guide' },
  { id: 'imprint', label: 'Imprint' },
  { id: 'privacy', label: 'Privacy' },
];

/** Contact address, assembled at runtime so simple scrapers don't pick it up from the HTML. */
const CONTACT = ['info', 'riffgriff.com'].join('@');

function Mail() {
  return <a href={`mailto:${CONTACT}`}>{CONTACT}</a>;
}

/** Donations go to Ko-fi. A plain link, no widget: Ko-fi learns nothing until someone clicks. */
export const KOFI = 'https://ko-fi.com/dymi42';

export function HeartIcon() {
  return (
    <svg class="heart-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path
        d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 6.9 4.5c2.1 0 3.6 1.2 5.1 3 1.5-1.8 3-3 5.1-3 3.5 0 5.5 3.5 4.2 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"
        fill="currentColor"
      />
    </svg>
  );
}

/** A donation, not a sale: supporters get nothing that others don't, so keep any perks out of this text. */
function Support() {
  return (
    <section class="support" id="support">
      <h3>
        <HeartIcon /> Support Riff ’n’ Griff
      </h3>
      <p>
        Riff ’n’ Griff is free and stays free: no ads, no account, no tracking. If it helps your practice, you can chip
        in for hosting and new features. Any amount helps, and so does a bug report or an idea on GitHub.
      </p>
      <a class="button primary" href={KOFI} target="_blank" rel="noopener">
        Buy me a coffee on Ko-fi
      </a>
    </section>
  );
}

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
  if (page === 'privacy') return <PrivacyPage />;
  return <WhyPage />;
}

const TOUR = [
  { shot: 'song', label: 'Player', title: 'Your own tabs, ready to practice', text: 'Tab and notation from your Guitar Pro files. Loop any bars, slow down to 25\u00a0%, metronome and count-in.' },
  { shot: 'song-sections', label: 'Sections', title: 'Learn a song part by part', text: 'Intro, verse, solo: each section keeps its own status, target tempo and the fastest tempo you have confirmed as clean.' },
  { shot: 'trainer', label: 'Tempo trainer', title: 'Speed up step by step', text: 'Start slow. The trainer loops the passage and raises the tempo after a set number of repetitions, up to your target.' },
  { shot: 'sheet', label: 'Sheet music', title: 'PDFs and photos on the music stand', text: 'Sheet music next to your tabs: two pages side by side, page turns by arrow key or foot switch, a practice timer.' },
  { shot: 'today', label: 'Today', title: 'Always know what to practice', text: 'A daily goal, weekly goals and a plan: your own routine, or suggestions from the songs you are learning, each at its next section.' },
  { shot: 'library', label: 'Library', title: 'A library that stays in order', text: 'Status, tags from your folders, source and notes. Tabs, PDFs and photos of sheet music side by side.' },
  { shot: 'history', label: 'Calendar', title: 'Every minute counted', text: 'Practice time is logged while you play: calendar, streak, minutes per week, time per song.' },
  { shot: 'history-songs', label: 'Progress', title: 'Progress per song', text: 'From wishlist to mastered: status phases, sessions and the tempo you reached, song by song.' },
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

const ADVANTAGES = [
  {
    title: 'You always know what you are learning',
    text: 'Every piece has a status: wishlist, learning, mastered or needs refresh. A nudge keeps you to five songs in progress, and Today plans your practice around a daily goal and your weekly goals.',
  },
  {
    title: 'Sections with their own tempo',
    text: 'Split a song into intro, verse or solo. Each section shows how well it sits, the tempo you aim for and the fastest tempo you played cleanly. You confirm that yourself, so listening along never counts.',
  },
  {
    title: 'A tempo trainer that ramps up',
    text: 'Set start tempo, target, step and repetitions. The trainer loops the passage and speeds up after each round, so you never jump to full speed too early.',
  },
  {
    title: 'A library that stays in order',
    text: 'Folders become tags. Filter by status, tag or type, hide tags you don’t want to see, and keep the source and your notes with every piece.',
  },
  {
    title: 'Every session in the calendar',
    text: 'Playing time is logged on its own. See your streak, minutes per week and a timeline per song with its status and tempo.',
  },
  {
    title: 'Your files stay yours',
    text: 'No account, no upload. Everything lives in one library.json in your folder, so you can back it up and it works offline.',
  },
];

export function WhyCards() {
  return (
    <div class="why-grid">
      {ADVANTAGES.map((a) => (
        <section key={a.title}>
          <h3>{a.title}</h3>
          <p>{a.text}</p>
        </section>
      ))}
    </div>
  );
}

const COMPARE: [string, string, string][] = [
  ['Music', 'Their catalogue', 'The tabs, PDFs and photos you already have'],
  ['What you are learning', 'A list of favourites', 'Status for every piece, a nudge to keep it to five, a plan for today'],
  ['Progress within a song', '–', 'Sections with status, target and confirmed clean tempo'],
  ['Getting faster', 'A tempo slider', 'Tempo trainer that speeds up step by step'],
  ['Practice history', '–', 'Every session logged: calendar, streak, timeline per song'],
  ['Your data', 'An account on their servers', 'One library.json in your own folder'],
];

export function WhyPage() {
  return (
    <article class="info">
      <h2 class="info-title">Bring your own tabs. Riff ’n’ Griff keeps track of the learning.</h2>
      <p class="info-lead">
        Tab sites give you songs. What they don’t give you is an overview: which pieces you are working on, which
        parts already sit, how fast you can play them and when you last practiced. Riff ’n’ Griff brings no tabs of
        its own. It takes the tabs and sheet music you already have and puts your practice in order.
      </p>

      <FeatureTour />

      <WhyCards />

      <h3>Compared with tab sites</h3>
      <table class="compare">
        <thead>
          <tr>
            <th />
            <th>Typical tab site</th>
            <th>Riff ’n’ Griff</th>
          </tr>
        </thead>
        <tbody>
          {COMPARE.map(([what, site, ours]) => (
            <tr key={what}>
              <th>{what}</th>
              <td>{site}</td>
              <td>{ours}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <Support />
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
        <Shot name="library" alt="Library with tags, status and minutes practiced" caption="The library: search, filter by type, status and tag. “Hide tag…” (or Alt+click on a tag) leaves songs with that tag out." />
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
              <td>Playing time per piece, counted while playback or the practice timer runs (start the timer by hand to count playing along without playback). Saved from 1 minute on.</td>
            </tr>
            <tr>
              <th>Tempo</th>
              <td>The highest tempo played back in each session, and the tempos you confirmed with “✓ Clean” per session and per section.</td>
            </tr>
            <tr>
              <th>Plan</th>
              <td>Daily goal, your routine, weekly goals, today’s checklist and how each day went (with your note).</td>
            </tr>
            <tr>
              <th>Status</th>
              <td>Wishlist, learning, mastered or needs refresh, with the date of every change.</td>
            </tr>
            <tr>
              <th>Sections</th>
              <td>Name, bars, status, target tempo and your fastest clean tempo.</td>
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
            <strong>Today</strong> is your plan: a daily goal in minutes, weekly goals such as “Classical: 2 songs” (they
            count by themselves, or you tick them off) and a checklist for today. Start from your own routine or let it
            suggest songs you are learning, longest-neglected first. One click opens a piece at its next section. Give
            an item a time and the player reminds you when it is up. When you reach your goal, rate the day: tough,
            okay or great.
          </li>
          <li>
            <strong>Loop:</strong> drag across bars or click one bar and Shift-click another. <kbd>L</kbd> turns the
            loop on and off.
          </li>
          <li>
            <strong>Tempo:</strong> 25 to 150 % with <kbd>+</kbd> and <kbd>−</kbd>, with metronome and count-in. The{' '}
            <strong>tempo trainer</strong> starts slow and speeds up after a set number of repetitions at each tempo.
          </li>
          <li>
            <strong>Sections:</strong> save a loop as a section, or import the song’s markers. Click a section to loop it,
            Shift-click to chain several. Played the loop cleanly? Press <strong>✓ Clean</strong> (<kbd>C</kbd>): only
            tempos you confirm count as your best.
          </li>
          <li>
            <strong>Sheet music:</strong> two pages side by side like a music stand, or one scrolling column. Turn pages
            with the arrow keys or Page Up/Down, which is what most foot switches send.
          </li>
          <li>
            <strong>Keys:</strong> <kbd>Space</kbd> play/pause, <kbd>Esc</kbd> stop, <kbd>T</kbd> practice timer,{' '}
            <kbd>C</kbd> clean, <kbd>M</kbd> metronome for sheet music.
          </li>
        </ul>
        <Shot name="song-sections" alt="Song with intro, verse and chorus sections and their tempos" caption="Sections with status, target and the tempo you confirmed as clean." />
        <Shot name="history-songs" alt="Timeline per song with status phases and sessions" caption="History per song: status phases, sessions and tempo." />
      </section>
    </article>
  );
}

/** Short list for the Imprint page; licenses.txt (vite.config.ts) has the full texts. */
const THIRD_PARTY: [string, string, string][] = [
  ['alphaTab: tab rendering and playback', 'MPL-2.0', 'https://github.com/CoderLine/alphaTab'],
  ['Sonivox soundfont', 'Apache-2.0', 'https://github.com/CoderLine/alphaTab'],
  ['Bravura music font', 'SIL OFL 1.1', 'https://github.com/steinbergmedia/bravura'],
  ['PDF.js: sheet music PDFs, with its fonts and decoders', 'Apache-2.0; BSD, MIT, OFL for parts', 'https://github.com/mozilla/pdf.js'],
  ['Preact and Preact Signals', 'MIT', 'https://preactjs.com'],
  ['idb-keyval', 'Apache-2.0', 'https://github.com/jakearchibald/idb-keyval'],
  ['Workbox: offline support', 'MIT', 'https://github.com/GoogleChrome/workbox'],
  ['Fonts: Young Serif, Figtree, Oswald, Barlow', 'SIL OFL 1.1', 'https://fonts.google.com'],
  ['Font: Yellowtail', 'Apache-2.0', 'https://fonts.google.com/specimen/Yellowtail'],
];

export function ImprintPage() {
  return (
    <article class="info">
      <h2 class="info-title">Imprint</h2>
      <p>
        Riff ’n’ Griff is a private, non-commercial open source project by{' '}
        <a href="https://github.com/Dymarz" target="_blank" rel="noopener">
          Dymi
        </a>
        .
      </p>
      <p>
        Contact: <Mail />
        <br />
        Bugs and ideas:{' '}
        <a href="https://github.com/Dymarz/RiffGriff/issues" target="_blank" rel="noopener">
          GitHub issues
        </a>
      </p>
      <Support />

      <h3>Licenses</h3>
      <p>
        Riff ’n’ Griff © 2026 Dymi is free software under the{' '}
        <a href="https://www.gnu.org/licenses/agpl-3.0.html" target="_blank" rel="noopener">
          GNU Affero General Public License v3.0
        </a>{' '}
        or later. Source code:{' '}
        <a href="https://github.com/Dymarz/RiffGriff" target="_blank" rel="noopener">
          github.com/Dymarz/RiffGriff
        </a>
        .
      </p>
      <p>It is built on these open source projects and fonts:</p>
      <table class="compare licenses">
        <tbody>
          {THIRD_PARTY.map(([name, license, url]) => (
            <tr key={name}>
              <th>
                <a href={url} target="_blank" rel="noopener">
                  {name}
                </a>
              </th>
              <td>{license}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        The full license texts are in{' '}
        <a href="licenses.txt" target="_blank" rel="noopener">
          licenses.txt
        </a>
        . The source code of alphaTab, the only third-party part under a copyleft license (MPL-2.0), is available at{' '}
        <a href="https://github.com/CoderLine/alphaTab" target="_blank" rel="noopener">
          github.com/CoderLine/alphaTab
        </a>
        .
      </p>

      <h3>Privacy</h3>
      <p>
        No account, no cookies, no tracking. Your files never leave your computer. Details:{' '}
        <a href="#/privacy">privacy policy</a>.
      </p>
    </article>
  );
}

export function PrivacyPage() {
  return (
    <article class="info">
      <h2 class="info-title">Privacy policy</h2>
      <p class="info-lead">
        Riff ’n’ Griff has no account, no cookies, no analytics and no ads. Your tabs, sheet music and{' '}
        <code>library.json</code> are read in your browser and are never uploaded.
      </p>

      <h3>Who is responsible</h3>
      <p>
        Dymi, contact: <Mail />. Riff ’n’ Griff is a private, non-commercial project.
      </p>

      <h3>Hosting</h3>
      <p>
        The app is served by Cloudflare Pages, a service of Cloudflare, Inc., 101 Townsend St, San Francisco, CA 94107,
        USA. To deliver the site and protect it from attacks, Cloudflare processes the technical data your browser sends
        with every request: IP address, date and time, the requested file, browser and operating system, and the page
        you came from. This is necessary to show the site at all; the legal basis is our legitimate interest in a secure
        and reliable delivery (Art. 6 (1) (f) GDPR). From these requests Cloudflare shows us only aggregated
        numbers (requests, visitors, countries); there is no tracking script on the site. Cloudflare processes the data
        on our behalf under its Data Processing Addendum; transfers to the USA are covered by the EU-U.S. Data Privacy
        Framework, under which Cloudflare is certified. See{' '}
        <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener">
          Cloudflare’s privacy policy
        </a>
        .
      </p>

      <h3>Stored in your browser</h3>
      <p>The app keeps three things on your own device, and sends none of them anywhere:</p>
      <ul>
        <li>your theme (local storage),</li>
        <li>which folder you opened last, so one click opens it again (IndexedDB),</li>
        <li>an offline copy of the app itself (service worker cache).</li>
      </ul>
      <p>
        They are needed for features you use (§ 25 (2) no. 2 TDDDG). You can delete them at any time in your browser’s
        site settings.
      </p>

      <h3>Your files</h3>
      <p>
        When you open a folder, the browser lets the app read and write files in it. Everything stays on your computer:
        tags, status, sections and your practice log are written to <code>library.json</code> in that folder. We never
        see your files or your practice data.
      </p>

      <h3>Email</h3>
      <p>
        If you write to <Mail />, Cloudflare Email Routing forwards the message to our mailbox. We use your address and
        message only to answer you and delete them when they are no longer needed (Art. 6 (1) (f) GDPR).
      </p>

      <h3>Links to other sites</h3>
      <p>
        Links, for example to GitHub, open other sites. Only when you click one does that site receive data from your
        browser; its own privacy policy applies there.
      </p>

      <h3>Donations</h3>
      <p>
        The “Support” links lead to our page on Ko-fi. The site loads nothing from Ko-fi until you click. If you
        donate, Ko-fi and the payment provider you choose (PayPal or a card service) process your payment under their
        own privacy policies; we receive the amount and, if you add them, your name and message. See{' '}
        <a href="https://more.ko-fi.com/privacy" target="_blank" rel="noopener">
          Ko-fi’s privacy policy
        </a>
        .
      </p>

      <h3>Your rights</h3>
      <p>
        You have the right to access, rectification, erasure, restriction of processing, data portability and objection
        (Art. 15–18, 20, 21 GDPR). Write to <Mail />. You may also complain to a data protection supervisory authority
        (Art. 77 GDPR).
      </p>
      <p class="muted small">As of 5 December 2026.</p>
    </article>
  );
}
