import { useEffect, useState } from 'preact/hooks';
import * as fsx from '../lib/fs';
import { openDirectory } from '../lib/store';
import { Logo } from './Logo';

export function Start() {
  const [remembered, setRemembered] = useState<FileSystemDirectoryHandle | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supported = fsx.isSupported();

  useEffect(() => {
    if (supported) void fsx.rememberedDirectory().then((d) => setRemembered(d ?? null));
  }, []);

  async function run(getDir: () => Promise<FileSystemDirectoryHandle | null>) {
    setError(null);
    setBusy(true);
    try {
      const d = await getDir();
      if (d) await openDirectory(d);
    } catch (e) {
      if ((e as DOMException).name !== 'AbortError') setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const reopen = () =>
    run(async () => {
      if (!remembered) return null;
      if (!(await fsx.ensurePermission(remembered))) throw new Error('Access to the folder was not granted.');
      return remembered;
    });

  return (
    <div class="start">
      <Logo size={84} />
      <h1 class="brand-name">Riff ’n’ Griff</h1>
      <p class="lead">Your tabs, your practice plan. Everything stays on your computer.</p>

      {!supported ? (
        <div class="notice warn">
          Your browser can't open local folders. Riff ’n’ Griff currently runs in desktop Chrome or Edge only.
        </div>
      ) : (
        <div class="start-actions">
          {remembered && (
            <button class="primary big" disabled={busy} onClick={reopen}>
              Open “{remembered.name}”
            </button>
          )}
          <button
            class={remembered ? 'big' : 'primary big'}
            disabled={busy}
            onClick={() => run(fsx.pickDirectory)}
          >
            {remembered ? 'Choose another folder' : 'Choose your tab folder'}
          </button>
          <p class="hint">
            Pick the folder with your Guitar Pro files (.gp3, .gp4, .gp5, .gpx, .gp); subfolders are included.
            Riff ’n’ Griff keeps tags, status and your practice log in a <code>library.json</code> inside that folder.
          </p>
        </div>
      )}
      {busy && <p class="muted">Reading folder…</p>}
      {error && <div class="notice error">{error}</div>}
    </div>
  );
}
