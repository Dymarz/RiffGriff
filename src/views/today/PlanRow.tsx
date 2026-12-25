// One item of the plan on a computer, and of a routine being edited (there also on a phone).
import { ITEM_MINUTES, itemDetail, itemTitle, planOf, repeatItem, toggleDone, type PlanItem } from '../../lib/plan';
import type { Section } from '../../lib/sections';
import { existingPaths, library } from '../../lib/store';
import { updatePlan } from '../../lib/actions';
import { songHref } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { t } from '../../lib/i18n';
import { Grip, type EditItems } from './SongPicker';
import type { useDragSort } from './useDragSort';

const ANOTHER = '+';

export function PlanRow({
  item,
  day,
  editing,
  pickSection,
  done,
  now,
  edit,
  sort,
}: {
  item: PlanItem;
  day: string;
  editing: boolean;
  pickSection: boolean;
  done: boolean;
  now: boolean;
  edit: EditItems;
  /** Given while the rows can be dragged. */
  sort?: ReturnType<typeof useDragSort>;
}) {
  const lib = library.value;
  const song = lib.songs[item.song];
  const missing = !song || !existingPaths.value.has(item.song);
  const L = t().today;
  const title = itemTitle(lib, item);
  const patch = (p: Partial<PlanItem>) => edit((l) => l.map((x) => (x.id === item.id ? { ...x, ...p } : x)));
  const remove = () => {
    const before = planOf(library.value);
    edit((l) => l.filter((x) => x.id !== item.id));
    showToast(L.removed(title), 'info', 8000, { label: L.undo, run: () => updatePlan(() => before) });
  };
  return (
    <li
      class={`tp-item ${editing ? 'editing' : ''} ${done ? 'done' : ''} ${now ? 'now' : ''} ${missing ? 'missing' : ''} ${sort?.dragging === item.id ? 'dragged' : ''}`}
      {...(sort?.row(item.id) ?? {})}
    >
      {sort ? (
        <Grip title={title} onKeyDown={sort.gripKey(item.id)} />
      ) : (
        <button class={`tp-check ${done ? 'on' : ''}`} aria-label={done ? L.markUndone : L.markDone} aria-pressed={done} onClick={() => updatePlan((p) => toggleDone(p, day, item.id))}>
          {done ? '✓' : ''}
        </button>
      )}
      <span class="tp-main">
        <span class="tp-title">{title}</span>
        {(song?.tags.slice(0, 2) ?? []).map((tag) => (
          <span key={tag} class="tp-tag">
            {tag}
          </span>
        ))}
        {item.suggested && <span class="tp-tag auto">{L.suggested}</span>}
        <span class="tp-detail">{missing ? L.fileMissing : itemDetail(lib, item, day)}</span>
      </span>
      <span class="tp-opts">
        {editing && (
          <input class="tp-item-note" value={item.note ?? ''} placeholder={L.note} aria-label={L.note} maxLength={60} onChange={(e) => patch({ note: (e.target as HTMLInputElement).value.trim() || undefined })} />
        )}
        {pickSection && !missing && <SectionSelect item={item} sections={song.sections ?? []} edit={edit} />}
        <label class={`tp-minutes ${item.minutes ? 'set' : ''}`} title={L.targetTitle}>
          <span aria-hidden="true">◷</span>
          <select value={item.minutes ?? ''} aria-label={L.targetTime} onChange={(e) => patch({ minutes: Number((e.target as HTMLSelectElement).value) || undefined })}>
            <option value="">{L.addTime}</option>
            {[...new Set([...ITEM_MINUTES, ...(item.minutes ? [item.minutes] : [])])].sort((a, b) => a - b).map((m) => (
              <option key={m} value={m}>
                {L.min(m)}
              </option>
            ))}
          </select>
        </label>
      </span>
      {!editing && !missing && (
        <a class={`button tp-go ${now ? 'primary' : ''}`} href={songHref(item.song, item.sectionId, item.id)}>
          {done ? L.again : L.practice}
        </a>
      )}
      <button class="icon tp-remove" aria-label={L.remove(title)} onClick={remove}>
        ✕
      </button>
    </li>
  );
}

/** The section to practice, or the whole piece; the last choice adds the song once more for another section. */
export function SectionSelect({ item, sections, edit }: { item: PlanItem; sections: Section[]; edit: EditItems }) {
  const L = t().today;
  if (!sections.length) return null;
  const choose = (el: HTMLSelectElement) => {
    const v = el.value;
    if (v !== ANOTHER) return edit((l) => l.map((x) => (x.id === item.id ? { ...x, sectionId: v || undefined } : x)));
    el.value = item.sectionId ?? '';
    edit((l) => {
      const used = new Set(l.filter((x) => x.song === item.song).map((x) => x.sectionId));
      return repeatItem(l, item.id, sections.find((s) => !used.has(s.id))?.id);
    });
  };
  return (
    <select class="tp-section" value={item.sectionId ?? ''} aria-label={L.section} onChange={(e) => choose(e.target as HTMLSelectElement)}>
      <option value="">{L.wholePiece}</option>
      {sections.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name || t().loop.bars(s.fromBar + 1, s.toBar + 1)}
        </option>
      ))}
      <option value={ANOTHER}>{L.anotherSection}</option>
    </select>
  );
}
