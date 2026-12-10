// Today's plan on a phone: one short line per item (check, title, detail, ▶). A tap on the line opens the item
// (time, practice, remove); the plan's own actions (routine, suggestions) are behind ⋯.
import { useState } from 'preact/hooks';
import { ITEM_MINUTES, itemDetail, itemTitle, planOf, toggleDone, type PlanItem } from '../../lib/plan';
import { existingPaths, library } from '../../lib/store';
import { updatePlan } from '../../lib/actions';
import { songHref } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { t } from '../../lib/i18n';
import { Drawer } from '../Drawer';

type Edit = (fn: (l: PlanItem[]) => PlanItem[]) => void;

export function PhonePlanRow({ item, day, done, now, edit }: { item: PlanItem; day: string; done: boolean; now: boolean; edit: Edit }) {
  const [open, setOpen] = useState(false);
  const lib = library.value;
  const missing = !lib.songs[item.song] || !existingPaths.value.has(item.song);
  const title = itemTitle(lib, item);
  const detail = missing ? t().today.fileMissing : itemDetail(lib, item, day);
  const L = t().today;
  return (
    <li class={`tp-row ${done ? 'done' : ''} ${now ? 'now' : ''} ${missing ? 'missing' : ''}`}>
      <button
        class={`tp-check ${done ? 'on' : ''}`}
        aria-label={done ? L.markUndone : L.markDone}
        aria-pressed={done}
        onClick={() => updatePlan((p) => toggleDone(p, day, item.id))}
      >
        {done ? '✓' : ''}
      </button>
      <button class="tp-row-main" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span class="tp-title">
          {title}
          {item.suggested && <span class="tp-dot" title={L.suggested} aria-label={L.suggested} />}
        </span>
        <span class="tp-detail">
          {item.minutes ? <span class="tp-min">◷ {L.min(item.minutes)}</span> : null}
          {detail}
        </span>
      </button>
      {!missing && (
        <a class={`button tp-go ${now ? 'primary' : ''}`} href={songHref(item.song, item.sectionId, item.id)} aria-label={`${done ? L.again : L.practice} ${title}`}>
          ▶
        </a>
      )}
      {open && <ItemDrawer item={item} title={title} detail={detail} missing={missing} done={done} edit={edit} close={() => setOpen(false)} />}
    </li>
  );
}

function ItemDrawer({
  item,
  title,
  detail,
  missing,
  done,
  edit,
  close,
}: {
  item: PlanItem;
  title: string;
  detail: string;
  missing: boolean;
  done: boolean;
  edit: Edit;
  close: () => void;
}) {
  const L = t().today;
  const setMinutes = (m: number | undefined) => edit((l) => l.map((x) => (x.id === item.id ? { ...x, minutes: m } : x)));
  const minutes = [...new Set([...ITEM_MINUTES, ...(item.minutes ? [item.minutes] : [])])].sort((a, b) => a - b);
  return (
    <Drawer label={title} onClose={close} class="tp-item-drawer">
      <h2>{title}</h2>
      <p class="muted">{detail}</p>
      {!missing && (
        <a class="primary button tp-open" href={songHref(item.song, item.sectionId, item.id)}>
          {done ? L.again : L.practice}
        </a>
      )}
      <h3>{L.targetTime}</h3>
      <div class="chips">
        <button class={!item.minutes ? 'active' : ''} aria-pressed={!item.minutes} onClick={() => setMinutes(undefined)}>
          {L.noTime}
        </button>
        {minutes.map((m) => (
          <button key={m} class={item.minutes === m ? 'active' : ''} aria-pressed={item.minutes === m} onClick={() => setMinutes(m)}>
            {L.min(m)}
          </button>
        ))}
      </div>
      <p class="muted small">{L.timeHint}</p>
      <button
        class="danger tp-remove-wide"
        onClick={() => {
          const before = planOf(library.value);
          edit((l) => l.filter((x) => x.id !== item.id));
          close();
          showToast(L.removed(title), 'info', 8000, { label: L.undo, run: () => updatePlan(() => before) });
        }}
      >
        {L.removeShort}
      </button>
    </Drawer>
  );
}

/** ⋯ next to the plan's title: start from the routine or suggestions, fill up, save as routine, edit the routine. */
export function PlanMenu({
  ownList,
  hasItems,
  useRoutine,
  suggest,
  saveRoutine,
  editRoutine,
}: {
  ownList: boolean;
  hasItems: boolean;
  useRoutine: () => void;
  suggest: (replace: boolean) => void;
  saveRoutine: () => void;
  editRoutine: () => void;
}) {
  const [open, setOpen] = useState(false);
  const L = t().today;
  const row = (label: string, run: () => void, hint?: string) => (
    <button
      class="drawer-row"
      onClick={() => {
        setOpen(false);
        run();
      }}
    >
      <span>{label}</span>
      {hint && <span class="muted small">{hint}</span>}
    </button>
  );
  return (
    <>
      <button class="icon tp-menu" aria-label={L.planMenu} title={L.planMenu} aria-expanded={open} onClick={() => setOpen(true)}>
        <span aria-hidden="true">⋯</span>
      </button>
      {open && (
        <Drawer label={L.planMenu} onClose={() => setOpen(false)} class="tp-menu-drawer">
          {row(L.fromRoutine, useRoutine, ownList ? undefined : L.active)}
          {row(L.suggest, () => suggest(true))}
          {row(L.fillUp, () => suggest(false))}
          {ownList && hasItems && row(L.saveRoutine, saveRoutine)}
          {row(L.editRoutine, editRoutine)}
        </Drawer>
      )}
    </>
  );
}
