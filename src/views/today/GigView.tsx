// A routine with a gig date (logic in lib/gig.ts): judge every song once, then one song in focus a day, one kept
// warm, the rest folded away; the whole set in the last days, if wanted.
import { useState } from 'preact/hooks';
import { daysBetween } from '../../lib/history';
import type { LibraryKey } from '../../lib/library';
import {
  changeSpots,
  confirmRun,
  confirmWarm,
  focusOf,
  gigPhase,
  gigSongs,
  isDone,
  isOpen,
  judge,
  nextFocus,
  outlook,
  patchGig,
  patchGigSong,
  todoLabel,
  todosFor,
  toggleTodo,
  unjudge,
  warmOf,
  type Outlook,
} from '../../lib/gig';
import { dayOf, toggleDone, type Gig, type GigState, type GigTodo, type Plan } from '../../lib/plan';
import { updatePlan, updatePlanUndoable } from '../../lib/actions';
import { songHref } from '../../lib/router';
import { existingPaths, library } from '../../lib/store';
import { showToast } from '../../lib/toast';
import { t } from '../../lib/i18n';
import { AfterRunDialog, Choice, FocusDialog, SongDialog, songTitle, SpotsDialog, standLabel } from './GigDialogs';

type Dialog = { kind: 'ran' | 'swap' | 'spots' } | { kind: 'stuck' | 'song' | 'judge'; path: LibraryKey };

export function GigView({ plan, id, gig, day, onDate, onEnd }: { plan: Plan; id: string; gig: Gig; day: string; onDate: () => void; onEnd: () => void }) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [unfolded, setUnfolded] = useState(false);
  const L = t().gig;
  const songs = gigSongs(plan.routines[id], existingPaths.value);
  const inSet = songs.filter((p) => !gig.songs[p]?.reserve);
  const phase = gigPhase(gig, songs, day);
  const edit = (fn: (g: Gig) => Gig) => updatePlan((p) => patchGig(p, id, fn));
  const close = () => setDialog(null);

  if (!songs.length) return <p class="muted">{t().today.routineEmpty}</p>;
  if (phase === 'over')
    return (
      <div class="gig-focus">
        <h3>{L.over}</h3>
        <p>{L.overHint}</p>
        <div class="tp-actions">
          <button class="primary" onClick={onEnd}>
            {L.end}
          </button>
          <button onClick={onDate}>{L.newDate}</button>
        </div>
      </div>
    );
  if (phase === 'judge') return <Judge gig={gig} songs={songs} day={day} edit={edit} dialog={dialog} setDialog={setDialog} />;

  const focus = focusOf(gig, songs);
  const look = outlook(library.value, gig, songs, day);
  const next = nextFocus(gig, songs, focus ?? undefined);
  const waiting = inSet.filter((p) => p !== focus && isOpen(gig.songs[p])).length;
  const goOn = () => {
    edit((g) => ({ ...g, focus: nextFocus(g, songs, focus ?? undefined) ?? undefined }));
    close();
  };
  // A song that stumbles again goes back to the open ones; the focus stays where it is.
  const stuck = (path: LibraryKey, state: GigState, todo: GigTodo[]) => {
    updatePlanUndoable(L.backToOpen(songTitle(path)), (p) => patchGig(p, id, (g) => judge({ ...g, focus: g.focus ?? focus ?? undefined }, path, state, todo, day)));
    close();
  };

  return (
    <>
      <Ribbon gig={gig} songs={songs} focus={phase === 'daily' ? focus : null} />
      <p class="gig-stand">
        <b>{L.finishedOf(inSet.filter((p) => isDone(gig.songs[p])).length, inSet.length)}</b>
        <span class="muted">{phase !== 'daily' ? L.finalDays : outlookText(look)}</span>
      </p>
      {phase === 'daily' && look.need > look.have && (
        <div class="tp-changed gig-tight">
          <span>
            <b>{L.tight}</b> {L.tightText(look.need, look.have, look.perWeek)} {look.reserve.length > 0 && L.reserveAsk(look.reserve.map(songTitle))}
          </span>
          {look.reserve.length > 0 && (
            <button
              onClick={() =>
                updatePlanUndoable(L.reserved(look.reserve.length), (p) =>
                  patchGig(p, id, (g) => look.reserve.reduce((x, path) => patchGigSong(x, path, { reserve: true }), g)),
                )
              }
            >
              {L.markReserve}
            </button>
          )}
        </div>
      )}
      {phase !== 'daily' ? (
        <WholeSet plan={plan} id={id} songs={inSet} day={day} today={phase === 'today'} skip={() => updatePlanUndoable(L.rehearsalSkipped, (p) => patchGig(p, id, (g) => ({ ...g, rehearse: 0 })))} />
      ) : (
        <>
          {focus ? (
            <Focus gig={gig} path={focus} day={day} slack={look.have - look.need} hasNext={!!next} edit={edit} open={setDialog} goOn={goOn} />
          ) : (
            <div class="gig-focus">
              <h3>{L.allReady}</h3>
              <p class="muted">{L.allReadyHint}</p>
            </div>
          )}
          <WarmCard gig={gig} songs={songs} day={day} edit={edit} stuck={(path) => setDialog({ kind: 'stuck', path })} />
        </>
      )}
      <button class="gig-song gig-fold" aria-expanded={unfolded} onClick={() => setUnfolded(!unfolded)}>
        <span>{phase === 'daily' && waiting > 0 ? L.waiting(waiting) : L.allSongs}</span>
        <span class="small">{unfolded ? L.fold : L.unfold}</span>
      </button>
      {unfolded && <Board gig={gig} songs={songs} focus={phase === 'daily' ? focus : null} open={(path) => setDialog({ kind: 'song', path })} />}

      {dialog?.kind === 'ran' && focus && <AfterRunDialog path={focus} next={next} stay={close} goOn={goOn} />}
      {dialog?.kind === 'swap' && (
        <FocusDialog
          gig={gig}
          songs={songs}
          focus={focus}
          choose={(p) => {
            edit((g) => ({ ...g, focus: p }));
            close();
          }}
          close={close}
        />
      )}
      {dialog?.kind === 'spots' && focus && (
        <SpotsDialog
          path={focus}
          current={gig.songs[focus].todo}
          save={(spots) => {
            edit((g) => changeSpots({ ...g, focus }, focus, spots));
            close();
          }}
          close={close}
        />
      )}
      {dialog?.kind === 'stuck' && (
        <SpotsDialog path={dialog.path} save={(spots) => stuck(dialog.path, 'spots', spots)} general={() => stuck(dialog.path, 'unsure', todosFor('unsure', []))} close={close} />
      )}
      {dialog?.kind === 'song' && gig.songs[dialog.path] && (
        <SongDialog
          path={dialog.path}
          song={gig.songs[dialog.path]}
          focus={dialog.path === focus}
          onFocus={() => {
            edit((g) => ({ ...g, focus: dialog.path }));
            close();
          }}
          onStuck={() => setDialog({ kind: 'stuck', path: dialog.path })}
          onReserve={() => {
            edit((g) => patchGigSong(g, dialog.path, { reserve: g.songs[dialog.path]?.reserve ? undefined : true }));
            close();
          }}
          close={close}
        />
      )}
    </>
  );
}

type EditGig = (fn: (g: Gig) => Gig) => void;

function outlookText(o: Outlook): string {
  const L = t().gig;
  if (o.need === 0) return L.nothingOpen;
  return o.need <= o.have ? L.onTrack(o.need, o.have) : '';
}

/** One question at a time: play a song once, say how it went. */
function Judge({ gig, songs, day, edit, dialog, setDialog }: { gig: Gig; songs: LibraryKey[]; day: string; edit: EditGig; dialog: Dialog | null; setDialog: (d: Dialog | null) => void }) {
  const [skipped, setSkipped] = useState<LibraryKey[]>([]);
  const [last, setLast] = useState<LibraryKey | null>(null);
  const L = t().gig;
  const left = songs.filter((p) => !gig.songs[p]);
  const path = left.find((p) => !skipped.includes(p)) ?? left[0];
  const judged = songs.length - left.length;
  const sections = library.value.songs[path]?.sections ?? [];
  const say = (state: GigState, spots?: GigTodo[]) => {
    edit((g) => judge(g, path, state, todosFor(state, sections, spots), day));
    setLast(path);
    setDialog(null);
    if (left.length === 1) showToast(L.allJudged, 'info', 8000);
  };
  return (
    <div class="gig-judge">
      <p class="muted">{L.judging(judged, songs.length)}</p>
      <div class="gig-bar">
        <i style={{ width: `${(judged / songs.length) * 100}%` }} />
      </div>
      <p class="muted">{L.playOnce}</p>
      <h3>{songTitle(path)}</h3>
      <a class="button primary" href={songHref(path)}>
        {L.open}
      </a>
      <div class="gig-choices">
        <Choice title={L.ok} hint={L.okHint} onClick={() => say('ok')} />
        <Choice title={L.spots} hint={L.spotsHint} onClick={() => setDialog({ kind: 'judge', path })} />
        <Choice title={L.unsure} hint={L.unsureHint} onClick={() => say('unsure')} />
        <Choice title={L.big} hint={sections.length ? L.bigHint : L.bigHintNoSections} onClick={() => say('big')} />
      </div>
      <div class="tp-actions">
        {left.length > 1 && <button onClick={() => setSkipped([...skipped.filter((p) => p !== path && left.some((x) => x !== p && !skipped.includes(x))), path])}>{L.later}</button>}
        {last && gig.songs[last] && (
          <button
            onClick={() => {
              edit((g) => unjudge(g, last));
              setLast(null);
            }}
          >
            {L.again(songTitle(last))}
          </button>
        )}
      </div>
      <p class="muted small">{L.judgeHint}</p>
      {dialog?.kind === 'judge' && <SpotsDialog path={dialog.path} save={(spots) => say('spots', spots)} close={() => setDialog(null)} />}
    </div>
  );
}

function Ribbon({ gig, songs, focus }: { gig: Gig; songs: LibraryKey[]; focus: LibraryKey | null }) {
  return (
    <div class="gig-ribbon" aria-hidden="true">
      {songs.map((p) => {
        const s = gig.songs[p];
        const cls = s?.reserve ? 'reserve' : isDone(s) ? 'done' : p === focus ? 'focus' : s?.runs.length ? 'once' : '';
        return <i key={p} class={cls} title={`${songTitle(p)}: ${standLabel(s)}`} />;
      })}
    </div>
  );
}

function Focus({ gig, path, day, slack, hasNext, edit, open, goOn }: { gig: Gig; path: LibraryKey; day: string; slack: number; hasNext: boolean; edit: EditGig; open: (d: Dialog) => void; goOn: () => void }) {
  const L = t().gig;
  const song = gig.songs[path];
  const sections = library.value.songs[path]?.sections ?? [];
  const firstOpen = song.todo.find((x) => !x.done);
  // Every change here also fixes the focus, so it stays until the user moves on.
  const stay = (fn: (g: Gig) => Gig) => edit((g) => fn({ ...g, focus: path }));
  const polishing = !isOpen(song);
  const practice = (
    <a class="button primary" href={songHref(path, polishing ? undefined : firstOpen?.section)}>
      {t().today.practice}
    </a>
  );
  return (
    <div class="gig-focus">
      <p class="muted">{L.focusToday}</p>
      <h3>{songTitle(path)}</h3>
      {polishing ? (
        <>
          <p>{isDone(song) ? L.isFinished : L.firstRunDone}</p>
          <p class="muted">
            {song.runs[0] && L.polishingSince(daysBetween(song.runs[0], day) + 1)} {slack > 0 ? L.slack(slack) : hasNext ? L.noSlack : ''}
          </p>
          <div class="sp-chips">
            {(['sound', 'dynamics', 'timing', 'transitions'] as const).map((k) => {
              const on = song.polish?.includes(k) ?? false;
              return (
                <button key={k} class={on ? 'inc' : ''} aria-pressed={on} onClick={() => stay((g) => patchGigSong(g, path, { polish: on ? song.polish!.filter((x) => x !== k) : [...(song.polish ?? []), k] }))}>
                  {L.polish[k]}
                </button>
              );
            })}
          </div>
          <div class="tp-actions">
            {practice}
            <button onClick={goOn}>{hasNext ? L.toNext : L.polished}</button>
          </div>
        </>
      ) : (
        <>
          <ul class="gig-todos">
            {song.todo.map((todo, i) => (
              <li key={`${todo.section ?? todo.step ?? todo.text}`} class={todo.done ? 'done' : ''}>
                <button aria-pressed={!!todo.done} onClick={() => stay((g) => toggleTodo(g, path, i, day))}>
                  <span class={`tp-check ${todo.done ? 'on' : ''}`} aria-hidden="true">
                    {todo.done ? '✓' : ''}
                  </span>
                  <span class="gig-todo">{todoLabel(todo, sections)}</span>
                </button>
                {todo.section && sections.some((s) => s.id === todo.section) && (
                  <a class="button" href={songHref(path, todo.section)} aria-label={`${t().today.practice} ${todoLabel(todo, sections)}`}>
                    ▶
                  </a>
                )}
              </li>
            ))}
            <li>
              <button
                disabled={!!firstOpen}
                onClick={() => {
                  stay((g) => confirmRun(g, path, day));
                  open({ kind: 'ran' });
                }}
              >
                <span class="tp-check" aria-hidden="true" />
                <span class="gig-todo">{L.runThrough}</span>
              </button>
            </li>
          </ul>
          <p class="muted small">{firstOpen ? L.tickHint : L.runHint}</p>
          <div class="tp-actions">
            {practice}
            <button onClick={() => open({ kind: 'spots' })}>{L.changeSpots}</button>
            {hasNext && <button onClick={() => open({ kind: 'swap' })}>{L.otherSong}</button>}
          </div>
        </>
      )}
    </div>
  );
}

function WarmCard({ gig, songs, day, edit, stuck }: { gig: Gig; songs: LibraryKey[]; day: string; edit: EditGig; stuck: (p: LibraryKey) => void }) {
  const L = t().gig;
  const warm = warmOf(gig, songs, day);
  if (!warm) return null;
  return (
    <div class="gig-warm">
      <p class="muted">{warm.kind === 'second' ? L.secondRun : L.keepWarm}</p>
      <h3>{songTitle(warm.song)}</h3>
      {warm.done ? (
        <p class="muted">{warm.kind === 'second' && isDone(gig.songs[warm.song]) ? L.nowFinished : L.warmDone}</p>
      ) : (
        <div class="tp-actions">
          <button onClick={() => edit((g) => confirmWarm({ ...g, focus: g.focus ?? focusOf(g, songs) ?? undefined }, warm, day))}>{L.wentThrough}</button>
          <button onClick={() => stuck(warm.song)}>{L.stumbled}</button>
          <a class="button" href={songHref(warm.song)}>
            {t().today.practice}
          </a>
        </div>
      )}
    </div>
  );
}

function WholeSet({ plan, id, songs, day, today, skip }: { plan: Plan; id: string; songs: LibraryKey[]; day: string; today: boolean; skip: () => void }) {
  const L = t().gig;
  const gig = plan.routines[id].gig!;
  const done = dayOf(plan, day).done ?? [];
  return (
    <div class="gig-focus">
      <p class="muted">{today ? L.warmUp : L.rehearsal}</p>
      <h3>{today ? L.gigToday : L.wholeSet}</h3>
      {!today && <p class="muted">{L.wholeSetHint}</p>}
      <ul class="gig-todos">
        {songs.map((path) => {
          const tick = `gig:${path}`; // in the day's checks, next to the ids of plan items
          const on = done.includes(tick);
          return (
            <li key={path} class={on ? 'done' : ''}>
              <button aria-pressed={on} onClick={() => updatePlan((p) => toggleDone(p, day, tick))}>
                <span class={`tp-check ${on ? 'on' : ''}`} aria-hidden="true">
                  {on ? '✓' : ''}
                </span>
                <span class="gig-todo">{songTitle(path)}</span>
                {!isDone(gig.songs[path]) && <span class="muted small">{standLabel(gig.songs[path])}</span>}
              </button>
              <a class="button" href={songHref(path)} aria-label={`${t().today.practice} ${songTitle(path)}`}>
                ▶
              </a>
            </li>
          );
        })}
      </ul>
      {!today && (
        <div class="tp-actions">
          <button onClick={skip}>{L.skipRehearsal}</button>
        </div>
      )}
    </div>
  );
}

function Board({ gig, songs, focus, open }: { gig: Gig; songs: LibraryKey[]; focus: LibraryKey | null; open: (p: LibraryKey) => void }) {
  const L = t().gig;
  const inSet = (p: LibraryKey) => !gig.songs[p]?.reserve;
  const groups: [string, LibraryKey[]][] = [
    [L.groupOpen, songs.filter((p) => inSet(p) && (!gig.songs[p] || isOpen(gig.songs[p])))],
    [L.groupOnce, songs.filter((p) => inSet(p) && gig.songs[p] && !isOpen(gig.songs[p]) && !isDone(gig.songs[p]))],
    [L.groupDone, songs.filter((p) => inSet(p) && isDone(gig.songs[p]))],
    [L.reserve, songs.filter((p) => !inSet(p))],
  ];
  return (
    <div class="gig-board">
      {groups
        .filter(([, l]) => l.length)
        .map(([name, l]) => (
          <div key={name}>
            <p class="muted small">
              {name} ({l.length})
            </p>
            {l.map((p) => (
              <button key={p} class="gig-song" disabled={!gig.songs[p]} onClick={() => open(p)}>
                <span>{songTitle(p)}</span>
                <span class="muted small">{p === focus ? L.inFocus : standLabel(gig.songs[p])}</span>
              </button>
            ))}
          </div>
        ))}
    </div>
  );
}
