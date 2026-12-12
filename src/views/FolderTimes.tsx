// Settings: how long the steps of opening the folder took (lib/opentimes.ts), to find out on a slow device
// (mostly phones) what it waits for.
import { openTimes } from '../lib/opentimes';
import { folder, scanning } from '../lib/store';
import { locale, t } from '../lib/i18n';

export function FolderTimes() {
  const o = openTimes.value;
  if (!folder.value || folder.value.demo) return null;
  const L = t().settings;
  const T = L.times;
  const seconds = (ms: number) => `${(ms / 1000).toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;
  const scan = o.fromLast ? T.scanLater(o.files ?? 0) : T.scan(o.files ?? 0);
  const rows: [string, string][] = [];
  const add = (label: string, ms: number | undefined) => ms !== undefined && rows.push([label, seconds(ms)]);
  add(T.ready, o.ready);
  add(T.access, o.access);
  add(T.library, o.library);
  if (scanning.value) rows.push([t().library.scanning, T.running]);
  else add(scan, o.scan);
  if (o.titleCount) add(T.titles(o.titleCount), o.titles);
  return (
    <section class="settings-section">
      <h2>{L.timesTitle}</h2>
      <p class="muted">{L.timesIntro}</p>
      <dl class="open-times">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
