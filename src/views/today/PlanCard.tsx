// Today's plan: a checklist that starts from one of the routines or from suggestions; also edits a routine.
import { useState } from 'preact/hooks';
import { allTags } from '../../lib/library';
import { practiceCandidates } from '../../lib/opened';
import {
  activeRoutine,
  addRoutine,
  dayOf,
  editToday,
  endGig,
  followRoutine,
  itemsFor,
  keepToday,
  newRoutineId,
  nextItem,
  orderItems,
  patchRoutine,
  plannedMinutes,
  routineName,
  setDay,
  suggestItems,
  type Plan,
} from '../../lib/plan';
import { daysBetween } from '../../lib/history';
import { newGig, patchGig } from '../../lib/gig';
import { tagNamed } from '../../lib/picker';
import { existingPaths, files, library } from '../../lib/store';
import { updatePlan, updatePlanUndoable } from '../../lib/actions';
import { showToast } from '../../lib/toast';
import { t } from '../../lib/i18n';
import { fmtDay } from '../charts';
import { PHONE, useMedia } from '../hooks';
import { DateDialog } from './GigDialogs';
import { GigView } from './GigView';
import { PhonePlanRow } from './PhonePlan';
import { PlanRow } from './PlanRow';
import { NameDialog, RoutineMenu, RoutineTabs } from './RoutineMenu';
import { SongPicker, type EditItems } from './SongPicker';
import { useDragSort } from './useDragSort';

export function PlanCard({ plan, day }: { plan: Plan; day: string }) {
  const [wantsEdit, setWantsEdit] = useState(false);
  const [picker, setPicker] = useState<{ tag?: string } | null>(null);
  const [naming, setNaming] = useState<'new' | 'save' | 'rename' | null>(null);
  const [dating, setDating] = useState(false);
  const phone = useMedia(PHONE);
  const entry = dayOf(plan, day);
  const id = activeRoutine(plan, day);
  const routine = id ? plan.routines[id] : null;
  const editing = wantsEdit && routine !== null;
  // Preparing a gig shows what is up today instead of the whole list; "Edit routine" still has the list.
  const gig = editing ? undefined : routine?.gig;
  const items = editing ? routine.items : itemsFor(plan, day);
  const done = editing ? [] : (entry.done ?? []);
  const next = editing ? null : nextItem(items, done);
  const ownList = entry.items !== undefined;
  const L = t().today;
  const compact = phone && !editing; // phones: short lines (not while editing a routine)
  const title = routine ? routineName(routine) : entry.source === 'suggest' ? L.suggest : L.planToday;

  const edit: EditItems = (fn) => updatePlan((p) => (editing && id ? patchRoutine(p, id, { items: fn(p.routines[id]?.items ?? []) }) : editToday(p, day, fn)));
  const sort = useDragSort(items.map((i) => i.id), (order) => edit((l) => orderItems(l, order)));

  // Suggestions come only from songs that are "learning" or "refresh"; on a fresh library there are none.
  const candidates = practiceCandidates(library.value, existingPaths.value).length;
  const suggest = (replace: boolean) => {
    if (!candidates) return showToast(L.nothingToSuggest, 'warn', 8000);
    setWantsEdit(false);
    const change = replace && ownList && items.length ? (fn: (p: Plan) => Plan) => updatePlanUndoable(L.replacedBySuggest, fn) : updatePlan;
    change((p) => {
      const base = replace ? [] : itemsFor(p, day);
      const list = [...base, ...suggestItems(library.value, existingPaths.value, base)];
      return setDay(p, day, { items: list, ...(replace ? { source: 'suggest' as const } : {}) });
    });
  };

  const create = (name: string) => {
    const from = naming === 'save' ? items : [];
    updatePlan((p) => addRoutine(p, day, newRoutineId(), name, from));
    setNaming(null);
    if (from.length) return;
    setWantsEdit(true);
    setPicker({ tag: tagNamed(allTags(library.value, existingPaths.value), name) });
  };

  const left = gig ? daysBetween(day, gig.date) : 0;
  const saveDate = (date: string, rehearse: number) => {
    if (id) updatePlan((p) => (p.routines[id]?.gig ? patchGig(p, id, (g) => ({ ...g, date, rehearse })) : patchRoutine(followRoutine(p, day), id, { gig: newGig(date, rehearse) })));
    setDating(false);
  };
  const stopGig = () => id && updatePlanUndoable(t().gig.ended, (p) => endGig(p, id));

  return (
    <section class={`card tp-plan ${compact ? 'compact' : ''}`}>
      <RoutineTabs plan={plan} day={day} suggest={() => suggest(true)} onNew={() => setNaming('new')} onSwitch={() => setWantsEdit(false)} />
      <div class="card-head">
        <h2>{title}</h2>
        <span class="muted small">{editing ? L.editingRoutine : gig ? t().gig.when(fmtDay(gig.date, { day: 'numeric', month: 'long' }), left) : items.length > 0 && t().picker.summary(items.length, plannedMinutes(items))}</span>
        <div class="tp-head-actions">
          {routine && (!phone || editing) && (
            <button class={editing ? 'primary' : ''} onClick={() => setWantsEdit(!editing)}>
              {editing ? L.done : L.editRoutine}
            </button>
          )}
          <RoutineMenu plan={plan} day={day} phone={phone} editing={editing} onEdit={() => setWantsEdit(true)} onNew={() => setNaming('new')} onRename={() => setNaming('rename')} onGig={() => setDating(true)} onEndGig={stopGig} fillUp={() => suggest(false)} />
        </div>
      </div>

      {gig && id ? (
        <GigView key={id} plan={plan} id={id} gig={gig} day={day} onDate={() => setDating(true)} onEnd={stopGig} />
      ) : items.length === 0 ? (
        <div class="empty tp-empty">
          {routine ? (
            <p>{L.routineEmpty}</p>
          ) : (
            <>
              <p>{L.nothingPlanned}</p>
              <p>{files.value.size === 0 ? L.noFiles : candidates ? L.nothingHint : L.firstSteps}</p>
            </>
          )}
        </div>
      ) : (
        <ol class={`tp-list ${sort.dragging ? 'sorting' : ''}`} ref={sort.list}>
          {orderItems(items, sort.order).map((item) =>
            compact ? (
              <PhonePlanRow key={item.id} item={item} day={day} done={done.includes(item.id)} now={next?.id === item.id} edit={edit} />
            ) : (
              <PlanRow
                key={item.id}
                item={item}
                day={day}
                editing={editing}
                pickSection={editing || ownList}
                done={done.includes(item.id)}
                now={next?.id === item.id}
                edit={edit}
                sort={editing ? sort : undefined}
              />
            ),
          )}
        </ol>
      )}

      {!gig && (
        <div class="tp-actions">
          <button class={items.length ? '' : 'primary'} onClick={() => setPicker({})}>
            {L.addSongs}
          </button>
          {routine && !editing && routine.items.length > 0 && <button onClick={() => setDating(true)}>{t().gig.prepare}</button>}
        </div>
      )}
      {!editing && !gig && ownList && (items.length > 0 || routine) && (
        <div class="tp-changed">
          <span>{routine ? L.onlyToday : L.keepHint}</span>
          {routine ? (
            <>
              <button onClick={() => updatePlanUndoable(L.kept(title), (p) => keepToday(p, day))}>{L.keepInRoutine(title)}</button>
              <button onClick={() => updatePlanUndoable(L.changesDropped, (p) => followRoutine(p, day))}>{L.reset}</button>
            </>
          ) : (
            <button onClick={() => setNaming('save')}>{L.saveAsRoutine}</button>
          )}
        </div>
      )}
      {!editing && !gig && !compact && items.length > 0 && <p class="muted small tp-hint">{L.timeHint}</p>}

      {picker && <SongPicker title={editing || !routine ? L.songsFor(title) : L.songsForToday} items={items} edit={edit} tag={picker.tag} close={() => setPicker(null)} />}
      {dating && <DateDialog gig={routine?.gig} today={day} title={routine?.gig ? t().gig.changeDate : t().gig.prepareTitle(title)} save={saveDate} close={() => setDating(false)} />}
      {naming === 'rename' && id && (
        <NameDialog
          title={L.renameTitle}
          action={L.save}
          name={title}
          save={(name) => {
            updatePlan((p) => patchRoutine(p, id, { name }));
            setNaming(null);
          }}
          close={() => setNaming(null)}
        />
      )}
      {(naming === 'new' || naming === 'save') && (
        <NameDialog key={naming} title={L.newRoutineTitle} action={naming === 'new' ? L.nextSongs : L.save} tags={naming === 'new'} save={create} close={() => setNaming(null)} />
      )}
    </section>
  );
}
