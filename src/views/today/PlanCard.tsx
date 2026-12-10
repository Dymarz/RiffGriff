// Today's plan: a checklist that starts from the routine or from suggestions; also edits the routine.
import { useState } from 'preact/hooks';
import { displayTitle, practiceCandidates } from '../../lib/library';
import {
  ITEM_MINUTES,
  dayOf,
  editToday,
  itemDetail,
  itemTitle,
  itemsFor,
  moveItem,
  newId,
  nextItem,
  planOf,
  setDay,
  suggestItems,
  toggleDone,
  type Plan,
  type PlanItem,
} from '../../lib/plan';
import { existingPaths, files, library } from '../../lib/store';
import { updatePlan, updatePlanUndoable } from '../../lib/actions';
import { songHref } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { t } from '../../lib/i18n';
import { PHONE, useMedia } from '../hooks';
import { PhonePlanRow, PlanMenu } from './PhonePlan';

export function PlanCard({ plan, day }: { plan: Plan; day: string }) {
  const [editRoutine, setEditRoutine] = useState(false);
  const [adding, setAdding] = useState(false);
  const entry = dayOf(plan, day);
  const items = editRoutine ? plan.routine : itemsFor(plan, day);
  const done = editRoutine ? [] : (entry.done ?? []);
  const next = editRoutine ? null : nextItem(items, done);
  const ownList = entry.items !== undefined;
  const L = t().today;
  // Phones: short lines and the plan's actions behind ⋯ (not while editing the routine).
  const compact = useMedia(PHONE) && !editRoutine;

  const edit = (fn: (l: PlanItem[]) => PlanItem[]) =>
    updatePlan((p) => (editRoutine ? { ...p, routine: fn(p.routine) } : editToday(p, day, fn)));
  // Suggestions come only from songs that are "learning" or "refresh"; on a fresh library there are none.
  const candidates = practiceCandidates(library.value, existingPaths.value).length;
  const suggest = (replace: boolean) => {
    if (!candidates) return showToast(L.nothingToSuggest, 'warn', 8000);
    const change = replace && ownList && items.length ? (fn: (p: Plan) => Plan) => updatePlanUndoable(L.replacedBySuggest, fn) : updatePlan;
    change((p) =>
      editToday(p, day, (l) => {
        const base = replace ? [] : l;
        return [...base, ...suggestItems(library.value, p, day, existingPaths.value, base)];
      }),
    );
  };

  const useRoutine = () =>
    ownList
      ? updatePlanUndoable(L.replacedByRoutine, (p) => setDay(p, day, { items: undefined }))
      : updatePlan((p) => setDay(p, day, { items: undefined }));
  const saveRoutine = () =>
    confirm(L.confirmRoutine) && updatePlan((p) => ({ ...p, routine: itemsFor(p, day).map(({ suggested: _s, ...rest }) => rest) }));
  const toggleRoutine = () => {
    setEditRoutine(!editRoutine);
    setAdding(false);
  };

  return (
    <section class={`card tp-plan ${compact ? 'compact' : ''}`}>
      <div class="card-head">
        <h2>{editRoutine ? L.myRoutine : L.planToday}</h2>
        {editRoutine ? (
          <span class="muted small">{L.routineHint}</span>
        ) : compact ? (
          <PlanMenu
            ownList={ownList}
            hasItems={items.length > 0}
            useRoutine={useRoutine}
            suggest={suggest}
            saveRoutine={saveRoutine}
            editRoutine={toggleRoutine}
          />
        ) : (
          <div class="segmented" role="group" aria-label={L.planSource}>
            <button
              class={!ownList ? 'active' : ''}
              aria-pressed={!ownList}
              onClick={useRoutine}
              title={L.routineTitle}
            >
              {L.myRoutine}
            </button>
            <button class={ownList && items.length > 0 && items.every((i) => i.suggested) ? 'active' : ''} onClick={() => suggest(true)} title={L.suggestTitle}>
              {L.suggest}
            </button>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div class="empty tp-empty">
          {editRoutine ? (
            <p>{L.routineEmpty}</p>
          ) : (
            <>
              <p>{L.nothingPlanned}</p>
              <p>{files.value.size === 0 ? L.noFiles : candidates ? L.nothingHint : L.firstSteps}</p>
            </>
          )}
        </div>
      ) : (
        <ol class="tp-list">
          {items.map((item, i) =>
            compact ? (
              <PhonePlanRow key={item.id} item={item} day={day} done={done.includes(item.id)} now={next?.id === item.id} edit={edit} />
            ) : (
              <PlanRow
                key={item.id}
                item={item}
                day={day}
                routine={editRoutine}
                done={done.includes(item.id)}
                now={next?.id === item.id}
                first={i === 0}
                last={i === items.length - 1}
                edit={edit}
              />
            ),
          )}
        </ol>
      )}

      {adding && <AddForm close={() => setAdding(false)} add={(item) => edit((l) => [...l, item])} />}

      <div class="tp-actions">
        {!adding && <button onClick={() => setAdding(true)}>{L.addItem}</button>}
        {!editRoutine && !compact && (
          <button onClick={() => suggest(false)} title={L.fillUpTitle}>
            {L.fillUp}
          </button>
        )}
        {!editRoutine && !compact && ownList && items.length > 0 && <button onClick={saveRoutine}>{L.saveRoutine}</button>}
        {!compact && (
          <button class={editRoutine ? 'primary' : ''} onClick={toggleRoutine}>
            {editRoutine ? L.done : L.editRoutine}
          </button>
        )}
      </div>
      {!editRoutine && !compact && items.length > 0 && <p class="muted small tp-hint">{L.timeHint}</p>}
    </section>
  );
}

export function PlanRow({
  item,
  day,
  routine,
  done,
  now,
  first,
  last,
  edit,
}: {
  item: PlanItem;
  day: string;
  routine: boolean;
  done: boolean;
  now: boolean;
  first: boolean;
  last: boolean;
  edit: (fn: (l: PlanItem[]) => PlanItem[]) => void;
}) {
  const lib = library.value;
  const song = lib.songs[item.song];
  const missing = !song || !existingPaths.value.has(item.song);
  const tags = song?.tags.slice(0, 2) ?? [];
  const L = t().today;
  const setMinutes = (v: string) => edit((l) => l.map((x) => (x.id === item.id ? { ...x, minutes: v ? Number(v) : undefined } : x)));
  return (
    <li class={`tp-item ${done ? 'done' : ''} ${now ? 'now' : ''} ${missing ? 'missing' : ''}`}>
      {routine ? (
        <span class="tp-move">
          <button class="icon" disabled={first} aria-label={L.moveUp} onClick={() => edit((l) => moveItem(l, item.id, -1))}>
            ↑
          </button>
          <button class="icon" disabled={last} aria-label={L.moveDown} onClick={() => edit((l) => moveItem(l, item.id, 1))}>
            ↓
          </button>
        </span>
      ) : (
        <button
          class={`tp-check ${done ? 'on' : ''}`}
          aria-label={done ? L.markUndone : L.markDone}
          aria-pressed={done}
          onClick={() => updatePlan((p) => toggleDone(p, day, item.id))}
        >
          {done ? '✓' : ''}
        </button>
      )}
      <span class="tp-main">
        <span class="tp-title">{itemTitle(lib, item)}</span>
        {tags.map((t) => (
          <span key={t} class="tp-tag">
            {t}
          </span>
        ))}
        {item.suggested && <span class="tp-tag auto">{L.suggested}</span>}
        <span class="tp-detail">{missing ? L.fileMissing : itemDetail(lib, item, day)}</span>
      </span>
      <label class={`tp-minutes ${item.minutes ? 'set' : ''}`} title={L.targetTitle}>
        <span aria-hidden="true">◷</span>
        <select value={item.minutes ?? ''} aria-label={L.targetTime} onChange={(e) => setMinutes((e.target as HTMLSelectElement).value)}>
          <option value="">{L.addTime}</option>
          {[...new Set([...ITEM_MINUTES, ...(item.minutes ? [item.minutes] : [])])].sort((a, b) => a - b).map((m) => (
            <option key={m} value={m}>
              {L.min(m)}
            </option>
          ))}
        </select>
      </label>
      {!routine && !missing && (
        <a class={`button tp-go ${now ? 'primary' : ''}`} href={songHref(item.song, item.sectionId, item.id)}>
          {done ? L.again : L.practice}
        </a>
      )}
      <button class="icon tp-remove" aria-label={L.remove(itemTitle(lib, item))} onClick={() => {
          const title = itemTitle(lib, item);
          const before = planOf(library.value);
          edit((l) => l.filter((x) => x.id !== item.id));
          showToast(t().today.removed(title), 'info', 8000, { label: t().today.undo, run: () => updatePlan(() => before) });
        }}>
        ✕
      </button>
    </li>
  );
}

export function AddForm({ add, close }: { add: (item: PlanItem) => void; close: () => void }) {
  const lib = library.value;
  const paths = [...existingPaths.value].filter((p) => lib.songs[p]).sort((a, b) => displayTitle(a, lib.songs[a]).localeCompare(displayTitle(b, lib.songs[b])));
  const [song, setSong] = useState(paths[0] ?? '');
  const [sectionId, setSectionId] = useState('');
  const [note, setNote] = useState('');
  const [minutes, setMinutes] = useState('');
  const sections = lib.songs[song]?.sections ?? [];
  const L = t().today;
  return (
    <form
      class="tp-form tp-add"
      onSubmit={(e) => {
        e.preventDefault();
        if (!song) return;
        add({ id: newId(), song, ...(sectionId ? { sectionId } : {}), ...(note.trim() ? { note: note.trim() } : {}), ...(minutes ? { minutes: Number(minutes) } : {}) });
        setNote('');
        setSectionId('');
      }}
    >
      <select value={song} aria-label={L.piece} onChange={(e) => (setSong((e.target as HTMLSelectElement).value), setSectionId(''))}>
        {paths.map((p) => (
          <option key={p} value={p}>
            {displayTitle(p, lib.songs[p])}
          </option>
        ))}
      </select>
      {sections.length > 0 && (
        <select value={sectionId} aria-label={L.section} onChange={(e) => setSectionId((e.target as HTMLSelectElement).value)}>
          <option value="">{L.wholePiece}</option>
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name || t().loop.bars(s.fromBar + 1, s.toBar + 1)}
            </option>
          ))}
        </select>
      )}
      <input value={note} placeholder={L.notePlaceholderItem} aria-label={L.note} onInput={(e) => setNote((e.target as HTMLInputElement).value)} />
      <select value={minutes} aria-label={L.targetTime} onChange={(e) => setMinutes((e.target as HTMLSelectElement).value)}>
        <option value="">{L.noTime}</option>
        {ITEM_MINUTES.map((m) => (
          <option key={m} value={m}>
            {L.min(m)}
          </option>
        ))}
      </select>
      <button class="primary" type="submit" disabled={!song}>
        {L.add}
      </button>
      <button type="button" onClick={close}>
        {L.close}
      </button>
    </form>
  );
}
