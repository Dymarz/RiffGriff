// Reloading the page keeps you where you were. The address (#/library, a song, …) survives a reload, the
// opened folder doesn't. If a folder was open in this tab, it is opened again: without a click where the
// browser still allows access (Chrome, Edge), otherwise the Resume screen offers one button for it. The demo
// always opens again by itself.
import { signal } from '@preact/signals';
import { lastOpened, type FolderSource } from './sources';
import { forgetOpenInThisTab, openBeforeReload, openDemo, openFolder } from './store';

export type ResumeState =
  | { state: 'checking' }
  | { state: 'offer'; source: FolderSource; name: string; error?: string }
  | { state: 'none' };

const before = openBeforeReload();
export const resume = signal<ResumeState>(before ? { state: 'checking' } : { state: 'none' });

/** Call once at start-up. */
export async function tryResume(): Promise<void> {
  if (resume.peek().state !== 'checking') return;
  if (before === 'demo') {
    try {
      await openDemo();
    } catch {
      forgetOpenInThisTab(); // e.g. offline before the demo was ever cached: the start page shows instead
    }
    return void (resume.value = { state: 'none' });
  }
  const last = await lastOpened().catch(() => null);
  if (!last) return void (resume.value = { state: 'none' });
  try {
    const f = await last.source.reopenQuietly();
    if (f) {
      await openFolder(f);
      resume.value = { state: 'none' };
      return;
    }
    resume.value = { state: 'offer', ...last };
  } catch (e) {
    resume.value = { state: 'offer', ...last, error: (e as Error).message };
  }
}

/** The Resume screen's button: opens the folder (a click, so the browser may ask) and stays on this page. */
export async function resumeWithClick(): Promise<void> {
  const r = resume.peek();
  if (r.state !== 'offer') return;
  try {
    const f = await r.source.reopen();
    if (!f) return;
    await openFolder(f);
    resume.value = { state: 'none' };
  } catch (e) {
    if ((e as DOMException).name !== 'AbortError') resume.value = { ...r, error: (e as Error).message };
  }
}

/** Leave the Resume screen for the start page. */
export function skipResume(): void {
  forgetOpenInThisTab();
  resume.value = { state: 'none' };
}
