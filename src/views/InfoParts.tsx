// Pieces shared by the English and German about pages (Info.tsx, InfoDe.tsx).
import { t } from '../lib/i18n';

/** Contact address, assembled at runtime so simple scrapers don't pick it up from the HTML. */
export const CONTACT = ['info', 'riffgriff.com'].join('@');

export function Mail() {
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
export function Support() {
  const L = t().info;
  return (
    <section class="support" id="support">
      <h3>
        <HeartIcon /> {L.supportTitle}
      </h3>
      <p>{L.supportText}</p>
      <a class="button primary" href={KOFI} target="_blank" rel="noopener">
        {L.supportButton}
      </a>
    </section>
  );
}

/** Screenshots stay English in every language. */
export function Shot({ name, alt, caption }: { name: string; alt: string; caption?: string }) {
  const src = `screenshots/${name}.webp`;
  return (
    <figure class="shot">
      <a href={src} target="_blank" rel="noopener" title={t().info.openFull}>
        <img src={src} alt={alt} width={1440} height={900} loading="lazy" />
      </a>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

/**
 * Short list for the Imprint page; licenses.txt (vite.config.ts) has the full texts. The names are
 * translated in `info.licenses` (same order); `null` license = `info.licenseParts`.
 */
const THIRD_PARTY: [string | null, string][] = [
  ['MPL-2.0', 'https://github.com/CoderLine/alphaTab'],
  ['Apache-2.0', 'https://github.com/CoderLine/alphaTab'],
  ['SIL OFL 1.1', 'https://github.com/steinbergmedia/bravura'],
  [null, 'https://github.com/mozilla/pdf.js'],
  ['MIT', 'https://preactjs.com'],
  ['Apache-2.0', 'https://github.com/jakearchibald/idb-keyval'],
  ['MIT', 'https://github.com/GoogleChrome/workbox'],
  ['SIL OFL 1.1', 'https://fonts.google.com'],
  ['Apache-2.0', 'https://fonts.google.com/specimen/Yellowtail'],
];

export function LicenseTable() {
  const L = t().info;
  return (
    <table class="compare licenses">
      <tbody>
        {THIRD_PARTY.map(([license, url], i) => (
          <tr key={url + i}>
            <th>
              <a href={url} target="_blank" rel="noopener">
                {L.licenses[i]}
              </a>
            </th>
            <td>{license ?? L.licenseParts}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
