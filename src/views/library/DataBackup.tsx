// Where the data lives, with download and load of library.json.
import { exportLibrary, folder, library, readLibraryFile, replaceLibrary } from '../../lib/store';
import { showToast } from '../../lib/toast';
import { chooseJsonFile } from '../../lib/dialogs';
import { t } from '../../lib/i18n';

/** Where the data lives, with download and load of library.json (the only backup for a browser folder). */
export function DataBackup() {
  const f = folder.value;
  if (!f) return null;
  const L = t().library;
  const load = () =>
    chooseJsonFile(async (file) => {
      try {
        const next = await readLibraryFile(file);
        const cur = library.value;
        const count = (l: typeof cur) => ({ songs: Object.keys(l.songs).length, sessions: l.sessions.length });
        if (!confirm(L.confirmLoad(file.name, count(next), count(cur), f.dataLocation === 'browser'))) return;
        await replaceLibrary(next);
        showToast(L.loaded);
      } catch (e) {
        showToast((e as Error).message, 'error', 10000);
      }
    });
  return (
    <section class="data-backup">
      <p class="muted">{f.dataLocation === 'browser' ? L.dataBrowser : L.dataFolder}</p>
      <div class="cleanup-bar">
        <button onClick={() => void exportLibrary()}>{L.download}</button>
        <button onClick={load}>{L.load}</button>
      </div>
    </section>
  );
}
