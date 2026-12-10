// Content of the start page tabs: why the app exists, a guide and the imprint.
// Screenshots come from scripts/screenshots.py (demo library, public domain or self-written pieces).

import { useRef, useState } from 'preact/hooks';
import type { InfoPage } from '../lib/router';
import { lang, t } from '../lib/i18n';
import { HeartIcon, KOFI, LicenseTable, Mail, Shot, Support } from './InfoParts';
import { GuideDe, ImprintDe, PrivacyDe } from './InfoDe';
import { PHONE, useMedia } from './hooks';
import type { WhyPillar } from '../i18n/en';

const INFO_PAGES: InfoPage[] = ['why', 'guide', 'imprint', 'privacy'];

export { HeartIcon, KOFI };

export function InfoTabs({ page }: { page: InfoPage }) {
  const L = t().info;
  return (
    <nav class="tabs info-tabs" aria-label={L.about}>
      {INFO_PAGES.map((id) => (
        <a key={id} href={`#/${id}`} class={page === id ? 'active' : ''} aria-current={page === id ? 'page' : undefined}>
          {L.tabs[id]}
        </a>
      ))}
    </nav>
  );
}

/** Why, Guide, Imprint or Privacy in the current language. */
export function InfoContent({ page }: { page: InfoPage }) {
  const de = lang.value === 'de';
  if (page === 'guide') return de ? <GuideDe /> : <GuidePage />;
  if (page === 'imprint') return de ? <ImprintDe /> : <ImprintPage />;
  if (page === 'privacy') return de ? <PrivacyDe /> : <PrivacyPage />;
  return <WhyPage />;
}


/** Swipeable screenshots of the main features: a native scroll-snap row with buttons, chips and arrow keys. */
export function FeatureTour() {
  const L = t().info;
  // Phones get phone screenshots (scripts/screenshots.py --phone), computers the desktop ones.
  const phone = useMedia(PHONE);
  const TOUR = L.tour.filter((s) => s.only !== (phone ? 'computer' : 'phone'));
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
      class={`tour ${phone ? 'tour-phone' : ''}`}
      aria-roledescription="carousel"
      aria-label={L.features}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') go(index - 1);
        if (e.key === 'ArrowRight') go(index + 1);
      }}
    >
      <div class="tour-chips" role="tablist" aria-label={L.feature}>
        {TOUR.map((s, i) => (
          <button key={s.shot} role="tab" aria-selected={i === index} class={i === index ? 'active' : ''} onClick={() => go(i)}>
            {s.label}
          </button>
        ))}
      </div>
      <div class="tour-frame">
        <div class="tour-track" ref={track} onScroll={onScroll} tabIndex={0}>
          {TOUR.map((s, i) => (
            <figure key={s.shot} class="tour-slide" aria-label={L.slideOf(i + 1, TOUR.length, s.title)}>
              <img
                src={`screenshots/${phone ? 'phone/' : ''}${s.shot}.webp`}
                alt={s.title}
                width={phone ? 618 : 1440}
                height={phone ? 1372 : 900}
                loading={i ? 'lazy' : 'eager'}
              />
            </figure>
          ))}
        </div>
        <button class="tour-prev" aria-label={L.previous} onClick={() => go(index - 1)}>‹</button>
        <button class="tour-next" aria-label={L.next} onClick={() => go(index + 1)}>›</button>
      </div>
      <div class="tour-caption" aria-live="polite">
        <strong>{slide.title}</strong> <span>{slide.text}</span>
      </div>
    </section>
  );
}


const PILLAR_ICONS: Record<WhyPillar['icon'], preact.JSX.Element> = {
  practice: <path d="M7 4.5l12 7.5-12 7.5z" />,
  plan: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4M8.5 15l2.5 2.5 4.5-4.5" />
    </>
  ),
  yours: (
    <>
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </>
  ),
};

/** Practice, plan, yours: what the tour shows, summed up in three columns of short points. */
export function WhyPillars() {
  return (
    <div class="why-pillars">
      {t().info.pillars.map((p) => (
        <section key={p.icon}>
          <span class="why-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              {PILLAR_ICONS[p.icon]}
            </svg>
          </span>
          <h3>{p.title}</h3>
          <p>{p.lead}</p>
          <ul>
            {p.points.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Tab sites against Riff ’n’ Griff, ✕ against ✓, with at most a word on what a tab site has instead. */
function CompareDuel() {
  const L = t().info;
  const mark = (yes: boolean) => (
    <span class={yes ? 'mark yes' : 'mark no'} role="img" aria-label={yes ? L.yes : L.no}>
      {yes ? '✓' : '✕'}
    </span>
  );
  return (
    <table class="duel">
      <thead>
        <tr>
          <th />
          <th>{L.typicalSite}</th>
          <th class="ours">Riff ’n’ Griff</th>
        </tr>
      </thead>
      <tbody>
        {L.compare.map(([what, instead]) => (
          <tr key={what}>
            <th>{what}</th>
            <td>
              {mark(false)}
              {instead && <small>{instead}</small>}
            </td>
            <td class="ours">{mark(true)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}


export function WhyPage() {
  const L = t().info;
  return (
    <article class="info">
      <h2 class="info-title">{L.whyTitle}</h2>
      <p class="info-lead">{L.whyLead}</p>

      <FeatureTour />

      <WhyPillars />

      <h3>{L.compareTitle}</h3>
      <CompareDuel />

      <p class="info-ready">{L.ready}</p>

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
      <p>
        <strong>Just looking?</strong> “Try the demo” on the start page opens example songs with a made-up practice
        history, nothing to set up. What you change there stays in this browser; “Start over” brings back the example
        data. Open your own folder whenever you’re ready.
      </p>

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
            <strong>Chrome or Edge:</strong> allow reading and writing. Your data goes into library.json in your
            folder, and next time one click opens it again.
          </li>
          <li>
            <strong>Firefox</strong> and other browsers can only read the folder: choose it again on each visit. Your
            tabs stay on your disk, but your practice data is kept only in the browser. Clearing the browser’s site
            data (by hand or automatically when Firefox closes) deletes it, so back it up now and then with “Download
            library.json” at the bottom of the library.
          </li>
          <li>
            <strong>Several computers:</strong> keep your tab folder in a cloud folder (OneDrive, Dropbox,
            Nextcloud…); with Chrome or Edge your library.json travels along. With Firefox, take it along with
            “Download library.json” and “Load library.json”.
          </li>
        </ul>
        <Shot name="library" alt="Library with tags, status and minutes practiced" caption="The library: search, filter by type, status and tag. Under “Tags”, ✓ shows only songs with a tag and ✕ leaves them out (or Alt+click a tag). At the bottom you clear old tags and orphaned entries in one go." />
      </section>

      <section id="guide-tracked">
        <h3>2 · What is tracked</h3>
        <p>
          With Chrome or Edge everything goes into <code>library.json</code> in your folder, with Firefox into the
          browser (back it up with “Download library.json”). Nothing leaves your computer.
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
              <td>“Wishlist”, “Learning”, “Mastered” or “Needs refresh”, with the date of every change.</td>
            </tr>
            <tr>
              <th>Sections</th>
              <td>Name, bars, status and your fastest clean tempo.</td>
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
        <p class="muted small">
          Besides, the browser remembers your theme, your language, the rest between loop repetitions and which folder
          you opened last.
        </p>
      </section>

      <section id="guide-practice">
        <h3>3 · How to practice</h3>
        <ul>
          <li>
            <strong>Today</strong> is your plan: a daily goal in minutes, weekly goals such as “Classical: 2 songs” (they
            count by themselves, or you tick them off) and a checklist for today. Start from your own routine or let it
            suggest songs you are learning or refreshing: first those that help an open weekly goal, then the
            longest-neglected. One click opens a piece at its next section. Give
            an item a time and the player reminds you when it is up. When you reach your goal, rate the day: tough,
            okay or great.
          </li>
          <li>
            <strong>Loop:</strong> drag across bars or click one bar and Shift-click another. <kbd>L</kbd> turns the
            loop on and off; <strong>▾</strong> next to it lets you type the bars and set a rest between repetitions.
            The small button next to Play (<kbd>Esc</kbd>) jumps back to the start of the loop. <kbd>?</kbd> shows all
            keys.
          </li>
          <li>
            <strong>Tempo:</strong> 25 to 150 % with <kbd>+</kbd> and <kbd>−</kbd>, with metronome and count-in;{' '}
            <strong>▾</strong> next to “Metronome” sets the count-in and the click's sound, accents and volume. The{' '}
            <strong>tempo trainer</strong> starts slow and speeds up after a set number of repetitions at each tempo.
          </li>
          <li>
            <strong>Capo:</strong> in <strong>Sound</strong> next to the title (with track and mix), <strong>Capo</strong> sets how playback sounds: without a capo
            or with one on another fret, however the tab is written. Play a piece with capo 2 and it sounds two
            semitones higher; the tab itself stays as written.
          </li>
          <li>
            <strong>Guitar sound:</strong> there too, <strong>Guitar</strong> plays the guitar tracks as acoustic,
            nylon, clean, crunch or distorted instead of the instrument in the file.
          </li>
          <li>
            <strong>Notation or tab:</strong> next to it, <strong>Notation + tab · Notation · Tab</strong> picks what the
            guitar tracks show (on a phone: <strong>Show</strong> in the ⋯ drawer). Tab alone keeps the rhythm: stems and beams
            under the fret numbers. The choice holds for all songs on this device.
          </li>
          <li>
            <strong>Sections:</strong> save a loop as a section, or import the song’s markers. Click a section to loop it,
            Shift-click to chain several. Played the loop cleanly? Press the <strong>✓</strong> on its chip (<kbd>C</kbd>): only
            tempos you confirm count as your best.
          </li>
          <li>
            <strong>Focus mode:</strong> the button at the bottom right of the tab (<kbd>F</kbd>) hides everything but the
            score and a small bar at its bottom with Play, tempo, a section picker and <strong>✓ Clean</strong>.
          </li>
          <li>
            <strong>Notation size:</strong> <strong>− 100 % +</strong> next to that button (and in the focus bar) makes the
            score smaller or larger, from 70 to 175 %. It stays that way for all songs on this device.
          </li>
          <li>
            <strong>Sheet music:</strong> two pages side by side like a music stand, or one scrolling column. Turn pages
            with the arrow keys or Page Up/Down, which is what most foot switches send. The <strong>metronome</strong>{' '}
            there knows time signatures such as 6/8 or 7/8 (tempo always in quarter notes); under{' '}
            <strong>Sound &amp; accents</strong> you accent or silence single beats, add subdivisions and pick the click
            sound.
          </li>
          <li>
            <strong>Keys:</strong> <kbd>Space</kbd> play/pause, <kbd>Esc</kbd> stop, <kbd>T</kbd> practice timer,{' '}
            <kbd>C</kbd> clean, <kbd>M</kbd> metronome for sheet music.
          </li>
        </ul>
        <Shot name="song-sections" alt="Song with intro, verse and chorus sections and their tempos" caption="Sections with status and the tempo you confirmed as clean." />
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
      <LicenseTable />
      <p>
        The full license texts are in{' '}
        <a href="licenses.txt" target="_blank" rel="noopener">
          licenses.txt
        </a>
        . The source code of alphaTab, the only third-party part under a copyleft license (MPL-2.0), is available at{' '}
        <a href="https://github.com/CoderLine/alphaTab/tree/v1.9.0" target="_blank" rel="noopener">
          github.com/CoderLine/alphaTab (version 1.9.0)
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
        Framework, under which Cloudflare is certified. We keep no logs of our own; Cloudflare keeps the request data
        only as long as its own privacy policy states. See{' '}
        <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener">
          Cloudflare’s privacy policy
        </a>
        .
      </p>

      <h3>Stored in your browser</h3>
      <p>The app keeps these things on your own device, and sends none of them anywhere:</p>
      <ul>
        <li>your theme, your language and the rest between loop repetitions (local storage),</li>
        <li>which folder you opened last, so one click opens it again (in Firefox only its name) (IndexedDB),</li>
        <li>
          in browsers that can’t write to your folder (such as Firefox): your library data, i.e. tags, status, notes and
          practice log (IndexedDB),
        </li>
        <li>an offline copy of the app itself (service worker cache).</li>
      </ul>
      <p>
        They are needed for features you use (§ 25 (2) no. 2 TDDDG). You can delete them at any time in your browser’s
        site settings. In Firefox that deletes your library data too: download library.json at the bottom of the
        library first.
      </p>

      <h3>Your files</h3>
      <p>
        When you open a folder in Chrome or Edge, the browser lets the app read and write files in it. Everything stays
        on your computer: tags, status, sections and your practice log are written to <code>library.json</code> in that
        folder. We never see your files or your practice data.
      </p>
      <p>
        Browsers that can only read the folder (such as Firefox) ask whether to “upload” the files. Nothing is sent:
        the app reads them on your computer and keeps your library data in the browser instead.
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
      <p class="muted small">As of 7 December 2026.</p>
    </article>
  );
}
