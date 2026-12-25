// Choosing and managing routines: the tabs above the plan, the ⋯ menu and the dialog for a name.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { byFrequency, tagUsage } from '../../lib/library';
import {
  activeRoutine,
  appendRoutine,
  chooseRoutine,
  dayOf,
  duplicateRoutine,
  itemsFor,
  moveRoutine,
  newRoutineId,
  removeRoutine,
  routineName,
  type Plan,
} from '../../lib/plan';
import { existingPaths, library } from '../../lib/store';
import { updatePlan, updatePlanUndoable } from '../../lib/actions';
import { t } from '../../lib/i18n';
import { Drawer } from '../Drawer';
import { useDismiss } from '../hooks';

export function RoutineTabs({ plan, day, onNew, suggest, onSwitch }: { plan: Plan; day: string; onNew: () => void; suggest: () => void; onSwitch: () => void }) {
  const active = activeRoutine(plan, day);
  const suggested = dayOf(plan, day).source === 'suggest';
  const own = dayOf(plan, day).items !== undefined;
  const L = t().today;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [active, suggested]);
  const choose = (id: string) => {
    onSwitch();
    if (id === active) return;
    const change = (p: Plan) => chooseRoutine(p, day, id);
    if (own && !suggested) updatePlanUndoable(L.changesDropped, change);
    else updatePlan(change);
  };
  return (
    <div class="tp-routines" role="group" aria-label={L.routines} ref={ref}>
      {Object.entries(plan.routines).map(([id, r]) => (
        <button key={id} class={id === active ? 'active' : ''} aria-pressed={id === active} onClick={() => choose(id)}>
          {routineName(r)}
        </button>
      ))}
      <button class={suggested ? 'active' : ''} aria-pressed={suggested} title={L.suggestTitle} onClick={suggest}>
        {L.suggest}
      </button>
      <button class="tp-new" onClick={onNew}>
        {L.newRoutine}
      </button>
    </div>
  );
}

/** ⋯ of the plan: a popover on a computer, a drawer on a phone. */
export function RoutineMenu({
  plan,
  day,
  phone,
  editing,
  onEdit,
  onNew,
  onRename,
  onGig,
  onEndGig,
  fillUp,
}: {
  plan: Plan;
  day: string;
  phone: boolean;
  editing: boolean;
  onEdit: () => void;
  onNew: () => void;
  onRename: () => void;
  /** Set the gig date, or change it. */
  onGig: () => void;
  onEndGig: () => void;
  fillUp: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open && !phone, () => setOpen(false));
  const id = activeRoutine(plan, day);
  const ids = Object.keys(plan.routines);
  const at = id ? ids.indexOf(id) : -1;
  const gig = id ? plan.routines[id].gig : undefined;
  const L = t().today;
  const row = (label: string, run: () => void, cls = '') => (
    <button
      class={`${phone ? 'drawer-row' : ''} ${cls}`}
      onClick={() => {
        setOpen(false);
        run();
      }}
    >
      {label}
    </button>
  );
  const onList = new Set(itemsFor(plan, day).map((i) => i.id));
  const others = editing || gig ? [] : ids.filter((x) => x !== id && plan.routines[x].items.some((i) => !onList.has(i.id)));
  const rows: ComponentChildren = (
    <>
      {phone && id && !editing && row(L.editRoutine, onEdit)}
      {phone && !editing && row(L.newRoutine, onNew)}
      {!editing && !gig && row(L.fillUp, fillUp)}
      {gig && row(t().gig.changeDate, onGig)}
      {gig && row(t().gig.end, onEndGig)}
      {id && (
        <>
          {row(L.rename, onRename)}
          {row(L.duplicate, () => updatePlan((p) => duplicateRoutine(p, day, id, newRoutineId(), L.copyOf(routineName(p.routines[id])))))}
          {at > 0 && row(L.moveLeft, () => updatePlan((p) => moveRoutine(p, id, -1)))}
          {at < ids.length - 1 && row(L.moveRight, () => updatePlan((p) => moveRoutine(p, id, 1)))}
          {row(L.deleteRoutine, () => updatePlanUndoable(L.removed(routineName(plan.routines[id])), (p) => removeRoutine(p, day, id)), 'danger')}
        </>
      )}
      {others.length > 0 && <p class="muted small">{L.append}</p>}
      {others.map((x) => (
        <span key={x}>{row(`+ ${routineName(plan.routines[x])}`, () => updatePlan((p) => appendRoutine(p, day, x)))}</span>
      ))}
    </>
  );
  return (
    <div class="tp-more" ref={ref}>
      <button class="icon tp-menu" aria-label={L.planMenu} title={L.planMenu} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span aria-hidden="true">⋯</span>
      </button>
      {open &&
        (phone ? (
          <Drawer label={L.planMenu} onClose={() => setOpen(false)} class="tp-menu-drawer">
            {rows}
          </Drawer>
        ) : (
          <div class="tp-popover">{rows}</div>
        ))}
    </div>
  );
}

/** Asks for a routine's name. With `tags`, a routine can also start from a tag: its name and its songs' filter. */
export function NameDialog({ title, action, name = '', tags = false, save, close }: { title: string; action: string; name?: string; tags?: boolean; save: (name: string) => void; close: () => void }) {
  const [value, setValue] = useState(name);
  const input = useRef<HTMLInputElement>(null);
  const L = t().today;
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);
  const usage = tags ? byFrequency(tagUsage(library.value, existingPaths.value).filter((u) => u.songs > 0)).slice(0, 10) : [];
  return (
    <div class="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && close()} onKeyDown={(e) => e.key === 'Escape' && close()}>
      <div class="modal tp-name-dialog" role="dialog" aria-modal="true" aria-label={title}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (value.trim()) save(value.trim());
            else input.current?.focus();
          }}
        >
          <h2>{title}</h2>
          <label>
            {L.routineNameLabel}
            <input ref={input} value={value} maxLength={40} placeholder={L.routineNamePlaceholder} onInput={(e) => setValue((e.target as HTMLInputElement).value)} />
          </label>
          {usage.length > 0 && (
            <>
              <p class="muted small">{L.fromTag}</p>
              <div class="sp-chips">
                {usage.map((u) => (
                  <button key={u.tag} type="button" onClick={() => save(u.tag)}>
                    {u.tag} <span class="n">{u.songs}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          <div class="modal-actions">
            <button type="button" onClick={close}>
              {L.cancel}
            </button>
            <button class="primary" type="submit">
              {action}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
