// The start page on a phone: an app-like start screen (logo, the open button in thumb reach, a card with the
// promo video, two tiles to "Why Riff 'n' Griff" and the guide, small links to imprint and privacy). The about
// pages open as pages of their own with a way back.
import type { ComponentChildren } from 'preact';
import type { InfoPage } from '../lib/router';
import { t } from '../lib/i18n';
import { Logo } from './Logo';
import { LangSelect, ThemeSelect } from './Chrome';
import { InfoContent, InfoTabs } from './Info';
import { VideoCard } from './PromoVideo';

/** `page`: an about page from the address (#/why, #/guide, …), else the start screen. */
export function StartPhone({ page, openPanel }: { page: InfoPage | null; openPanel: ComponentChildren }) {
  const L = t().start;
  const I = t().info;
  if (page) {
    return (
      <div class="start start-phone start-phone-info">
        <a class="phone-back" href="#/">
          <span aria-hidden="true">←</span> {L.backToStart}
        </a>
        <InfoTabs page={page} />
        <InfoContent page={page} />
        <div class="phone-info-open">{openPanel}</div>
      </div>
    );
  }
  return (
    <div class="start start-phone start-phone-home">
      <div class="phone-hero">
        <Logo size={96} />
        <h1 class="brand-name">Riff ’n’ Griff</h1>
        <p class="lead">{L.tagline}</p>
      </div>
      {openPanel}
      <VideoCard />
      <nav class="phone-tiles" aria-label={I.about}>
        <a class="phone-tile" href="#/why">
          <TourIcon />
          <span class="tile-title">{I.tabs.why}</span>
          <span class="tile-sub">{L.whyTile}</span>
        </a>
        <a class="phone-tile" href="#/guide">
          <GuideIcon />
          <span class="tile-title">{I.tabs.guide}</span>
          <span class="tile-sub">{L.guideTile}</span>
        </a>
      </nav>
      <nav class="phone-links" aria-label={I.about}>
        <a href="#/imprint">{I.tabs.imprint}</a>
        <a href="#/privacy">{I.tabs.privacy}</a>
      </nav>
      <div class="start-side-foot">
        <LangSelect long />
        <ThemeSelect />
      </div>
    </div>
  );
}

const icon = (children: ComponentChildren) => (
  <svg class="tile-icon" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const TourIcon = () => icon(<><rect x="6" y="3" width="12" height="18" rx="2" /><path d="M2 7v10M22 7v10M10 18h4" /></>);
const GuideIcon = () => icon(<><path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z" /><path d="M4 19V5M8 7h6M8 11h6" /></>);
