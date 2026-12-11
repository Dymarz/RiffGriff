// Phone layout: the tab bar at the bottom and its "More" drawer (what the top bar holds on a computer).
import { useState } from 'preact/hooks';
import { closeFolder, folder, rescan } from '../lib/store';
import { route } from '../lib/router';
import { t } from '../lib/i18n';
import { Drawer } from './Drawer';
import { FolderIcon, LangSelect, ThemeSelect } from './Chrome';
import { HeartIcon, KOFI } from './Info';

export function TabBar() {
  const r = route.value;
  const [more, setMore] = useState(false);
  const L = t();
  const tab = (href: string, on: boolean, icon: preact.JSX.Element, label: string) => (
    <a href={href} class={on ? 'active' : ''} aria-current={on ? 'page' : undefined}>
      {icon}
      <span>{label}</span>
    </a>
  );
  return (
    <>
      <nav class="tabbar" aria-label={L.top.more}>
        {tab('#/today', r.name === 'today', <TodayIcon />, L.nav.today)}
        {tab('#/library', r.name === 'library', <LibraryIcon />, L.nav.library)}
        {tab('#/history', r.name === 'history', <HistoryIcon />, L.nav.history)}
        <button class={more || r.name === 'info' ? 'active' : ''} aria-expanded={more} onClick={() => setMore(!more)}>
          <MoreIcon />
          <span>{L.top.more}</span>
        </button>
      </nav>
      {more && <MoreDrawer close={() => setMore(false)} />}
    </>
  );
}

function MoreDrawer({ close }: { close: () => void }) {
  const f = folder.value;
  const L = t().top;
  return (
    <Drawer label={L.menu} onClose={close} class="more-drawer">
      <a class="drawer-row" href="#/guide" onClick={close}>
        <span>{L.helpShort}</span>
        <span class="muted" aria-hidden="true">›</span>
      </a>
      <div class="drawer-row">
        <span>{L.language}</span>
        <LangSelect long />
      </div>
      <div class="drawer-row">
        <span>{L.theme}</span>
        <ThemeSelect />
      </div>
      <a class="drawer-row" href="#/settings" onClick={close}>
        <span>{L.soundSettings}</span>
        <span class="muted" aria-hidden="true">›</span>
      </a>
      <button
        class="drawer-row"
        onClick={() => {
          close();
          void rescan();
        }}
      >
        <span>{L.rescan}</span>
        <span class="muted" aria-hidden="true">↻</span>
      </button>
      <button class="drawer-row" onClick={() => void closeFolder()}>
        <span>{L.switchFolder}</span>
        <span class="muted">
          <FolderIcon /> {f?.name}
        </span>
      </button>
      <a class="drawer-row" href={KOFI} target="_blank" rel="noopener">
        <span>
          <HeartIcon /> {L.supportShort}
        </span>
        <span class="muted" aria-hidden="true">↗</span>
      </a>
    </Drawer>
  );
}

const svg = (children: preact.ComponentChildren) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const TodayIcon = () => svg(<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>);
const LibraryIcon = () => svg(<path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l4 1-3 14-4-1z" />);
const HistoryIcon = () => svg(<path d="M5 20V11M11 20V5M17 20v-6M3 20h18" />);
const MoreIcon = () => svg(<><circle cx="5" cy="12" r="1.4" fill="currentColor" /><circle cx="12" cy="12" r="1.4" fill="currentColor" /><circle cx="19" cy="12" r="1.4" fill="currentColor" /></>);
