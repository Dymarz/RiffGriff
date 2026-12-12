// Content of the start page tabs: why the app exists, a guide and the imprint.
// Screenshots come from scripts/screenshots.py (demo library, public domain or self-written pieces).

import { useRef, useState } from 'preact/hooks';
import type { InfoPage } from '../lib/router';
import { lang, t } from '../lib/i18n';
import { HeartIcon, KOFI, LicenseTable, Mail, Support } from './InfoParts';
import { ImprintDe, PrivacyDe } from './InfoDe';
import { PHONE, useMedia } from './hooks';
import type { WhyPillar } from '../i18n/en';
import { VideoThumb } from './PromoVideo';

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
  if (page === 'guide') return <GuidePage />;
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

/**
 * Tab sites against Riff ’n’ Griff, ✕ against ✓, with at most a word on what a tab site has instead. The ✕ stand
 * on one left edge, so the words beside them don't push them around.
 */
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
          <th class="them">{L.typicalSite}</th>
          <th class="ours">Riff ’n’ Griff</th>
        </tr>
      </thead>
      <tbody>
        {L.compare.map(([what, instead]) => (
          <tr key={what}>
            <th>{what}</th>
            <td class="them">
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
  const phone = useMedia(PHONE);
  const intro = (
    <>
      <h2 class="info-title">{L.whyTitle}</h2>
      <p class="info-lead">{L.whyLead}</p>
    </>
  );
  return (
    <article class="info">
      {/* The phone shows the video as a card on its start screen (StartPhone). */}
      {phone ? (
        intro
      ) : (
        <div class="why-intro">
          <div>{intro}</div>
          <VideoThumb />
        </div>
      )}

      <FeatureTour />

      <WhyPillars />

      <h3>{L.compareTitle}</h3>
      <CompareDuel />

      <p class="info-ready">{L.ready}</p>

      <Support />
    </article>
  );
}

/**
 * Guide: a quick start in three steps, then questions to open (most people come back with a concrete one) and,
 * on a computer, the keys.
 */
export function GuidePage() {
  const L = t().guide;
  const phone = useMedia(PHONE);
  return (
    <article class="info guide">
      <h2 class="info-title">{L.title}</h2>
      <section class="guide-start">
        <h3>{L.startTitle}</h3>
        <ol class="guide-steps">
          {L.steps.map((s, i) => (
            <li key={i}>
              <span class="guide-n" aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <strong>{s.title}</strong>
                <p>{s.text}</p>
                {s.note && <p class="muted small">{s.note}</p>}
              </div>
            </li>
          ))}
        </ol>
      </section>
      {L.groups.map((g) => (
        <section key={g.title}>
          <h3>{g.title}</h3>
          {g.questions.map(([q, a]) => (
            <details key={q} class="guide-q">
              <summary>{q}</summary>
              <div class="guide-a">{a}</div>
            </details>
          ))}
        </section>
      ))}
      {!phone && (
        <section>
          <h3>{L.keysTitle}</h3>
          <ul class="guide-keys">
            {L.keys.map(([keys, label]) => (
              <li key={label}>
                <span>
                  {keys.map((k) => (
                    <kbd key={k}>{k}</kbd>
                  ))}
                </span>
                {label}
              </li>
            ))}
          </ul>
        </section>
      )}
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
        <li>which folder you opened last, so one click opens it again, and the names of the files in it, so it opens quickly (in Firefox only the folder’s name) (IndexedDB),</li>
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
      <p class="muted small">As of 12 December 2026.</p>
    </article>
  );
}
