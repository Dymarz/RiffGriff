// Today's plan on a phone: one short line per item (check, title, detail, ▶). A tap on the line opens the item
// (time, section, practice, remove); the plan's own actions are behind ⋯ (RoutineMenu).
import { useState } from 'preact/hooks';
import { ITEM_MINUTES, itemDetail, itemTitle, planOf, toggleDone, type PlanItem } from '../../lib/plan';
import { existingPaths, library } from '../../lib/store';
import { updatePlan } from '../../lib/actions';
import { songHref } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { t } from '../../lib/i18n';
import { Drawer } from '../Drawer';
import { SectionSelect } from './PlanRow';
import type { EditItems } from './SongPicker';

export function PhonePlanRow({ item, day, done, now, edit }: { item: PlanItem; day: string; done: boolean; now: boolean; edit: EditItems }) {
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
  edit: EditItems;
  close: () => void;
}) {
  const L = t().today;
  const sections = library.value.songs[item.song]?.sections ?? [];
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
      {!missing && sections.length > 0 && (
        <>
          <h3>{L.section}</h3>
          <SectionSelect item={item} sections={sections} edit={edit} />
        </>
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
