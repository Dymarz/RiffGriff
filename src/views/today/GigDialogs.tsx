// Dialogs of the gig preparation: the date, which spots stumble, what comes after a run, another focus, one song.
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { displayTitle, type LibraryKey } from '../../lib/library';
import { addDays } from '../../lib/history';
import { isDone, isOpen, REHEARSE_CHOICES, REHEARSE_DAYS, rehearseDays } from '../../lib/gig';
import type { Gig, GigSong, GigTodo } from '../../lib/plan';
import { sectionLabel } from '../../lib/sections';
import { library } from '../../lib/store';
import { t } from '../../lib/i18n';
import { Modal } from './Modal';

export const songTitle = (path: LibraryKey) => displayTitle(path, library.value.songs[path]);

/** Where a song stands, in a few words. */
export function standLabel(s: GigSong | undefined): string {
  const L = t().gig;
  if (!s) return L.notJudged;
  if (s.reserve) return L.reserve;
  if (isDone(s)) return L.finished;
  if (s.runs.length) return L.oneRun;
  if (s.state === 'unsure') return L.unsureShort;
  if (s.state === 'big') return L.bigShort;
  return L.spotsOpen(s.todo.filter((x) => !x.done).length);
}

export function Choice({ title, hint, onClick }: { title: string; hint?: string; onClick: () => void }) {
  return (
    <button class="gig-choice" onClick={onClick}>
      <b>{title}</b>
      {hint && <span class="muted">{hint}</span>}
    </button>
  );
}

function Actions({ children }: { children: ComponentChildren }) {
  return <div class="modal-actions">{children}</div>;
}

/** The date and how many of the last days are for the whole set. */
export function DateDialog({ gig, today, title, save, close }: { gig?: Gig; today: string; title: string; save: (date: string, rehearse: number) => void; close: () => void }) {
  const [value, setValue] = useState(gig?.date ?? '');
  const [rehearse, setRehearse] = useState(gig ? rehearseDays(gig) : REHEARSE_DAYS);
  const L = t().gig;
  const min = addDays(today, 1);
  return (
    <Modal label={title} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (value >= min) save(value, rehearse);
        }}
      >
        <h2>{title}</h2>
        {!gig && <p class="muted">{L.intro}</p>}
        <label class="gig-date">
          {L.date}
          <input type="date" required min={min} value={value} onInput={(e) => setValue((e.target as HTMLInputElement).value)} />
        </label>
        <div class="gig-date" role="group" aria-label={L.rehearsal}>
          {L.rehearsal}
          <span class="muted small">{L.rehearsalHint}</span>
          <div class="sp-chips">
            {[...new Set([...REHEARSE_CHOICES, rehearse])].sort((a, b) => a - b).map((n) => (
              <button key={n} type="button" class={n === rehearse ? 'inc' : ''} aria-pressed={n === rehearse} onClick={() => setRehearse(n)}>
                {L.rehearseFor(n)}
              </button>
            ))}
          </div>
        </div>
        <Actions>
          <button type="button" onClick={close}>
            {t().today.cancel}
          </button>
          <button class="primary" type="submit" disabled={value < min}>
            {gig ? t().today.save : L.start}
          </button>
        </Actions>
      </form>
    </Modal>
  );
}

/** The song's sections to tick, plus one spot in own words (for sheet music and songs without sections). */
export function SpotsDialog({ path, current = [], general, save, close }: { path: LibraryKey; current?: GigTodo[]; general?: () => void; save: (spots: GigTodo[]) => void; close: () => void }) {
  const sections = library.value.songs[path]?.sections ?? [];
  const [picked, setPicked] = useState<string[]>(current.flatMap((x) => (x.section ? [x.section] : [])));
  const [own, setOwn] = useState(current.flatMap((x) => (!x.section && x.text ? [x.text] : [])).join(', '));
  const L = t().gig;
  const texts = [...new Set(own.split(',').map((x) => x.trim()).filter(Boolean))];
  const title = L.whereStumbles(songTitle(path));
  return (
    <Modal label={title} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save([...sections.filter((s) => picked.includes(s.id)).map((s) => ({ section: s.id, text: sectionLabel(s) })), ...texts.map((text) => ({ text }))]);
        }}
      >
        <h2>{title}</h2>
        {sections.length > 0 && (
          <div class="sp-chips gig-spots">
            {sections.map((s) => {
              const on = picked.includes(s.id);
              return (
                <button key={s.id} type="button" class={on ? 'inc' : ''} aria-pressed={on} onClick={() => setPicked(on ? picked.filter((x) => x !== s.id) : [...picked, s.id])}>
                  {on ? '✓ ' : ''}
                  {sectionLabel(s)}
                </button>
              );
            })}
          </div>
        )}
        <label class="gig-date">
          {sections.length ? L.otherSpot : L.spot}
          <input value={own} maxLength={120} placeholder={L.spotPlaceholder} onInput={(e) => setOwn((e.target as HTMLInputElement).value)} />
        </label>
        {general && <Choice title={L.general} hint={L.unsureHint} onClick={general} />}
        <Actions>
          <button type="button" onClick={close}>
            {t().today.cancel}
          </button>
          <button class="primary" type="submit" disabled={!picked.length && !texts.length}>
            {t().today.save}
          </button>
        </Actions>
      </form>
    </Modal>
  );
}

export function AfterRunDialog({ path, next, stay, goOn }: { path: LibraryKey; next: LibraryKey | null; stay: () => void; goOn: () => void }) {
  const L = t().gig;
  return (
    <Modal label={L.ranOnce(songTitle(path))} close={stay}>
      <h2>{L.ranOnce(songTitle(path))}</h2>
      <p>{L.secondLater}</p>
      <Choice title={L.polishOn} hint={L.polishHint} onClick={stay} />
      {next && <Choice title={L.nextSong} hint={songTitle(next)} onClick={goOn} />}
    </Modal>
  );
}

export function FocusDialog({ gig, songs, focus, choose, close }: { gig: Gig; songs: LibraryKey[]; focus: LibraryKey | null; choose: (p: LibraryKey) => void; close: () => void }) {
  const L = t().gig;
  const open = songs.filter((p) => p !== focus && isOpen(gig.songs[p]));
  return (
    <Modal label={L.whichFocus} close={close}>
      <h2>{L.whichFocus}</h2>
      <p class="muted">{open.length ? L.parkHint : L.noOther}</p>
      {open.map((p) => (
        <button key={p} class="gig-song" onClick={() => choose(p)}>
          <span>{songTitle(p)}</span>
          <span class="muted small">{standLabel(gig.songs[p])}</span>
        </button>
      ))}
      <Actions>
        <button onClick={close}>{t().today.cancel}</button>
      </Actions>
    </Modal>
  );
}

export function SongDialog({ path, song, focus, onFocus, onStuck, onReserve, close }: { path: LibraryKey; song: GigSong; focus: boolean; onFocus: () => void; onStuck: () => void; onReserve: () => void; close: () => void }) {
  const L = t().gig;
  return (
    <Modal label={songTitle(path)} close={close}>
      <h2>{songTitle(path)}</h2>
      <p class="muted">{standLabel(song)}</p>
      {isOpen(song) && !focus && <Choice title={L.takeFocus} onClick={onFocus} />}
      {!song.reserve && !isOpen(song) && <Choice title={L.stumblesAgain} onClick={onStuck} />}
      {song.reserve ? <Choice title={L.backInSet} onClick={onReserve} /> : <Choice title={L.markReserve} hint={L.reserveHint} onClick={onReserve} />}
      <Actions>
        <button onClick={close}>{t().top.close}</button>
      </Actions>
    </Modal>
  );
}
